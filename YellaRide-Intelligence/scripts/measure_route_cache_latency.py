"""Opt-in live ASGI measurements. Each pair starts in a fresh Redis namespace."""
import asyncio
import json
from datetime import datetime, timezone
from pathlib import Path
from time import perf_counter
from uuid import uuid4

from httpx import ASGITransport, AsyncClient

from app.cache.redis_client import redis_client
from app.main import app
from app.route_optimization.live import LiveCache, create_live_service
from scripts.benchmark_route_optimization_api import PAYLOAD, calculate_statistics


async def main():
    previous = app.state.route_optimization_service
    samples = []
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://local") as client:
            for target in (1, 1, 3):
                namespace = "yellaride:optimization:test:" + uuid4().hex
                for attempt in ("first", "repeat"):
                    cache = LiveCache(ttl_seconds=90)
                    cache.NAMESPACE = namespace
                    app.state.route_optimization_service = create_live_service(cache)
                    start = perf_counter()
                    response = await client.post("/api/v1/routes/optimize",
                                                 json=dict(PAYLOAD, alternatives=target))
                    elapsed = round((perf_counter() - start) * 1000, 3)
                    data = response.json()
                    samples.append(dict(
                        target=target, attempt=attempt, http=response.status_code,
                        latency_ms=elapsed, cache=data.get("cache_status"),
                        routes=data.get("total_routes"), providers=data.get("provider_status"),
                        source=data.get("duration_source"), redis_hits=cache.redis_hits,
                    ))
                    if response.status_code != 200 or data.get("total_routes", 0) < target:
                        break
                    await asyncio.sleep(1)
    finally:
        app.state.route_optimization_service = previous
        await redis_client.aclose()
    report = {"finished_utc": datetime.now(timezone.utc).isoformat(), "samples": samples}
    for target in (1, 3):
        for state in ("hit", "miss"):
            report[f"target_{target}_{state}"] = calculate_statistics([
                row["latency_ms"] for row in samples
                if row["http"] == 200 and row["cache"] == state and row["target"] == target
            ])
    output = Path("reports/route_cache_latency.json")
    output.write_text(json.dumps(report, indent=2), encoding="utf8")
    print(output)


if __name__ == "__main__":
    asyncio.run(main())

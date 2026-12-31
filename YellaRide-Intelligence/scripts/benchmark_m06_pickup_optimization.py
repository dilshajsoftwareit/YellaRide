"""Bounded synthetic and local Redis / ASGI measurements. No live roads."""
import asyncio
from dataclasses import replace
import json
import logging
from math import ceil
from pathlib import Path
from statistics import mean
from time import perf_counter
from uuid import uuid4

from httpx import ASGITransport, AsyncClient

from app.cache.redis_client import redis_client
from app.main import app
from app.pickup_optimization.api_schemas import EXAMPLE, PickupInput
from app.pickup_optimization.config import PickupOptimizationConfig
from app.pickup_optimization.demo import create_demo
from app.pickup_optimization.exceptions import PickupTimeoutError


def stats(values):
    return dict(samples=len(values), average_ms=round(mean(values), 3),
                max_ms=round(max(values), 3),
                p95_ms=round(sorted(values)[ceil(len(values)*.95)-1], 3))


async def run():
    logging.disable(logging.INFO)
    config = PickupOptimizationConfig(demo_enabled=True, cache_version="test" + uuid4().hex,
                                      cache_ttl_seconds=60)
    request = PickupInput(**EXAMPLE).domain()
    report = {}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://local") as client:
        for mode in ("synthetic", "local_asgi_redis"):
            service = create_demo(config)
            if mode == "local_asgi_redis":
                try:
                    await asyncio.wait_for(redis_client.ping(), 2)
                except Exception:
                    report[mode] = {"status": "SKIP Redis unavailable"}
                    continue
                service.providers.cache.redis = redis_client
                app.state.pickup_demo = service

            async def measure():
                start = perf_counter()
                if mode == "synthetic":
                    result = await service.optimize(request)
                    assert result.requires_passenger_confirmation
                else:
                    response = await client.post("/api/v1/pickup/optimize", json=dict(EXAMPLE, mode="demo"))
                    response.raise_for_status()
                    assert response.json()["requires_passenger_confirmation"]
                return (perf_counter() - start) * 1000

            cold = await measure()
            warm = [await measure() for _ in range(10)]
            concurrent = await asyncio.gather(*(measure() for _ in range(6)))
            report[mode] = dict(candidates_per_call=5, cold_ms=round(cold, 3), warm=stats(warm),
                                concurrent_six=stats(concurrent), **service.metrics.snapshot())
    await redis_client.aclose()

    async def slow(*args):
        await asyncio.sleep(1)

    for deadline in (False, True):
        service = create_demo(replace(config, request_timeout_seconds=.1 if not deadline else 1,
                                      overall_timeout_seconds=.05 if deadline else 2))
        service.providers.roads.find_nearest_roads = slow
        start = perf_counter()
        try:
            outcome = (await service.optimize(request)).status.value
        except PickupTimeoutError:
            outcome = "deadline"
        assert outcome == ("deadline" if deadline else "original_retained")
        report[outcome] = {"elapsed_ms": round((perf_counter()-start)*1000, 3)}
    Path("reports/pickup_performance.json").write_text(json.dumps(report, indent=2), encoding="utf8")
    for name, row in report.items():
        print(name, {k: v for k, v in row.items() if k != "measurements"})


if __name__ == "__main__":
    asyncio.run(run())

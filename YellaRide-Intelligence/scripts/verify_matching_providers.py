"""Run against dedicated local Monaco OSRM and Redis only; no booking writes."""
import asyncio
import json
import logging
from pathlib import Path
from time import perf_counter
from uuid import uuid4

import numpy as np
from redis.asyncio import Redis

from app.core.config import settings
from app.matching import eta_adapter as adapter
from app.schemas.driver_matching import DriverMatchingRequest
from app.services import cache_service


async def run():
    logging.getLogger("httpx").setLevel(logging.WARNING)
    settings.OSRM_BASE_URL = "http://127.0.0.1:15001"
    settings.PRIMARY_PROVIDER, settings.ORS_API_KEY = "osrm", ""
    redis = Redis(host="127.0.0.1", port=16381, decode_responses=True)
    cache_service.redis_client = redis
    request = DriverMatchingRequest(
        pickup=dict(latitude=43.741, longitude=7.427),
        destination=dict(latitude=43.738, longitude=7.424), vehicle_type="CAR"
    )
    rows = [dict(driver_id=str(i), vehicle_type="CAR", longitude=lon, latitude=lat)
            for i, (lon, lat) in enumerate([(7.4197, 43.7311), (7.424, 43.738)])]
    keys = ["yr:adm:" + adapter._cache_key(r, request) for r in rows]
    marker = "yr:probe:" + uuid4().hex
    try:
        assert await redis.ping()
        await redis.set(marker, "ok", px=150)
        assert await redis.get(marker) == "ok"
        await asyncio.sleep(0.25)
        assert await redis.get(marker) is None
        await redis.delete(*keys)
        pair = await adapter.pickup_routes(rows[:1], request, 8)
        assert pair["0"].provider.value == "osrm"
        timings = []
        for _ in range(30):
            start = perf_counter()
            table = await adapter._table(rows, request, 3)
            timings.append(1000 * (perf_counter() - start))
            assert len(table) == 2 and table["0"].distance_km == pair["0"].distance_km
        await redis.set(keys[0], "invalid-json", ex=20)
        settings.MATCHING_ROUTE_TABLE = True
        result = await adapter.pickup_routes(rows, request, 5)
        ttls = await asyncio.gather(*(redis.ttl(k) for k in keys))
        assert len(result) == 2 and all(0 < ttl <= 30 for ttl in ttls)
        await redis.connection_pool.disconnect()
        cached = await asyncio.gather(*(adapter.pickup_routes(rows, request, 3) for _ in range(4)))
        assert all(item == result for item in cached)
        report = dict(source="local OSRM Monaco + Redis", samples=len(timings),
                      table_two_drivers_ms_p50_p95_p99=np.percentile(timings, [50,95,99]).round(3).tolist(),
                      km=[r.distance_km for r in table.values()],
                      minutes=[r.duration_minutes for r in table.values()],
                      redis="miss, expiration, invalid JSON, reconnect, four concurrent reads passed")
        Path("test-results/providers.json").write_text(json.dumps(report, indent=2))
        print(report)
    finally:
        await redis.delete(marker, *keys)
        await redis.aclose()


if __name__ == "__main__":
    asyncio.run(run())

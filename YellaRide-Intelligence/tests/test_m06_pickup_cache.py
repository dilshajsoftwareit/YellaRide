from dataclasses import asdict, replace
from datetime import datetime, timedelta, timezone
import json
import os
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from app.cache.redis_client import redis_client
from app.pickup_optimization.api_schemas import EXAMPLE, PickupInput
from app.pickup_optimization.cache import PickupCache
from app.pickup_optimization.config import PickupOptimizationConfig
from app.pickup_optimization.demo import create_demo, DEMO_ORIGIN
from app.pickup_optimization.monitoring import PickupMetrics
from app.pickup_optimization.registry import PickupRegistry
from app.pickup_optimization.road_snapping import SnappedRoadPoint

CFG = PickupOptimizationConfig()
REQUEST = PickupInput(**EXAMPLE).domain()


class Memory:
    def __init__(self):
        self.items = {}

    async def get(self, key):
        return self.items.get(key)

    async def set(self, key, raw, ex):
        assert ex == CFG.cache_ttl_seconds
        self.items[key] = raw

    async def delete(self, key):
        self.items.pop(key, None)


async def test_shared_provider_snapshots_and_privacy():
    redis = Memory()
    for expected in ("miss", "hit"):
        s = create_demo(CFG)
        s.providers.cache.redis = redis
        result = await s.optimize(REQUEST)
        assert expected in result.metadata["cache"]["roads"]
        assert result.status == "optimized"
    payload = str(redis.items)
    for forbidden in ("local-driver", "recommended_candidate", "requires_passenger_confirmation",
                      "driver_eta_seconds"):
        assert forbidden not in payload
    assert len(redis.items) == 3
    assert s.metrics.counts["redis_hits"] == 3
    assert s.metrics.counts["walk_calls"] == 0
    assert s.metrics.counts["driver_calls"] == 3


async def test_corrupt_redis_reloads():
    s = create_demo(CFG)
    redis = Memory()
    s.providers.cache.redis = redis
    await s.optimize(REQUEST)
    for key in redis.items:
        redis.items[key] = "invalid"
    result = await s.optimize(REQUEST)
    assert result.status == "optimized"
    assert s.metrics.counts["corrupt"] == 3


async def test_redis_failure_expiration_and_invalidation():
    redis = AsyncMock()
    redis.get.side_effect = redis.set.side_effect = ConnectionError()
    now = [0]
    cache = PickupCache(CFG, PickupMetrics(), redis, lambda: now[0])
    load = AsyncMock(return_value=[SnappedRoadPoint(DEMO_ORIGIN, 0)])

    async def read():
        return await cache.fetch("roads", "test", load, lambda points: points)

    assert await read() == await read()
    assert load.await_count == 1 and cache.metrics.counts["local_hit"] == 1
    now[0] = CFG.cache_ttl_seconds
    await read()
    await cache.invalidate("roads", "test")
    await read()
    assert load.await_count == 3 and cache.metrics.counts["redis_failures"] > 0
    redis.delete.assert_awaited_once_with(cache.key("roads", "test"))


async def test_no_cache():
    s = create_demo(replace(CFG, enable_caching=False))
    s.providers.cache.redis = AsyncMock()
    for _ in range(2):
        assert (await s.optimize(REQUEST)).status == "optimized"
    s.providers.cache.redis.get.assert_not_called()
    assert s.metrics.counts["walk_calls"] == 4


def test_key_isolation():
    c = PickupCache(CFG, PickupMetrics())
    other = PickupCache(replace(CFG, cache_version="new"), PickupMetrics())
    keys = [c.key("walk", ("ors", 25)), c.key("walk", ("ors", 10)),
            c.key("walk", ("other", 25)), c.key("roads", ("ors", 25)),
            other.key("walk", ("ors", 25))]
    assert len(set(keys)) == 5


@pytest.mark.parametrize("state", ["current", "expired", "duplicate", "missing", "conflict"])
async def test_registry(tmp_path, state):
    path = tmp_path / "fixture.json"
    now = datetime.now(timezone.utc)
    s = create_demo(CFG)
    entries = [
        dict(**asdict(p), source="unit fixture", road_type="residential",
             vehicle_access=True, is_private=False, pedestrian_access=True,
             stopping_allowed=True, verified_at=(now - timedelta(days=2)).isoformat(),
             expires_at=(now + timedelta(days=-1 if state == "expired" else 1)).isoformat())
        for p in s.providers.roads.points[:2]
    ]
    if state == "duplicate":
        entries.append(entries[1])
    if state == "missing":
        entries[1].pop("pedestrian_access")
    if state == "conflict":
        entries[1].update(is_designated_pickup=True, stopping_allowed=False)
    path.write_text(json.dumps(entries))
    s.providers.access = PickupRegistry(path)
    s.providers.cache.redis = Memory()
    for _ in range(2):
        result = await s.optimize(REQUEST)
        assert result.requires_passenger_confirmation == (state == "current")
    if state == "current":
        assert s.metrics.counts["access_calls"] == 2
        assert "hit" in result.metadata["cache"]["access"]
        s.providers.access.entries.clear()
        assert not (await s.optimize(REQUEST)).requires_passenger_confirmation


@pytest.mark.integration
@pytest.mark.skipif(os.getenv("RUN_REDIS_TESTS") != "1", reason="Opt-in shared Redis")
async def test_real_redis_cross_instance():
    config = replace(CFG, cache_version="test" + uuid4().hex, cache_ttl_seconds=30)
    first = PickupCache(config, PickupMetrics())
    other = PickupCache(config, PickupMetrics())
    key = first.key("roads", "fixture")
    load = AsyncMock(return_value=[SnappedRoadPoint(DEMO_ORIGIN, 0)])
    try:
        for cache in (first, other):
            points = await cache.fetch("roads", "fixture", load, lambda data: data)
            assert points[0].location == DEMO_ORIGIN
        assert other.metrics.counts["redis_hits"] == 1 and load.await_count == 1
        assert 0 < await redis_client.ttl(key) <= 30
    finally:
        await redis_client.delete(key)
        await redis_client.aclose()

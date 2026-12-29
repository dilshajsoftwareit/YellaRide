import os

from uuid import uuid4

import pytest

from app.cache.redis_client import redis_client

from app.route_optimization.distributed_cache import (
    DistributedRouteCache,
)
from app.route_optimization.models import (
    Coordinate,
    RouteCandidate,
)


pytestmark = pytest.mark.skipif(
    os.getenv("RUN_REDIS_TESTS") != "1",
    reason="Real Redis integration test disabled",
)


@pytest.mark.asyncio
async def test_real_distributed_cache():

    first = DistributedRouteCache(
        ttl_seconds=30
    )

    second = DistributedRouteCache(
        ttl_seconds=30
    )

    key = (
        f"yellaride:optimization:test:{uuid4()}"
    )

    routes = [
        RouteCandidate(
            route_id="redis_test_route",
            distance_meters=5000,
            duration_seconds=600,
            provider="test",
            geometry=[
                Coordinate(17.6868, 83.2185),
                Coordinate(17.7750, 83.3500),
            ],
        )
    ]

    try:

        assert await redis_client.ping()

        await first.set(key, routes)

        result = await second.get(key)

        assert result is not None

        assert (
            result[0].route_id
            == "redis_test_route"
        )

        assert (
            second.stats()["redis_hits"] == 1
        )

        ttl = await redis_client.ttl(key)

        assert 0 < ttl <= 30

    finally:

        await redis_client.delete(key)

        await redis_client.aclose()
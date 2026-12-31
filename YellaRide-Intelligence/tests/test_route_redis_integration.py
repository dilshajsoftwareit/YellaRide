import asyncio
import os

from uuid import uuid4

import pytest

from app.schemas.route_cache import RouteCacheConfig

from app.services.route_cache import RouteCache

from app.services.cached_routing import CachedRoutingService

from app.schemas.routing_profile import RoutingProvider

from app.schemas.provider_fallback import FallbackPolicy

from app.services.provider_fallback import (
    ProviderFallbackEngine
)

from scripts.demo_provider_fallback import (
    create_synthetic_response
)

from tests.routing_test_helpers import make_request


pytestmark = pytest.mark.skipif(
    os.getenv("RUN_REDIS_TESTS") != "1",
    reason="Real Redis tests require explicit activation"
)


@pytest.mark.asyncio
async def test_real_redis_cache_workflow():

    from app.cache.redis_client import redis_client

    calls = []

    async def handler(request, resolution):

        calls.append(
            resolution.provider.value
        )

        return create_synthetic_response(
            request,
            resolution
        )

    namespace = (
        f"yellaride:test:route:{uuid4().hex}"
    )

    cache = RouteCache(
        redis_client,
        RouteCacheConfig(
            namespace=namespace,
            driving_ttl_seconds=30,
            operation_timeout_seconds=2
        )
    )

    engine = ProviderFallbackEngine(
        handlers={
            RoutingProvider.OSRM: handler
        },
        policy=FallbackPolicy(
            max_retries=0
        )
    )

    service = CachedRoutingService(
        cache=cache,
        fallback_engine=engine
    )

    request = make_request()

    key = service.prepare_cache_key(
        request
    )

    try:

        assert await asyncio.wait_for(
            redis_client.ping(),
            timeout=5
        )

        first = await service.generate_route(
            request
        )

        second = await service.generate_route(
            request
        )

        assert first.metadata.cached is False

        assert second.metadata.cached is True

        assert len(calls) == 1

        stored_data = await redis_client.get(
            key
        )

        assert stored_data is not None

        ttl = await redis_client.ttl(key)

        assert 0 < ttl <= 30

        # Verify cache invalidation.

        assert await service.invalidate_route(
            request
        )

        assert await redis_client.get(key) is None

        third = await service.generate_route(
            request
        )

        assert third.metadata.cached is False

        assert len(calls) == 2

        # Force a short TTL to verify expiration.

        assert await redis_client.expire(
            key,
            1
        )

        for _ in range(30):

            if await redis_client.get(key) is None:

                break

            await asyncio.sleep(0.1)

        assert await redis_client.get(key) is None

        fourth = await service.generate_route(
            request
        )

        assert fourth.metadata.cached is False

        assert len(calls) == 3

    finally:

        try:

            await redis_client.delete(key)

        finally:

            await redis_client.aclose()
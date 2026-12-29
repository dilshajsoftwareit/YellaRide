import pytest

from redis.exceptions import ConnectionError

from app.route_optimization.distributed_cache import (
    DistributedRouteCache,
)
from app.route_optimization.cache_serializer import (
    serialize_routes,
    deserialize_routes,
)
from app.route_optimization.factory import (
    create_route_optimization_service,
)
from app.route_optimization.models import (
    Coordinate,
    RouteCandidate,
    RouteOptimizationRequest,
)


class MockRedisService:

    def __init__(self):

        self.data = {}
        self.fail = False

    async def get(self, key):

        if self.fail:
            raise ConnectionError("Redis unavailable")

        return self.data.get(key)

    async def set(self, key, value, ttl=300):

        if self.fail:
            return False

        self.data[key] = value

        return True

    async def delete(self, key):

        self.data.pop(key, None)

        return True


class MockProvider:

    name = "mock"

    def __init__(self):

        self.calls = 0

    async def get_routes(self, request):

        self.calls += 1

        return [
            RouteCandidate(
                route_id="route_1",
                distance_meters=5000,
                duration_seconds=600,
                provider=self.name,
                geometry=[
                    request.origin,
                    request.destination,
                ],
            )
        ]


@pytest.fixture
def route_request():

    return RouteOptimizationRequest(
        origin=Coordinate(17.6868, 83.2185),
        destination=Coordinate(17.7750, 83.3500),
    )


@pytest.fixture
def routes():

    return [
        RouteCandidate(
            route_id="route_1",
            distance_meters=5000,
            duration_seconds=600,
            provider="mock",
            geometry=[
                Coordinate(17.6868, 83.2185),
                Coordinate(17.7750, 83.3500),
            ],
            eta_seconds=700,
            score=1.2,
        )
    ]


def test_serialization(routes):

    result = deserialize_routes(
        serialize_routes(routes)
    )

    assert result[0].route_id == "route_1"
    assert result[0].distance_meters == 5000
    assert len(result[0].geometry) == 2


def test_eta_not_cached(routes):

    result = deserialize_routes(
        serialize_routes(routes)
    )

    assert result[0].eta_seconds is None
    assert result[0].score is None


def test_deterministic_cache_key(route_request):

    cache = DistributedRouteCache(
        redis_service=MockRedisService()
    )

    first = cache.build_key(
        route_request, "osrm"
    )

    second = cache.build_key(
        route_request, "osrm"
    )

    assert first == second


def test_provider_specific_key(route_request):

    cache = DistributedRouteCache(
        redis_service=MockRedisService()
    )

    assert (
        cache.build_key(route_request, "osrm")
        != cache.build_key(route_request, "ors")
    )


@pytest.mark.asyncio
async def test_redis_cache_hit(routes):

    cache = DistributedRouteCache(
        redis_service=MockRedisService()
    )

    await cache.set("route", routes)

    result = await cache.get("route")

    assert result[0].distance_meters == 5000
    assert cache.stats()["redis_hits"] == 1


@pytest.mark.asyncio
async def test_cache_miss():

    cache = DistributedRouteCache(
        redis_service=MockRedisService()
    )

    assert await cache.get("missing") is None
    assert cache.stats()["misses"] == 1


@pytest.mark.asyncio
async def test_shared_cache(routes):

    redis = MockRedisService()

    first = DistributedRouteCache(
        redis_service=redis
    )

    second = DistributedRouteCache(
        redis_service=redis
    )

    await first.set("route", routes)

    result = await second.get("route")

    assert result[0].route_id == "route_1"
    assert second.stats()["redis_hits"] == 1


@pytest.mark.asyncio
async def test_local_fallback(routes):

    redis = MockRedisService()

    cache = DistributedRouteCache(
        redis_service=redis
    )

    await cache.set("route", routes)

    redis.fail = True

    result = await cache.get("route")

    assert result is not None
    assert cache.stats()["local_hits"] == 1


@pytest.mark.asyncio
async def test_redis_write_failure(routes):

    redis = MockRedisService()
    redis.fail = True

    cache = DistributedRouteCache(
        redis_service=redis
    )

    await cache.set("route", routes)

    assert await cache.get("route") is not None

    assert (
        cache.stats()["redis_write_failures"] == 1
    )


@pytest.mark.asyncio
async def test_invalid_cached_data():

    redis = MockRedisService()

    redis.data["route"] = [
        {"invalid": True}
    ]

    cache = DistributedRouteCache(
        redis_service=redis
    )

    assert await cache.get("route") is None
    assert "route" not in redis.data


@pytest.mark.asyncio
async def test_empty_routes_not_cached():

    redis = MockRedisService()

    cache = DistributedRouteCache(
        redis_service=redis
    )

    await cache.set("route", [])

    assert "route" not in redis.data


@pytest.mark.asyncio
async def test_distributed_factory(route_request):

    provider = MockProvider()

    cache = DistributedRouteCache(
        redis_service=MockRedisService()
    )

    service = create_route_optimization_service(
        primary_provider=provider,
        use_redis=True,
        distributed_cache=cache,
    )

    first = await service.optimize(route_request)

    second = await service.optimize(route_request)

    assert provider.calls == 1

    assert (
        first.selected_route.route_id
        == second.selected_route.route_id
    )


@pytest.mark.asyncio
async def test_redis_outage_factory(route_request):

    redis = MockRedisService()
    redis.fail = True

    provider = MockProvider()

    cache = DistributedRouteCache(
        redis_service=redis
    )

    service = create_route_optimization_service(
        primary_provider=provider,
        use_redis=True,
        distributed_cache=cache,
    )

    await service.optimize(route_request)
    await service.optimize(route_request)

    assert provider.calls == 1
    assert cache.stats()["local_hits"] == 1
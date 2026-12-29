import asyncio

import pytest

from app.route_optimization.cache import RouteCache
from app.route_optimization.cached_provider import (
    CachedRoutingProvider,
)
from app.route_optimization.fallback import (
    FallbackRoutingProvider,
)
from app.route_optimization.factory import (
    create_route_optimization_service,
)
from app.route_optimization.config import (
    RouteOptimizationConfig,
)
from app.route_optimization.models import (
    Coordinate,
    RouteCandidate,
    RouteOptimizationRequest,
)
from app.route_optimization.exceptions import (
    RouteProviderError,
)


class MockProvider:

    def __init__(
        self,
        name="mock",
        fail=False,
        empty=False,
        delay=0,
    ):

        self.name = name
        self.fail = fail
        self.empty = empty
        self.delay = delay
        self.calls = 0

    async def get_routes(self, request):

        self.calls += 1

        if self.delay:
            await asyncio.sleep(self.delay)

        if self.fail:
            raise RuntimeError("Provider unavailable")

        if self.empty:
            return []

        return [
            RouteCandidate(
                route_id=f"{self.name}_1",
                distance_meters=5000,
                duration_seconds=600,
                provider=self.name,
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
        )
    ]


def test_cache_hit(routes):

    cache = RouteCache()

    cache.set(("route",), routes)

    assert cache.get(("route",)) == routes


def test_cache_miss():

    cache = RouteCache()

    assert cache.get(("missing",)) is None


def test_cache_expiration(routes):

    now = [0.0]

    cache = RouteCache(
        ttl_seconds=10,
        clock=lambda: now[0],
    )

    cache.set(("route",), routes)

    now[0] = 11.0

    assert cache.get(("route",)) is None


def test_cache_eviction(routes):

    cache = RouteCache(max_entries=2)

    cache.set(("a",), routes)
    cache.set(("b",), routes)
    cache.set(("c",), routes)

    assert cache.get(("a",)) is None
    assert cache.get(("c",)) is not None


def test_lru_behavior(routes):

    cache = RouteCache(max_entries=2)

    cache.set(("a",), routes)
    cache.set(("b",), routes)

    cache.get(("a",))

    cache.set(("c",), routes)

    assert cache.get(("b",)) is None
    assert cache.get(("a",)) is not None


def test_cache_clear(routes):

    cache = RouteCache()

    cache.set(("route",), routes)

    cache.clear()

    assert cache.stats()["entries"] == 0


def test_cache_statistics(routes):

    cache = RouteCache()

    cache.set(("route",), routes)

    cache.get(("route",))
    cache.get(("missing",))

    stats = cache.stats()

    assert stats["hits"] == 1
    assert stats["misses"] == 1
    assert stats["hit_rate_percent"] == 50


def test_cache_data_isolation(routes):

    cache = RouteCache()

    cache.set(("route",), routes)

    result = cache.get(("route",))

    result[0].distance_meters = 9999

    assert (
        cache.get(("route",))[0].distance_meters
        == 5000
    )


def test_empty_routes_not_cached():

    cache = RouteCache()

    cache.set(("route",), [])

    assert cache.get(("route",)) is None


def test_provider_specific_keys(route_request):

    cache = RouteCache()

    assert (
        cache.build_key(route_request, "osrm")
        != cache.build_key(route_request, "ors")
    )


@pytest.mark.asyncio
async def test_primary_provider_success(route_request):

    primary = MockProvider("osrm")
    secondary = MockProvider("ors")

    provider = FallbackRoutingProvider(
        primary,
        secondary,
    )

    routes = await provider.get_routes(route_request)

    assert routes[0].provider == "osrm"
    assert secondary.calls == 0


@pytest.mark.asyncio
async def test_provider_fallback(route_request):

    primary = MockProvider("osrm", fail=True)
    secondary = MockProvider("ors")

    provider = FallbackRoutingProvider(
        primary,
        secondary,
    )

    routes = await provider.get_routes(route_request)

    assert routes[0].provider == "ors"
    assert provider.fallback_count == 1


@pytest.mark.asyncio
async def test_empty_primary_fallback(route_request):

    primary = MockProvider("osrm", empty=True)
    secondary = MockProvider("ors")

    provider = FallbackRoutingProvider(
        primary,
        secondary,
    )

    routes = await provider.get_routes(route_request)

    assert routes[0].provider == "ors"


@pytest.mark.asyncio
async def test_both_providers_fail(route_request):

    provider = FallbackRoutingProvider(
        MockProvider("osrm", fail=True),
        MockProvider("ors", fail=True),
    )

    with pytest.raises(RouteProviderError):

        await provider.get_routes(route_request)


@pytest.mark.asyncio
async def test_disabled_fallback(route_request):

    secondary = MockProvider("ors")

    config = RouteOptimizationConfig(
        enable_provider_fallback=False
    )

    provider = FallbackRoutingProvider(
        MockProvider("osrm", fail=True),
        secondary,
        config,
    )

    with pytest.raises(RouteProviderError):

        await provider.get_routes(route_request)

    assert secondary.calls == 0


@pytest.mark.asyncio
async def test_cached_provider(route_request):

    provider = MockProvider()

    cached = CachedRoutingProvider(
        provider,
        RouteCache(),
    )

    await cached.get_routes(route_request)
    await cached.get_routes(route_request)

    assert provider.calls == 1


@pytest.mark.asyncio
async def test_factory_integration(route_request):

    primary = MockProvider("osrm")
    cache = RouteCache()

    service = create_route_optimization_service(
        primary_provider=primary,
        cache=cache,
    )

    first = await service.optimize(route_request)
    second = await service.optimize(route_request)

    assert (
        first.selected_route.route_id
        == second.selected_route.route_id
    )

    assert primary.calls == 1
    assert cache.stats()["hits"] == 1


@pytest.mark.asyncio
async def test_factory_fallback(route_request):

    service = create_route_optimization_service(
        primary_provider=MockProvider(
            "osrm", fail=True
        ),
        secondary_provider=MockProvider("ors"),
    )

    result = await service.optimize(route_request)

    assert result.selected_route.provider == "ors"


@pytest.mark.asyncio
async def test_timeout_fallback(route_request):

    config = RouteOptimizationConfig(
        request_timeout_seconds=0.05
    )

    service = create_route_optimization_service(
        primary_provider=MockProvider(
            "osrm", delay=1
        ),
        secondary_provider=MockProvider("ors"),
        config=config,
    )

    result = await service.optimize(route_request)

    assert result.selected_route.provider == "ors"


@pytest.mark.asyncio
async def test_eta_recalculated_after_cache_hit(
    route_request
):

    class MockETA:

        def __init__(self):
            self.calls = 0

        async def predict_eta(self, route, request):

            self.calls += 1

            return 600 + self.calls * 60

    eta = MockETA()
    primary = MockProvider("osrm")

    service = create_route_optimization_service(
        primary_provider=primary,
        eta_provider=eta,
    )

    first = await service.optimize(route_request)
    second = await service.optimize(route_request)

    assert primary.calls == 1
    assert eta.calls == 2

    assert first.selected_route.eta_seconds == 660
    assert second.selected_route.eta_seconds == 720
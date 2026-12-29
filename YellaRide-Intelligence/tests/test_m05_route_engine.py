import asyncio

import pytest

from app.route_optimization.engine import (
    RouteOptimizationEngine,
)
from app.route_optimization.models import (
    Coordinate,
    RouteCandidate,
    RouteOptimizationRequest,
)
from app.route_optimization.config import (
    RouteOptimizationConfig,
)
from app.route_optimization.exceptions import (
    RouteNotFoundError,
    RouteProviderError,
    RouteTimeoutError,
)


class MockRoutingProvider:

    name = "mock"

    async def get_routes(self, request):

        return [
            RouteCandidate(
                route_id="route_1",
                distance_meters=10000,
                duration_seconds=1200,
                provider=self.name,
            ),
            RouteCandidate(
                route_id="route_2",
                distance_meters=12000,
                duration_seconds=1000,
                provider=self.name,
            ),
        ]


class EmptyRoutingProvider:

    name = "empty"

    async def get_routes(self, request):
        return []


class FailedRoutingProvider:

    name = "failed"

    async def get_routes(self, request):
        raise RuntimeError("Provider unavailable")


class SlowRoutingProvider:

    name = "slow"

    async def get_routes(self, request):
        await asyncio.sleep(1)
        return []


class DuplicateRoutingProvider:

    name = "duplicate"

    async def get_routes(self, request):

        route = RouteCandidate(
            route_id="route_1",
            distance_meters=10000,
            duration_seconds=1200,
            provider=self.name,
        )

        return [route, route]


class InvalidRoutingProvider:

    name = "invalid"

    async def get_routes(self, request):

        return [
            RouteCandidate(
                route_id="invalid_route",
                distance_meters=0,
                duration_seconds=0,
                provider=self.name,
            )
        ]


@pytest.fixture
def route_request():

    return RouteOptimizationRequest(
        origin=Coordinate(17.6868, 83.2185),
        destination=Coordinate(17.7750, 83.3500),
    )


@pytest.mark.asyncio
async def test_generate_routes(route_request):

    engine = RouteOptimizationEngine(
        MockRoutingProvider()
    )

    routes = await engine.generate_routes(route_request)

    assert len(routes) == 2
    assert routes[0].route_id == "route_1"


@pytest.mark.asyncio
async def test_route_distance(route_request):

    engine = RouteOptimizationEngine(
        MockRoutingProvider()
    )

    routes = await engine.generate_routes(route_request)

    assert routes[0].distance_meters == 10000


@pytest.mark.asyncio
async def test_route_limit(route_request):

    route_request.alternatives = 1

    engine = RouteOptimizationEngine(
        MockRoutingProvider()
    )

    routes = await engine.generate_routes(route_request)

    assert len(routes) == 1


@pytest.mark.asyncio
async def test_empty_routes(route_request):

    engine = RouteOptimizationEngine(
        EmptyRoutingProvider()
    )

    with pytest.raises(RouteNotFoundError):
        await engine.generate_routes(route_request)


@pytest.mark.asyncio
async def test_provider_failure(route_request):

    engine = RouteOptimizationEngine(
        FailedRoutingProvider()
    )

    with pytest.raises(RouteProviderError):
        await engine.generate_routes(route_request)


@pytest.mark.asyncio
async def test_provider_timeout(route_request):

    config = RouteOptimizationConfig(
        request_timeout_seconds=0.01
    )

    engine = RouteOptimizationEngine(
        SlowRoutingProvider(),
        config,
    )

    with pytest.raises(RouteTimeoutError):
        await engine.generate_routes(route_request)


@pytest.mark.asyncio
async def test_duplicate_routes(route_request):

    engine = RouteOptimizationEngine(
        DuplicateRoutingProvider()
    )

    routes = await engine.generate_routes(route_request)

    assert len(routes) == 1


@pytest.mark.asyncio
async def test_invalid_routes(route_request):

    engine = RouteOptimizationEngine(
        InvalidRoutingProvider()
    )

    with pytest.raises(RouteNotFoundError):
        await engine.generate_routes(route_request)


@pytest.mark.asyncio
async def test_same_origin_destination():

    point = Coordinate(17.6868, 83.2185)

    request = RouteOptimizationRequest(
        origin=point,
        destination=point,
    )

    engine = RouteOptimizationEngine(
        MockRoutingProvider()
    )

    with pytest.raises(ValueError):
        await engine.generate_routes(request)


@pytest.mark.asyncio
async def test_configured_route_limit(route_request):

    config = RouteOptimizationConfig(
        max_alternatives=2,
        default_alternatives=2,
    )

    engine = RouteOptimizationEngine(
        MockRoutingProvider(),
        config,
    )

    with pytest.raises(ValueError):
        await engine.generate_routes(route_request)
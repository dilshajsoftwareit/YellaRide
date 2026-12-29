import asyncio

import pytest

from app.route_optimization.models import (
    Coordinate,
    RouteCandidate,
    RoutePreference,
    RouteOptimizationRequest,
)
from app.route_optimization.config import (
    RouteOptimizationConfig,
)
from app.route_optimization.eta_integration import (
    ETAIntegrationEngine,
)
from app.route_optimization.service import (
    RouteOptimizationService,
)


class MockETAProvider:

    async def predict_eta(self, route, request):

        predictions = {
            "route_a": 1620,
            "route_b": 1200,
            "route_c": 1440,
        }

        return predictions[route.route_id]


class FailedETAProvider:

    async def predict_eta(self, route, request):
        raise RuntimeError("ETA unavailable")


class PartialETAProvider:

    async def predict_eta(self, route, request):

        if route.route_id == "route_b":
            raise RuntimeError("Prediction failed")

        return 1500


class SlowETAProvider:

    async def predict_eta(self, route, request):
        await asyncio.sleep(1)
        return 1000


class InvalidETAProvider:

    def __init__(self, value):
        self.value = value

    async def predict_eta(self, route, request):
        return self.value


@pytest.fixture
def routes():

    return [
        RouteCandidate(
            route_id="route_a",
            distance_meters=8500,
            duration_seconds=1080,
            provider="mock",
        ),
        RouteCandidate(
            route_id="route_b",
            distance_meters=7200,
            duration_seconds=1320,
            provider="mock",
        ),
        RouteCandidate(
            route_id="route_c",
            distance_meters=10100,
            duration_seconds=1500,
            provider="mock",
        ),
    ]


@pytest.fixture
def route_request():

    return RouteOptimizationRequest(
        origin=Coordinate(17.6868, 83.2185),
        destination=Coordinate(17.7750, 83.3500),
        preference=RoutePreference.FASTEST,
    )


@pytest.mark.asyncio
async def test_eta_enrichment(routes, route_request):

    engine = ETAIntegrationEngine(
        MockETAProvider()
    )

    result = await engine.enrich_routes(
        routes, route_request
    )

    assert result[0].eta_seconds == 1620
    assert result[1].eta_seconds == 1200
    assert result[2].eta_seconds == 1440


@pytest.mark.asyncio
async def test_original_routes_unchanged(
    routes, route_request
):

    engine = ETAIntegrationEngine(
        MockETAProvider()
    )

    await engine.enrich_routes(
        routes, route_request
    )

    assert all(
        route.eta_seconds is None
        for route in routes
    )


@pytest.mark.asyncio
async def test_failed_eta_fallback(
    routes, route_request
):

    engine = ETAIntegrationEngine(
        FailedETAProvider()
    )

    result = await engine.enrich_routes(
        routes, route_request
    )

    assert result[0].effective_duration == 1080


@pytest.mark.asyncio
async def test_partial_eta_fallback(
    routes, route_request
):

    engine = ETAIntegrationEngine(
        PartialETAProvider()
    )

    result = await engine.enrich_routes(
        routes, route_request
    )

    assert all(
        route.eta_seconds is None
        for route in result
    )


@pytest.mark.asyncio
async def test_eta_timeout(routes, route_request):

    config = RouteOptimizationConfig(
        request_timeout_seconds=0.01
    )

    engine = ETAIntegrationEngine(
        SlowETAProvider(),
        config,
    )

    result = await engine.enrich_routes(
        routes, route_request
    )

    assert result[0].eta_seconds is None


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "value",
    [
        -100,
        0,
        float("nan"),
        float("inf"),
        None,
        True,
    ],
)
async def test_invalid_eta(
    routes, route_request, value
):

    engine = ETAIntegrationEngine(
        InvalidETAProvider(value)
    )

    result = await engine.enrich_routes(
        routes, route_request
    )

    assert all(
        route.eta_seconds is None
        for route in result
    )


@pytest.mark.asyncio
async def test_disabled_eta(
    routes, route_request
):

    config = RouteOptimizationConfig(
        enable_eta_integration=False
    )

    engine = ETAIntegrationEngine(
        MockETAProvider(),
        config,
    )

    result = await engine.enrich_routes(
        routes, route_request
    )

    assert result[0].eta_seconds is None


@pytest.mark.asyncio
async def test_no_eta_provider(
    routes, route_request
):

    engine = ETAIntegrationEngine()

    result = await engine.enrich_routes(
        routes, route_request
    )

    assert result == routes


@pytest.mark.asyncio
async def test_eta_changes_selected_route(
    routes, route_request
):

    class MockRoutingProvider:

        name = "mock"

        async def get_routes(self, request):
            return routes

    service = RouteOptimizationService(
        provider=MockRoutingProvider(),
        eta_provider=MockETAProvider(),
    )

    result = await service.optimize(route_request)

    assert result.selected_route.route_id == "route_b"
    assert result.selected_route.eta_seconds == 1200


@pytest.mark.asyncio
async def test_service_eta_failure(
    routes, route_request
):

    class MockRoutingProvider:

        name = "mock"

        async def get_routes(self, request):
            return routes

    service = RouteOptimizationService(
        provider=MockRoutingProvider(),
        eta_provider=FailedETAProvider(),
    )

    result = await service.optimize(route_request)

    assert result.selected_route.route_id == "route_a"


@pytest.mark.asyncio
async def test_empty_route_collection(route_request):

    engine = ETAIntegrationEngine(
        MockETAProvider()
    )

    result = await engine.enrich_routes(
        [], route_request
    )

    assert result == []
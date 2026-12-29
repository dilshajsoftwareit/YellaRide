import pytest

from app.route_optimization import (
    Coordinate,
    RouteCandidate,
    RoutePreference,
    RouteOptimizationRequest,
    RouteOptimizationResponse,
    RouteOptimizationConfig,
    RouteOptimizationService,
)

from app.route_optimization.exceptions import (
    RouteNotFoundError,
    RouteProviderError,
)


class MockRoutingProvider:

    name = "mock"

    async def get_routes(self, request):

        return [
            RouteCandidate(
                route_id="route_a",
                distance_meters=8500,
                duration_seconds=1080,
                provider=self.name,
            ),
            RouteCandidate(
                route_id="route_b",
                distance_meters=7200,
                duration_seconds=1320,
                provider=self.name,
            ),
            RouteCandidate(
                route_id="route_c",
                distance_meters=10100,
                duration_seconds=1500,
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


class SingleRoutingProvider:

    name = "single"

    async def get_routes(self, request):

        return [
            RouteCandidate(
                route_id="single_route",
                distance_meters=5000,
                duration_seconds=600,
                provider=self.name,
            )
        ]


@pytest.fixture
def service():

    return RouteOptimizationService(
        MockRoutingProvider()
    )


@pytest.fixture
def route_request():

    return RouteOptimizationRequest(
        origin=Coordinate(17.6868, 83.2185),
        destination=Coordinate(17.7750, 83.3500),
        alternatives=3,
    )


@pytest.mark.asyncio
async def test_optimization_response(
    service, route_request
):

    result = await service.optimize(route_request)

    assert isinstance(
        result,
        RouteOptimizationResponse,
    )


@pytest.mark.asyncio
async def test_fastest_selection(
    service, route_request
):

    route_request.preference = RoutePreference.FASTEST

    result = await service.optimize(route_request)

    assert result.selected_route.route_id == "route_a"


@pytest.mark.asyncio
async def test_shortest_selection(
    service, route_request
):

    route_request.preference = RoutePreference.SHORTEST

    result = await service.optimize(route_request)

    assert result.selected_route.route_id == "route_b"


@pytest.mark.asyncio
async def test_balanced_selection(
    service, route_request
):

    result = await service.optimize(route_request)

    assert result.selected_route.route_id == "route_a"


@pytest.mark.asyncio
async def test_alternative_routes(
    service, route_request
):

    result = await service.optimize(route_request)

    assert len(result.alternative_routes) == 2


@pytest.mark.asyncio
async def test_total_routes(
    service, route_request
):

    result = await service.optimize(route_request)

    assert result.total_routes == 3


@pytest.mark.asyncio
async def test_selected_route_not_duplicated(
    service, route_request
):

    result = await service.optimize(route_request)

    alternative_ids = [
        route.route_id
        for route in result.alternative_routes
    ]

    assert (
        result.selected_route.route_id
        not in alternative_ids
    )


@pytest.mark.asyncio
async def test_alternatives_are_ranked(
    service, route_request
):

    result = await service.optimize(route_request)

    scores = [
        result.selected_route.score
    ] + [
        route.score
        for route in result.alternative_routes
    ]

    assert scores == sorted(scores)


@pytest.mark.asyncio
async def test_processing_time(
    service, route_request
):

    result = await service.optimize(route_request)

    assert result.processing_time_ms >= 0


@pytest.mark.asyncio
async def test_preference_preserved(
    service, route_request
):

    route_request.preference = RoutePreference.SHORTEST

    result = await service.optimize(route_request)

    assert result.preference == RoutePreference.SHORTEST


@pytest.mark.asyncio
async def test_empty_routes(route_request):

    service = RouteOptimizationService(
        EmptyRoutingProvider()
    )

    with pytest.raises(RouteNotFoundError):
        await service.optimize(route_request)


@pytest.mark.asyncio
async def test_provider_failure(route_request):

    service = RouteOptimizationService(
        FailedRoutingProvider()
    )

    with pytest.raises(RouteProviderError):
        await service.optimize(route_request)


@pytest.mark.asyncio
async def test_single_route(route_request):

    service = RouteOptimizationService(
        SingleRoutingProvider()
    )

    result = await service.optimize(route_request)

    assert result.total_routes == 1
    assert result.alternative_routes == []
    assert result.selected_route.score == pytest.approx(1)


@pytest.mark.asyncio
async def test_custom_scoring_weights(route_request):

    config = RouteOptimizationConfig(
        duration_weight=0.1,
        distance_weight=0.9,
    )

    service = RouteOptimizationService(
        MockRoutingProvider(),
        config=config,
    )

    result = await service.optimize(route_request)

    assert result.selected_route.route_id == "route_b"


@pytest.mark.asyncio
async def test_same_origin_destination(service):

    point = Coordinate(17.6868, 83.2185)

    request = RouteOptimizationRequest(
        origin=point,
        destination=point,
    )

    with pytest.raises(ValueError):
        await service.optimize(request)
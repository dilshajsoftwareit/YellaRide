import pytest

from app.route_optimization.cached_provider import (
    CachedRoutingProvider,
)
from app.route_optimization.cache import RouteCache
from app.route_optimization.exceptions import (
    RouteTimeoutError,
)
from app.route_optimization.fallback import (
    FallbackRoutingProvider,
)
from app.route_optimization.models import (
    Coordinate,
    RouteCandidate,
    RouteOptimizationRequest,
    RouteOptimizationResponse,
)
from app.route_optimization.monitoring.metrics import (
    RouteOptimizationMetrics,
)
from app.route_optimization.monitoring.provider_metrics import (
    ProviderAttemptMetrics,
)


class MockProvider:

    def __init__(
        self,
        name,
        bend,
        empty=False,
        error=None,
    ):
        self.name = name
        self.bend = bend
        self.empty = empty
        self.error = error

    async def get_routes(self, request):

        if self.error:
            raise self.error

        if self.empty:
            return []

        return [
            RouteCandidate(
                route_id=self.name,
                provider=self.name,
                distance_meters=15000,
                duration_seconds=900,
                geometry=[
                    request.origin,
                    Coordinate(self.bend, 83.25),
                    request.destination,
                ],
            )
        ]


def create_request():
    return RouteOptimizationRequest(
        origin=Coordinate(17.68, 83.21),
        destination=Coordinate(17.77, 83.35),
        alternatives=2,
    )


def test_provider_statistics():

    metrics = ProviderAttemptMetrics()

    metrics.record(
        "osrm",
        "success",
        200,
        route_count=2,
    )

    metrics.record(
        "osrm",
        "unavailable",
        400,
        timed_out=True,
    )

    result = metrics.snapshot()["osrm"]

    assert result["attempts"] == 2
    assert result["success"] == 1
    assert result["unavailable"] == 1
    assert result["timeouts"] == 1
    assert result["returned_routes"] == 2
    assert result["success_rate_percent"] == 50
    assert result["average_latency_ms"] == 300


@pytest.mark.asyncio
async def test_cache_does_not_increase_provider_attempts():

    provider = FallbackRoutingProvider(
        primary=MockProvider("osrm", 17.70),
        secondary=MockProvider("ors", 17.75),
    )

    cached_provider = CachedRoutingProvider(
        provider=provider,
        cache=RouteCache(),
    )

    request = create_request()

    first = await cached_provider.get_routes(request)
    second = await cached_provider.get_routes(request)

    result = provider.provider_metrics.snapshot()

    assert len(first) == 2
    assert len(second) == 2
    assert request.cache_status == "hit"
    assert result["osrm"]["attempts"] == 1
    assert result["ors"]["attempts"] == 1


@pytest.mark.asyncio
async def test_failed_provider_statistics():

    provider = FallbackRoutingProvider(
        primary=MockProvider(
            "osrm",
            17.70,
            empty=True,
        ),
        secondary=MockProvider(
            "ors",
            17.75,
            error=RouteTimeoutError("test timeout"),
        ),
    )

    with pytest.raises(RouteTimeoutError):
        await provider.get_routes(create_request())

    result = provider.provider_metrics.snapshot()

    assert result["osrm"]["no_route"] == 1
    assert result["ors"]["unavailable"] == 1
    assert result["ors"]["timeouts"] == 1


def test_cache_and_eta_source_metrics():

    metrics = RouteOptimizationMetrics()

    route = RouteCandidate(
        route_id="test_route",
        provider="osrm",
        distance_meters=10000,
        duration_seconds=600,
        eta_seconds=660,
    )

    response = RouteOptimizationResponse(
        selected_route=route,
        metadata={
            "cache_status": "hit",
            "duration_source": "m04_eta",
        },
    )

    metrics.record_success(response, 50)

    snapshot = metrics.snapshot()

    assert snapshot["requests"]["total"] == 1
    assert snapshot["requests"]["successful"] == 1
    assert snapshot["cache_statuses"]["hit"] == 1
    assert snapshot["duration_sources"]["m04_eta"] == 1
    assert snapshot["eta"]["available"] == 1

    assert snapshot["latency"]["p95_ms"] == 50
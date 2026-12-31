import asyncio

import pytest

from app.route_optimization.models import (
    Coordinate,
    RouteCandidate,
    RouteOptimizationResponse,
    RoutePreference,
)

from app.route_optimization.exceptions import (
    RouteNotFoundError,
)

from app.pickup_optimization.models import (
    PickupCandidate,
    PickupCandidateType,
    PickupOptimizationRequest,
    AccessibilityStatus,
)

from app.pickup_optimization.accessibility import (
    PickupAccessibilityResult,
)

from app.pickup_optimization.routing import (
    PickupRoutingEngine,
)


DRIVER = Coordinate(17.6868, 83.2185)

PASSENGER = Coordinate(17.7200, 83.3000)


class FakeRouteService:

    def __init__(
        self,
        fail=False,
        eta_seconds=300,
        duration_seconds=360,
    ):

        self.fail = fail
        self.eta_seconds = eta_seconds
        self.duration_seconds = duration_seconds
        self.calls = []

    async def optimize(self, request):

        self.calls.append(request)

        if self.fail:

            raise RouteNotFoundError(
                "No route available"
            )

        return RouteOptimizationResponse(
            selected_route=RouteCandidate(
                route_id="route-001",
                distance_meters=1500,
                duration_seconds=(
                    self.duration_seconds
                ),
                eta_seconds=self.eta_seconds,
                provider="osrm",
                geometry=[
                    request.origin,
                    request.destination,
                ],
            ),
            preference=RoutePreference.FASTEST,
        )


def create_candidate(
    candidate_id="pickup-001",
    status=AccessibilityStatus.ACCESSIBLE,
    original=True,
):

    return PickupCandidate(
        candidate_id=candidate_id,
        location=PASSENGER,
        candidate_type=(
            PickupCandidateType.ORIGINAL
            if original
            else PickupCandidateType.NEARBY_ROAD
        ),
        accessibility=status,
    )


def create_request():

    return PickupOptimizationRequest(
        driver_id="driver-001",
        driver_location=DRIVER,
        passenger_location=PASSENGER,
        gps_accuracy_meters=15,
    )


def test_successful_routing():

    engine = PickupRoutingEngine(
        FakeRouteService()
    )

    result = asyncio.run(
        engine.route_candidate(
            DRIVER,
            create_candidate(),
        )
    )

    assert result.driver_distance_meters == 1500
    assert result.driver_eta_seconds == 300

    assert (
        result.metadata["routing_status"]
        == "success"
    )


def test_fastest_route_preference():

    service = FakeRouteService()

    engine = PickupRoutingEngine(service)

    asyncio.run(
        engine.route_candidate(
            DRIVER,
            create_candidate(),
        )
    )

    assert (
        service.calls[0].preference
        == RoutePreference.FASTEST
    )


def test_correct_route_coordinates():

    service = FakeRouteService()

    engine = PickupRoutingEngine(service)

    asyncio.run(
        engine.route_candidate(
            DRIVER,
            create_candidate(),
        )
    )

    assert service.calls[0].origin == DRIVER

    assert (
        service.calls[0].destination
        == PASSENGER
    )


def test_route_geometry():

    engine = PickupRoutingEngine(
        FakeRouteService()
    )

    result = asyncio.run(
        engine.route_candidate(
            DRIVER,
            create_candidate(),
        )
    )

    assert len(result.geometry) == 2
    assert result.geometry[0] == DRIVER
    assert result.geometry[-1] == PASSENGER


def test_provider_duration_fallback():

    engine = PickupRoutingEngine(
        FakeRouteService(
            eta_seconds=None
        )
    )

    result = asyncio.run(
        engine.route_candidate(
            DRIVER,
            create_candidate(),
        )
    )

    assert result.driver_eta_seconds == 360

    assert (
        result.metadata["duration_source"]
        == "provider_duration"
    )


def test_route_provider_failure():

    engine = PickupRoutingEngine(
        FakeRouteService(fail=True)
    )

    result = asyncio.run(
        engine.route_candidate(
            DRIVER,
            create_candidate(),
        )
    )

    assert result.driver_eta_seconds is None
    assert result.driver_distance_meters is None

    assert (
        result.metadata["routing_status"]
        == "failed"
    )


def test_candidate_not_mutated():

    candidate = create_candidate()

    engine = PickupRoutingEngine(
        FakeRouteService()
    )

    result = asyncio.run(
        engine.route_candidate(
            DRIVER,
            candidate,
        )
    )

    assert result.driver_eta_seconds == 300
    assert candidate.driver_eta_seconds is None


def test_batch_routing():

    original = create_candidate()

    alternative = create_candidate(
        candidate_id="pickup-002",
        original=False,
    )

    accessibility = PickupAccessibilityResult(
        original_candidate=original,
        eligible_candidates=[
            original,
            alternative,
        ],
    )

    service = FakeRouteService()

    engine = PickupRoutingEngine(service)

    result = asyncio.run(
        engine.route_candidates(
            create_request(),
            accessibility,
        )
    )

    assert result.total_routed == 2
    assert result.baseline_available
    assert len(service.calls) == 2


def test_restricted_candidate_excluded():

    original = create_candidate()

    restricted = create_candidate(
        candidate_id="pickup-002",
        status=AccessibilityStatus.RESTRICTED,
        original=False,
    )

    accessibility = PickupAccessibilityResult(
        original_candidate=original,
        eligible_candidates=[original],
        restricted_candidates=[restricted],
    )

    service = FakeRouteService()

    engine = PickupRoutingEngine(service)

    result = asyncio.run(
        engine.route_candidates(
            create_request(),
            accessibility,
        )
    )

    assert result.total_routed == 1
    assert len(result.excluded_candidates) == 1
    assert len(service.calls) == 1


def test_unknown_alternative_excluded():

    original = create_candidate()

    unknown = create_candidate(
        candidate_id="pickup-002",
        status=AccessibilityStatus.UNKNOWN,
        original=False,
    )

    accessibility = PickupAccessibilityResult(
        original_candidate=original,
        eligible_candidates=[original],
        unknown_candidates=[unknown],
    )

    engine = PickupRoutingEngine(
        FakeRouteService()
    )

    result = asyncio.run(
        engine.route_candidates(
            create_request(),
            accessibility,
        )
    )

    assert result.total_routed == 1
    assert len(result.excluded_candidates) == 1


def test_unknown_original_baseline():

    original = create_candidate(
        status=AccessibilityStatus.UNKNOWN
    )

    accessibility = PickupAccessibilityResult(
        original_candidate=original,
        unknown_candidates=[original],
    )

    engine = PickupRoutingEngine(
        FakeRouteService()
    )

    result = asyncio.run(
        engine.route_candidates(
            create_request(),
            accessibility,
        )
    )

    assert result.baseline_available

    assert (
        result.original_candidate.accessibility
        == AccessibilityStatus.UNKNOWN
    )


def test_restricted_original_not_routed():

    original = create_candidate(
        status=AccessibilityStatus.RESTRICTED
    )

    accessibility = PickupAccessibilityResult(
        original_candidate=original,
        restricted_candidates=[original],
    )

    service = FakeRouteService()

    engine = PickupRoutingEngine(service)

    result = asyncio.run(
        engine.route_candidates(
            create_request(),
            accessibility,
        )
    )

    assert result.total_routed == 0
    assert not result.baseline_available
    assert len(service.calls) == 0


def test_batch_provider_failure():

    original = create_candidate()

    accessibility = PickupAccessibilityResult(
        original_candidate=original,
        eligible_candidates=[original],
    )

    engine = PickupRoutingEngine(
        FakeRouteService(fail=True)
    )

    result = asyncio.run(
        engine.route_candidates(
            create_request(),
            accessibility,
        )
    )

    assert result.total_failed == 1
    assert not result.baseline_available
    assert result.warnings


def test_consistent_duration_source():

    class MixedRouteService(FakeRouteService):

        async def optimize(self, request):

            response = await super().optimize(
                request
            )

            if len(self.calls) == 2:

                response.selected_route.eta_seconds = None

            return response

    original = create_candidate()

    alternative = create_candidate(
        candidate_id="pickup-002",
        original=False,
    )

    accessibility = PickupAccessibilityResult(
        original_candidate=original,
        eligible_candidates=[
            original,
            alternative,
        ],
    )

    engine = PickupRoutingEngine(
        MixedRouteService()
    )

    result = asyncio.run(
        engine.route_candidates(
            create_request(),
            accessibility,
        )
    )

    assert (
        result.duration_source
        == "provider_duration"
    )

    assert all(
        candidate.driver_eta_seconds == 360
        for candidate in result.routed_candidates
    )


def test_routing_timeout():

    class SlowRouteService:

        async def optimize(self, request):

            await asyncio.sleep(1)

    engine = PickupRoutingEngine(
        SlowRouteService(),
        timeout_seconds=0.01,
    )

    result = asyncio.run(
        engine.route_candidate(
            DRIVER,
            create_candidate(),
        )
    )

    assert (
        result.metadata["routing_status"]
        == "failed"
    )

    assert result.driver_eta_seconds is None


def test_invalid_timeout():

    with pytest.raises(ValueError):

        PickupRoutingEngine(
            FakeRouteService(),
            timeout_seconds=0,
        )
        
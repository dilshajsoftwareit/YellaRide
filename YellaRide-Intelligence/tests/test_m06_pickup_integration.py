"""End-to-end orchestration tests with deterministic, private provider fixtures."""
import asyncio
from dataclasses import replace
from unittest.mock import AsyncMock

import pytest

from app.pickup_optimization.api_schemas import EXAMPLE, PickupInput
from app.pickup_optimization.config import PickupOptimizationConfig
from app.pickup_optimization.demo import create_demo
from app.pickup_optimization.exceptions import PickupTimeoutError
from app.pickup_optimization.walking import WalkingRoute
from app.route_optimization.live import M04ETAProvider
from app.route_optimization.models import Coordinate


def journey(**changes):
    return PickupInput(**(EXAMPLE | changes)).domain()


def service(**options):
    return create_demo(PickupOptimizationConfig(**options))


async def test_proposal_and_real_eta():
    s = service()
    # Use the actual M04 resolver with OSRM-tagged test data, no network.
    mock = s.providers.roads
    fetch = mock.get_routes

    async def osrm(request):
        return [replace(route, provider="osrm") for route in await fetch(request)]

    mock.get_routes = osrm
    s.routing.route_service.eta_engine.provider = M04ETAProvider()
    result = await s.optimize(journey())
    best = result.recommended_candidate
    assert result.status == "optimized" and result.requires_passenger_confirmation
    assert best.metadata["duration_source"] == "m04_eta" and best.meets_recommendation_rules
    assert best.metadata["score_breakdown"]["final_score"] == best.optimization_score
    assert result.eta_savings_seconds == result.effective_savings_seconds == 170
    assert result.distance_savings_meters == 700
    assert best.passenger_wait_seconds == pytest.approx(190 - best.walking_duration_seconds)
    assert best.driver_wait_seconds == 0
    assert len(result.alternative_candidates) == 4
    assert [c.accessibility.value for c in result.alternative_candidates] == [
        "accessible", "restricted", "unknown", "accessible"
    ]
    assert set(result.metadata["operation_ms"]) == {
        "discovery", "validation", "accessibility", "driving", "walking", "scoring", "recommendation"
    }


@pytest.mark.parametrize("changes", [
    {"allow_alternative_pickup": False}, {"gps_accuracy_meters": None},
    {"gps_accuracy_meters": 90}, {"max_walking_distance_meters": 0},
])
async def test_constraints_skip_discovery(changes):
    s = service()
    result = await s.optimize(journey(**changes))
    assert result.status == "original_retained" and result.warnings
    assert not result.requires_passenger_confirmation and not result.alternative_candidates
    assert s.metrics.counts["roads_calls"] == 0


@pytest.mark.parametrize("change,expected", [
    ({"is_private": True}, "restricted"), ({"pedestrian_access": None}, "unknown"),
    ({"pedestrian_access": False}, "restricted"), ({"stopping_allowed": False}, "restricted"),
    ({"vehicle_access": None}, "unknown"), ({"vehicle_access": False}, "restricted"),
])
async def test_permission_gates(change, expected):
    s = service()
    fixture = s.providers.access
    lookup = fixture.get_road_information

    async def altered(location):
        info = await lookup(location)
        if location != fixture.origin and info:
            return replace(info, **change)
        return info

    fixture.get_road_information = altered
    result = await s.optimize(journey())
    assert result.status == "original_retained"
    assert result.alternative_candidates[0].accessibility == expected
    assert s.metrics.counts["driver_calls"] == 1 and not s.metrics.counts["walk_calls"]


async def test_access_failure_no_claims():
    s = service()
    s.providers.access.get_road_information = AsyncMock(side_effect=RuntimeError("private"))
    result = await s.optimize(journey())
    assert result.status == "no_valid_candidate" and result.recommended_candidate is None
    assert s.metrics.counts["access_failures"] == 5 and "private" not in str(result.warnings)


async def test_driver_outage():
    s = service()
    s.routing.route_service.optimize = AsyncMock(side_effect=RuntimeError())
    result = await s.optimize(journey())
    assert result.status == "no_valid_candidate"
    assert not result.requires_passenger_confirmation
    assert s.metrics.counts["driver_failures"] == 3


async def test_partial_driver_outage():
    s = service()
    optimize = s.routing.route_service.optimize

    async def partial(request):
        if request.destination == s.providers.roads.points[1]:
            raise RuntimeError()
        return await optimize(request)

    s.routing.route_service.optimize = partial
    result = await s.optimize(journey())
    assert result.recommended_candidate.location == s.providers.roads.points[4]
    assert s.metrics.counts["driver_failures"] == 1


@pytest.mark.parametrize("kind", ["empty", "far", "long", "outage", "zero"])
async def test_invalid_walking(kind):
    s = service()

    async def walk(a, b):
        if kind == "outage":
            raise RuntimeError()
        path = {"empty": [], "far": [Coordinate(0, 0), b]}.get(kind, [a, b])
        return WalkingRoute(310 if kind == "long" else 180, 0 if kind == "zero" else 90, path)

    s.providers.walking.get_walking_route = walk
    result = await s.optimize(journey())
    assert result.status == "original_retained" and not result.requires_passenger_confirmation
    assert all(not c.eligible for c in result.alternative_candidates)


@pytest.mark.parametrize("seconds,proposal", [(220, True), (330, True), (331, False), (400, False)])
async def test_effective_threshold_and_wait(seconds, proposal):
    s = service(max_candidates=2)

    async def walk(a, b):
        return WalkingRoute(70, seconds, [a, b])

    s.providers.walking.get_walking_route = walk
    result = await s.optimize(journey())
    alt = result.alternative_candidates[0]
    assert alt.eligible and alt.driver_wait_seconds == seconds - 190
    assert alt.passenger_wait_seconds == 0 and alt.effective_pickup_seconds == seconds
    assert alt.meets_recommendation_rules == result.requires_passenger_confirmation == proposal


async def test_insufficient_driver_savings():
    result = await service(min_eta_savings_seconds=171).optimize(journey())
    assert result.status == "original_retained"
    assert "Insufficient driver ETA savings" in result.alternative_candidates[0].decision_reasons


async def test_mixed_sources():
    s = service()
    optimize = s.routing.route_service.optimize

    async def mixed(request):
        data = await optimize(request)
        if request.destination == s.providers.roads.origin:
            data.selected_route.eta_seconds = 120
            data.metadata["duration_source"] = "m04_eta"
        return data

    s.routing.route_service.optimize = mixed
    result = await s.optimize(journey())
    assert result.original_candidate.driver_eta_seconds == 360
    assert result.metadata["duration_source"] == "provider_duration"
    assert result.eta_savings_seconds == 170


async def test_concurrent_requests_are_bounded():
    s = service(concurrency=2, enable_caching=False)
    fetch = s.providers.roads.find_nearest_roads
    active = peak = 0

    async def paused(*args):
        nonlocal active, peak
        active += 1
        peak = max(active, peak)
        await asyncio.sleep(.02)
        active -= 1
        return await fetch(*args)

    s.providers.roads.find_nearest_roads = paused
    results = await asyncio.gather(*(s.optimize(journey()) for _ in range(5)))
    assert peak == 2 and len({r.metadata["request_id"] for r in results}) == 5
    assert all(r.status == "optimized" for r in results)


async def test_timeout_and_cancellation():
    s = service(overall_timeout_seconds=.1)
    cancelled = asyncio.Event()

    async def blocked(*args):
        try:
            await asyncio.sleep(5)
        finally:
            cancelled.set()

    s.providers.roads.find_nearest_roads = blocked
    with pytest.raises(PickupTimeoutError):
        await s.optimize(journey())
    assert cancelled.is_set()
    task = asyncio.create_task(s.optimize(journey()))
    await asyncio.sleep(.02)
    task.cancel()
    with pytest.raises(asyncio.CancelledError):
        await task
    assert s.metrics.counts["cancelled"] == 1


async def test_provider_timeout_degrades():
    s = service(request_timeout_seconds=.1)

    async def blocked(*args):
        await asyncio.sleep(5)

    s.providers.roads.find_nearest_roads = blocked
    result = await s.optimize(journey())
    assert result.status == "original_retained"
    assert s.metrics.counts["provider_timeouts"] == 1

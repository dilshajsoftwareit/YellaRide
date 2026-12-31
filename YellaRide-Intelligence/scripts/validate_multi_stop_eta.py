
import asyncio
import math

from datetime import datetime, timedelta, timezone

from app.schemas.eta import ETAProvider

from app.schemas.multi_stop import MultiStopETARequest

from app.services.eta_engine import (
    ETAEngine,
    RouteETAResult,
)

from app.services.multi_stop_eta import MultiStopETAEngine

# ==========================================================
# Mock Routing Provider
# ==========================================================

async def mock_route_resolver(request):

    return RouteETAResult(
        distance_meters=5000.0,
        duration_seconds=600.0,
        provider=ETAProvider.OSRM,
        cached=False,
    )

# ==========================================================
# Test Configuration
# ==========================================================

DEPARTURE_TIME = datetime(
    2026, 12, 24, 9, 0,
    tzinfo=timezone.utc,
)

WAYPOINTS = [
    {
        "latitude": 17.6868,
        "longitude": 83.2185,
    },
    {
        "latitude": 17.7200,
        "longitude": 83.3000,
    },
    {
        "latitude": 17.7500,
        "longitude": 83.3300,
    },
    {
        "latitude": 17.7800,
        "longitude": 83.3500,
    },
]

def assert_close(actual, expected):

    assert math.isclose(
        actual,
        expected,
        rel_tol=1e-9,
        abs_tol=1e-6,
    ), f"Expected {expected}, received {actual}"

# ==========================================================
# Validate Journey
# ==========================================================

async def validate_journey(
    engine,
    test_name,
    waypoint_count,
    waiting_seconds,
):

    request = MultiStopETARequest(
        waypoints=WAYPOINTS[:waypoint_count],
        vehicle_type="car",
        traffic_level="normal",
        stop_duration_seconds=waiting_seconds,
        departure_time=DEPARTURE_TIME,
    )

    result = await engine.calculate(request)

    expected_legs = waypoint_count - 1
    expected_stops = waypoint_count - 2

    expected_waiting = (
        expected_stops * waiting_seconds
    )

    # Use actual corrected leg durations.
    expected_travel = sum(
        leg.duration_seconds
        for leg in result.legs
    )

    expected_distance = sum(
        leg.distance_meters
        for leg in result.legs
    )

    expected_total = (
        expected_travel + expected_waiting
    )

    # Validate journey totals.
    assert result.total_legs == expected_legs
    assert result.total_stops == expected_stops
    assert len(result.legs) == expected_legs

    assert_close(
        result.total_distance_meters,
        expected_distance,
    )

    assert_close(
        result.total_travel_duration_seconds,
        expected_travel,
    )

    assert_close(
        result.total_stop_duration_seconds,
        expected_waiting,
    )

    assert_close(
        result.total_duration_seconds,
        expected_total,
    )

    # Validate individual legs.
    cumulative_distance = 0.0
    cumulative_duration = 0.0

    current_departure = DEPARTURE_TIME

    for index, leg in enumerate(result.legs):

        assert leg.leg_index == index

        assert leg.departure_time == current_departure

        cumulative_distance += leg.distance_meters

        cumulative_duration += leg.duration_seconds

        expected_arrival = (
            DEPARTURE_TIME
            + timedelta(seconds=cumulative_duration)
        )

        assert (
            leg.estimated_arrival_time
            == expected_arrival
        )

        assert_close(
            leg.cumulative_distance_meters,
            cumulative_distance,
        )

        assert_close(
            leg.cumulative_duration_seconds,
            cumulative_duration,
        )

        is_final_leg = (
            index == expected_legs - 1
        )

        expected_stop = (
            0.0
            if is_final_leg
            else waiting_seconds
        )

        assert_close(
            leg.stop_duration_seconds,
            expected_stop,
        )

        cumulative_duration += expected_stop

        current_departure = (
            DEPARTURE_TIME
            + timedelta(seconds=cumulative_duration)
        )

    # Validate final arrival time.
    expected_final_arrival = (
        DEPARTURE_TIME
        + timedelta(seconds=expected_total)
    )

    assert (
        result.estimated_arrival_time
        == expected_final_arrival
    )

    assert (
        result.estimated_arrival_time
        == result.legs[-1].estimated_arrival_time
    )

    print(f"\n[PASS] {test_name}")
    print(f"Legs: {result.total_legs}")
    print(f"Stops: {result.total_stops}")

    print(
        f"Distance: "
        f"{result.total_distance_km:.2f} km"
    )

    print(
        f"Travel: "
        f"{expected_travel / 60:.2f} minutes"
    )

    print(
        f"Waiting: "
        f"{expected_waiting / 60:.2f} minutes"
    )

    print(
        f"Total ETA: "
        f"{result.total_duration_minutes:.2f} minutes"
    )

    print(
        f"Arrival: "
        f"{result.estimated_arrival_time.isoformat()}"
    )

# ==========================================================
# Main Validation
# ==========================================================

async def main():

    eta_engine = ETAEngine(
        route_resolver=mock_route_resolver
    )

    engine = MultiStopETAEngine(
        eta_engine=eta_engine
    )

    print("=" * 55)
    print("YELLARIDE MULTI-STOP ETA VALIDATION")
    print("=" * 55)

    await validate_journey(
        engine,
        "Direct journey - no intermediate stops",
        waypoint_count=2,
        waiting_seconds=180,
    )

    await validate_journey(
        engine,
        "Single intermediate stop",
        waypoint_count=3,
        waiting_seconds=180,
    )

    await validate_journey(
        engine,
        "Multiple intermediate stops",
        waypoint_count=4,
        waiting_seconds=180,
    )

    await validate_journey(
        engine,
        "Zero waiting time",
        waypoint_count=4,
        waiting_seconds=0,
    )

    await validate_journey(
        engine,
        "Extended waiting time",
        waypoint_count=4,
        waiting_seconds=600,
    )

    print("\n" + "=" * 55)
    print("ALL 5 VALIDATION SCENARIOS PASSED")
    print("=" * 55)

if __name__ == "__main__":

    asyncio.run(main())
    

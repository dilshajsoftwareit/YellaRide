
import asyncio

from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from pydantic import ValidationError

from app.schemas.eta import ETAProvider

from app.schemas.multi_stop import MultiStopETARequest

from app.services.eta_engine import ETAEngineError

from app.services.multi_stop_eta import (
    MultiStopETAEngine,
    MultiStopETAError,
)


# ==========================================================
# Test Configuration
# ==========================================================

DEPARTURE_TIME = datetime(
    2026, 12, 24, 9, 0,
    tzinfo=timezone.utc,
)

DISTANCE_METERS = 5000.0

DURATION_SECONDS = 600.0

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


# ==========================================================
# Test Helpers
# ==========================================================

def make_eta_result(
    distance=DISTANCE_METERS,
    duration=DURATION_SECONDS,
    cached=False,
    is_estimated=False,
):

    return SimpleNamespace(
        distance_meters=distance,
        duration_seconds=duration,
        provider=ETAProvider.OSRM,
        cached=cached,
        is_estimated=is_estimated,
    )


def make_request(
    waypoint_count=4,
    waiting_seconds=180,
    **overrides,
):

    data = {
        "waypoints": WAYPOINTS[:waypoint_count],
        "vehicle_type": "car",
        "traffic_level": "normal",
        "stop_duration_seconds": waiting_seconds,
        "departure_time": DEPARTURE_TIME,
    }

    data.update(overrides)

    return MultiStopETARequest(**data)


# ==========================================================
# Pytest Fixture
# ==========================================================

@pytest.fixture
def mock_eta_engine():

    return SimpleNamespace(
        calculate=AsyncMock(
            return_value=make_eta_result()
        )
    )


@pytest.fixture
def engine(mock_eta_engine):

    return MultiStopETAEngine(
        eta_engine=mock_eta_engine
    )


# ==========================================================
# TC01 - Direct Journey
# ==========================================================

def test_direct_journey(engine):

    request = make_request(
        waypoint_count=2,
        waiting_seconds=180,
    )

    result = asyncio.run(
        engine.calculate(request)
    )

    assert result.total_legs == 1
    assert result.total_stops == 0

    assert result.total_distance_meters == pytest.approx(
        5000
    )

    assert result.total_stop_duration_seconds == 0

    assert result.total_duration_seconds == pytest.approx(
        600
    )


# ==========================================================
# TC02 - Single Intermediate Stop
# ==========================================================

def test_single_intermediate_stop(engine):

    request = make_request(
        waypoint_count=3,
        waiting_seconds=180,
    )

    result = asyncio.run(
        engine.calculate(request)
    )

    assert result.total_legs == 2
    assert result.total_stops == 1

    assert result.total_stop_duration_seconds == 180

    assert result.total_duration_seconds == pytest.approx(
        1380
    )


# ==========================================================
# TC03 - Multiple Intermediate Stops
# ==========================================================

def test_multiple_intermediate_stops(engine):

    result = asyncio.run(
        engine.calculate(make_request())
    )

    assert result.total_legs == 3
    assert result.total_stops == 2

    assert result.total_distance_meters == pytest.approx(
        15000
    )

    assert result.total_travel_duration_seconds == (
        pytest.approx(1800)
    )

    assert result.total_stop_duration_seconds == 360

    assert result.total_duration_seconds == pytest.approx(
        2160
    )

    assert result.total_duration_minutes == pytest.approx(
        36
    )


# ==========================================================
# TC04 - Zero Waiting Time
# ==========================================================

def test_zero_waiting_time(engine):

    request = make_request(
        waiting_seconds=0
    )

    result = asyncio.run(
        engine.calculate(request)
    )

    assert result.total_stop_duration_seconds == 0

    assert result.total_duration_seconds == (
        result.total_travel_duration_seconds
    )


# ==========================================================
# TC05 - Extended Waiting Time
# ==========================================================

def test_extended_waiting_time(engine):

    request = make_request(
        waiting_seconds=600
    )

    result = asyncio.run(
        engine.calculate(request)
    )

    assert result.total_stop_duration_seconds == 1200

    assert result.total_duration_seconds == pytest.approx(
        3000
    )

    assert result.total_duration_minutes == pytest.approx(
        50
    )


# ==========================================================
# TC06 - Cumulative Distance
# ==========================================================

def test_cumulative_distance(engine):

    result = asyncio.run(
        engine.calculate(make_request())
    )

    expected_distances = [
        5000,
        10000,
        15000,
    ]

    for leg, expected in zip(
        result.legs,
        expected_distances,
    ):

        assert leg.cumulative_distance_meters == (
            pytest.approx(expected)
        )


# ==========================================================
# TC07 - Cumulative Arrival Time
# ==========================================================

def test_cumulative_arrival_time(engine):

    result = asyncio.run(
        engine.calculate(make_request())
    )

    expected_durations = [
        600,
        1380,
        2160,
    ]

    for leg, expected in zip(
        result.legs,
        expected_durations,
    ):

        assert leg.cumulative_duration_seconds == (
            pytest.approx(expected)
        )

        assert leg.estimated_arrival_time == (
            DEPARTURE_TIME
            + timedelta(seconds=expected)
        )

    assert result.estimated_arrival_time == (
        DEPARTURE_TIME
        + timedelta(minutes=36)
    )


# ==========================================================
# TC08 - Next Leg Departure
# ==========================================================

def test_next_leg_departure(
    engine,
    mock_eta_engine,
):

    result = asyncio.run(
        engine.calculate(make_request())
    )

    assert result.legs[0].departure_time == (
        DEPARTURE_TIME
    )

    for index in range(1, len(result.legs)):

        previous_leg = result.legs[index - 1]

        expected_departure = (
            previous_leg.estimated_arrival_time
            + timedelta(
                seconds=previous_leg.stop_duration_seconds
            )
        )

        assert result.legs[index].departure_time == (
            expected_departure
        )

    assert mock_eta_engine.calculate.await_count == 3

    # Verify that the calculated departure time
    # is passed to the underlying ETA engine.

    calls = mock_eta_engine.calculate.await_args_list

    for index, call in enumerate(calls):

        eta_request = call.args[0]

        assert eta_request.departure_time == (
            result.legs[index].departure_time
        )


# ==========================================================
# TC09 - No Waiting At Final Destination
# ==========================================================

def test_no_waiting_at_final_destination(engine):

    result = asyncio.run(
        engine.calculate(make_request())
    )

    assert result.legs[0].stop_duration_seconds == 180
    assert result.legs[1].stop_duration_seconds == 180
    assert result.legs[2].stop_duration_seconds == 0

    assert result.estimated_arrival_time == (
        result.legs[-1].estimated_arrival_time
    )


# ==========================================================
# TC10 - Empty Waypoints
# ==========================================================

def test_empty_waypoints():

    with pytest.raises(ValidationError):

        make_request(
            waypoints=[]
        )


# ==========================================================
# TC11 - Single Waypoint
# ==========================================================

def test_single_waypoint():

    with pytest.raises(ValidationError):

        make_request(
            waypoint_count=1
        )


# ==========================================================
# TC12 - Invalid Coordinates
# ==========================================================

@pytest.mark.parametrize(
    "latitude,longitude",
    [
        (95, 83.2185),
        (-95, 83.2185),
        (17.6868, 190),
        (17.6868, -190),
    ],
)
def test_invalid_coordinates(
    latitude,
    longitude,
):

    with pytest.raises(ValidationError):

        make_request(
            waypoints=[
                {
                    "latitude": latitude,
                    "longitude": longitude,
                },
                WAYPOINTS[1],
            ]
        )


# ==========================================================
# TC13 - Negative Waiting Time
# ==========================================================

def test_negative_waiting_time():

    with pytest.raises(ValidationError):

        make_request(
            waiting_seconds=-60
        )


# ==========================================================
# TC14 - Timezone Validation
# ==========================================================

def test_timezone_naive_departure():

    with pytest.raises(ValidationError):

        make_request(
            departure_time=datetime(
                2026, 12, 24, 9, 0
            )
        )


# ==========================================================
# TC15 - Provider Tracking
# ==========================================================

def test_provider_tracking(engine):

    result = asyncio.run(
        engine.calculate(make_request())
    )

    for leg in result.legs:

        assert leg.provider == ETAProvider.OSRM


# ==========================================================
# TC16 - Cache Tracking
# ==========================================================

@pytest.mark.parametrize(
    "cache_states,expected",
    [
        ([True, True, True], True),
        ([True, False, True], False),
        ([False, False, False], False),
    ],
)
def test_cache_tracking(
    engine,
    mock_eta_engine,
    cache_states,
    expected,
):

    mock_eta_engine.calculate.side_effect = [
        make_eta_result(cached=state)
        for state in cache_states
    ]

    result = asyncio.run(
        engine.calculate(make_request())
    )

    assert result.cached is expected

    assert [
        leg.cached for leg in result.legs
    ] == cache_states


# ==========================================================
# TC17 - Fallback Estimation Tracking
# ==========================================================

@pytest.mark.parametrize(
    "estimated_states,expected",
    [
        ([False, False, False], False),
        ([False, True, False], True),
        ([True, True, True], True),
    ],
)
def test_fallback_tracking(
    engine,
    mock_eta_engine,
    estimated_states,
    expected,
):

    mock_eta_engine.calculate.side_effect = [
        make_eta_result(is_estimated=state)
        for state in estimated_states
    ]

    result = asyncio.run(
        engine.calculate(make_request())
    )

    assert result.is_estimated is expected

    assert [
        leg.is_estimated for leg in result.legs
    ] == estimated_states


# ==========================================================
# TC18 - Engine Failure Handling
# ==========================================================

def test_engine_failure(
    engine,
    mock_eta_engine,
):

    mock_eta_engine.calculate.side_effect = [
        make_eta_result(),
        ETAEngineError("Routing provider unavailable"),
    ]

    with pytest.raises(
        MultiStopETAError,
        match="leg 1",
    ):

        asyncio.run(
            engine.calculate(make_request())
        )

    # Confirm the engine stops after the failed leg.

    assert mock_eta_engine.calculate.await_count == 2

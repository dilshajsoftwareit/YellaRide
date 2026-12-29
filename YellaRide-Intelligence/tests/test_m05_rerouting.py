import pytest

from app.route_optimization.models import (
    Coordinate,
    RouteCandidate,
)
from app.route_optimization.rerouting import (
    ReroutingEngine,
)
from app.route_optimization.rerouting_models import (
    ReroutingRequest,
    ReroutingReason,
)
from app.route_optimization.rerouting_config import (
    ReroutingConfig,
)
from app.route_optimization.route_geometry import (
    distance_to_route,
    distance_to_segment,
)


@pytest.fixture
def route():

    return RouteCandidate(
        route_id="route_1",
        distance_meters=5000,
        duration_seconds=1200,
        provider="mock",
        geometry=[
            Coordinate(17.6800, 83.2100),
            Coordinate(17.6900, 83.2100),
            Coordinate(17.7000, 83.2100),
        ],
    )


@pytest.fixture
def engine():

    return ReroutingEngine()


def test_driver_on_route(engine, route):

    request = ReroutingRequest(
        current_location=Coordinate(
            17.6850, 83.2100
        ),
        active_route=route,
    )

    result = engine.evaluate(request)

    assert result.should_reroute is False
    assert result.reason == ReroutingReason.NONE


def test_driver_off_route(engine, route):

    request = ReroutingRequest(
        current_location=Coordinate(
            17.6850, 83.2200
        ),
        active_route=route,
    )

    result = engine.evaluate(request)

    assert result.should_reroute is True
    assert result.reason == (
        ReroutingReason.ROUTE_DEVIATION
    )


def test_eta_increase(engine, route):

    request = ReroutingRequest(
        current_location=Coordinate(
            17.6850, 83.2100
        ),
        active_route=route,
        previous_eta_seconds=1200,
        current_eta_seconds=1500,
    )

    result = engine.evaluate(request)

    assert result.should_reroute is True
    assert result.reason == (
        ReroutingReason.ETA_INCREASE
    )

    assert result.eta_increase_percent == 25


def test_small_eta_increase(engine, route):

    request = ReroutingRequest(
        current_location=Coordinate(
            17.6850, 83.2100
        ),
        active_route=route,
        previous_eta_seconds=1200,
        current_eta_seconds=1250,
    )

    assert not engine.evaluate(
        request
    ).should_reroute


def test_eta_decrease(engine, route):

    request = ReroutingRequest(
        current_location=Coordinate(
            17.6850, 83.2100
        ),
        active_route=route,
        previous_eta_seconds=1200,
        current_eta_seconds=900,
    )

    assert not engine.evaluate(
        request
    ).should_reroute


def test_cooldown(engine, route):

    request = ReroutingRequest(
        current_location=Coordinate(
            17.6850, 83.2200
        ),
        active_route=route,
        seconds_since_last_reroute=10,
    )

    result = engine.evaluate(request)

    assert result.should_reroute is False
    assert result.reason == (
        ReroutingReason.COOLDOWN_ACTIVE
    )


def test_cooldown_expired(engine, route):

    request = ReroutingRequest(
        current_location=Coordinate(
            17.6850, 83.2200
        ),
        active_route=route,
        seconds_since_last_reroute=60,
    )

    assert engine.evaluate(
        request
    ).should_reroute


def test_poor_gps_accuracy(engine, route):

    request = ReroutingRequest(
        current_location=Coordinate(
            17.6850, 83.2200
        ),
        active_route=route,
        gps_accuracy_meters=100,
    )

    result = engine.evaluate(request)

    assert result.should_reroute is False
    assert result.reason == (
        ReroutingReason.POOR_GPS_ACCURACY
    )


def test_invalid_geometry(engine, route):

    route.geometry = []

    request = ReroutingRequest(
        current_location=Coordinate(
            17.6850, 83.2100
        ),
        active_route=route,
    )

    result = engine.evaluate(request)

    assert result.reason == (
        ReroutingReason.INVALID_GEOMETRY
    )


def test_distance_to_route(route):

    distance = distance_to_route(
        Coordinate(17.6850, 83.2100),
        route.geometry,
    )

    assert distance == pytest.approx(
        0.0, abs=0.01
    )


def test_distance_from_route(route):

    distance = distance_to_route(
        Coordinate(17.6850, 83.2200),
        route.geometry,
    )

    assert distance > 100


def test_empty_geometry():

    with pytest.raises(ValueError):

        distance_to_route(
            Coordinate(17.6850, 83.2100),
            [],
        )


def test_duplicate_segment_coordinates():

    point = Coordinate(17.6850, 83.2100)

    distance = distance_to_segment(
        point, point, point
    )

    assert distance == 0


def test_custom_threshold(route):

    config = ReroutingConfig(
        deviation_threshold_meters=2000
    )

    engine = ReroutingEngine(config)

    request = ReroutingRequest(
        current_location=Coordinate(
            17.6850, 83.2200
        ),
        active_route=route,
    )

    assert not engine.evaluate(
        request
    ).should_reroute


def test_invalid_config():

    with pytest.raises(ValueError):

        ReroutingConfig(
            deviation_threshold_meters=-100
        )


def test_invalid_request(route):

    with pytest.raises(ValueError):

        ReroutingRequest(
            current_location=Coordinate(
                17.6850, 83.2100
            ),
            active_route=route,
            current_eta_seconds=-100,
        )


def test_absolute_eta_threshold(engine, route):

    request = ReroutingRequest(
        current_location=Coordinate(
            17.6850, 83.2100
        ),
        active_route=route,
        previous_eta_seconds=100,
        current_eta_seconds=130,
    )

    assert not engine.evaluate(
        request
    ).should_reroute
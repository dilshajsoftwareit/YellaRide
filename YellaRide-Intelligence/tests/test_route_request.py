import pytest

from pydantic import ValidationError

from app.schemas.route_request import (
    Coordinate,
    RouteRequest,
    RoutingProfile,
    GeometryFormat
)


@pytest.fixture
def valid_request():
    return {
        "origin": {
            "latitude": 17.6868,
            "longitude": 83.2185
        },
        "destination": {
            "latitude": 17.7215,
            "longitude": 83.3123
        }
    }


def test_valid_route_request(valid_request):
    request = RouteRequest(**valid_request)

    assert request.origin.latitude == 17.6868
    assert request.destination.longitude == 83.3123


def test_default_route_options(valid_request):
    request = RouteRequest(**valid_request)

    assert request.profile == RoutingProfile.DRIVING
    assert request.alternatives is False
    assert request.waypoints == []
    assert request.geometry_format == GeometryFormat.GEOJSON
    assert request.include_steps is True


@pytest.mark.parametrize(
    "latitude,longitude",
    [
        (91, 83.2185),
        (-91, 83.2185),
        (17.6868, 181),
        (17.6868, -181),
        (float("nan"), 83.2185),
        (17.6868, float("inf"))
    ]
)
def test_invalid_coordinates(latitude, longitude):
    with pytest.raises(ValidationError):
        Coordinate(
            latitude=latitude,
            longitude=longitude
        )


def test_same_origin_and_destination(valid_request):
    valid_request["destination"] = valid_request["origin"]

    with pytest.raises(ValidationError):
        RouteRequest(**valid_request)


def test_valid_waypoints(valid_request):
    valid_request["waypoints"] = [
        {
            "latitude": 17.7000,
            "longitude": 83.2500
        },
        {
            "latitude": 17.7100,
            "longitude": 83.2800
        }
    ]

    request = RouteRequest(**valid_request)

    assert len(request.waypoints) == 2


def test_waypoint_limit(valid_request):
    valid_request["waypoints"] = [
        {
            "latitude": 17.6900 + i * 0.001,
            "longitude": 83.2500
        }
        for i in range(11)
    ]

    with pytest.raises(ValidationError):
        RouteRequest(**valid_request)


def test_invalid_routing_profile(valid_request):
    valid_request["profile"] = "flying"

    with pytest.raises(ValidationError):
        RouteRequest(**valid_request)


def test_invalid_geometry_format(valid_request):
    valid_request["geometry_format"] = "unknown"

    with pytest.raises(ValidationError):
        RouteRequest(**valid_request)


def test_alternative_routes(valid_request):
    valid_request["alternatives"] = True

    request = RouteRequest(**valid_request)

    assert request.alternatives is True


def test_duplicate_waypoint(valid_request):
    valid_request["waypoints"] = [
        valid_request["origin"]
    ]

    with pytest.raises(ValidationError):
        RouteRequest(**valid_request)


def test_missing_destination(valid_request):
    del valid_request["destination"]

    with pytest.raises(ValidationError):
        RouteRequest(**valid_request)


def test_unknown_field(valid_request):
    valid_request["unknown_option"] = True

    with pytest.raises(ValidationError):
        RouteRequest(**valid_request)


def test_round_trip_with_waypoint(valid_request):
    valid_request["destination"] = valid_request["origin"]

    valid_request["waypoints"] = [
        {
            "latitude": 17.7000,
            "longitude": 83.2500
        }
    ]

    request = RouteRequest(**valid_request)

    assert request.origin == request.destination
    assert len(request.waypoints) == 1
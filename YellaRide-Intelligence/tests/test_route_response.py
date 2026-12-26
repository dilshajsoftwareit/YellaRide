from copy import deepcopy

import pytest

from pydantic import ValidationError

from app.schemas.route_response import (
    RouteResponse,
    RouteSummary,
    RouteGeometry,
    RouteStep,
    RouteMetadata
)


@pytest.fixture
def valid_response():

    return {
        "route": {
            "summary": {
                "distance_meters": 12500,
                "duration_seconds": 1080
            },
            "geometry": {
                "format": "geojson",
                "data": {
                    "type": "LineString",
                    "coordinates": [
                        [83.2185, 17.6868],
                        [83.3123, 17.7215]
                    ]
                }
            },
            "legs": [
                {
                    "leg_index": 0,
                    "origin": {
                        "latitude": 17.6868,
                        "longitude": 83.2185
                    },
                    "destination": {
                        "latitude": 17.7215,
                        "longitude": 83.3123
                    },
                    "distance_meters": 12500,
                    "duration_seconds": 1080
                }
            ]
        },
        "metadata": {
            "provider": "osrm",
            "profile": "driving",
            "processing_time_ms": 145.5
        }
    }


def test_valid_route_response(valid_response):

    response = RouteResponse(**valid_response)

    assert response.status == "success"
    assert response.metadata.provider == "osrm"
    assert len(response.route.legs) == 1


def test_distance_conversion():

    summary = RouteSummary(
        distance_meters=12500,
        duration_seconds=1080
    )

    assert summary.distance_km == 12.5


def test_duration_conversion():

    summary = RouteSummary(
        distance_meters=12500,
        duration_seconds=1080
    )

    assert summary.duration_minutes == 18.0


@pytest.mark.parametrize(
    "distance,duration",
    [
        (-100, 100),
        (100, -100),
        (float("nan"), 100),
        (100, float("inf"))
    ]
)
def test_invalid_route_summary(distance, duration):

    with pytest.raises(ValidationError):

        RouteSummary(
            distance_meters=distance,
            duration_seconds=duration
        )


def test_valid_geojson_geometry():

    geometry = RouteGeometry(
        format="geojson",
        data={
            "type": "LineString",
            "coordinates": [
                [83.2185, 17.6868],
                [83.3123, 17.7215]
            ]
        }
    )

    assert len(geometry.data.coordinates) == 2


def test_invalid_geojson_coordinates():

    with pytest.raises(ValidationError):

        RouteGeometry(
            format="geojson",
            data={
                "type": "LineString",
                "coordinates": [
                    [200, 17.6868],
                    [83.3123, 17.7215]
                ]
            }
        )


def test_insufficient_geometry_points():

    with pytest.raises(ValidationError):

        RouteGeometry(
            format="geojson",
            data={
                "type": "LineString",
                "coordinates": [
                    [83.2185, 17.6868]
                ]
            }
        )


def test_polyline_geometry():

    geometry = RouteGeometry(
        format="polyline",
        data="_p~iF~ps|U_ulLnnqC_mqNvxq`@"
    )

    assert isinstance(geometry.data, str)


def test_empty_polyline():

    with pytest.raises(ValidationError):

        RouteGeometry(
            format="polyline",
            data=""
        )


def test_geometry_format_mismatch():

    with pytest.raises(ValidationError):

        RouteGeometry(
            format="geojson",
            data="encoded_polyline"
        )


def test_route_without_legs(valid_response):

    valid_response["route"]["legs"] = []

    with pytest.raises(ValidationError):

        RouteResponse(**valid_response)


def test_invalid_leg_index(valid_response):

    valid_response["route"]["legs"][0]["leg_index"] = 2

    with pytest.raises(ValidationError):

        RouteResponse(**valid_response)


def test_navigation_step():

    step = RouteStep(
        instruction="Turn left",
        distance_meters=200,
        duration_seconds=20,
        maneuver_type="turn"
    )

    assert step.instruction == "Turn left"
    assert step.distance_meters == 200


def test_alternative_routes(valid_response):

    alternative = deepcopy(valid_response["route"])

    valid_response["alternatives"] = [
        alternative
    ]

    response = RouteResponse(**valid_response)

    assert len(response.alternatives) == 1

    assert (
        response.route.route_id
        != response.alternatives[0].route_id
    )


def test_duplicate_route_ids(valid_response):

    response = RouteResponse(**valid_response)

    payload = response.model_dump()

    payload["alternatives"] = [
        deepcopy(payload["route"])
    ]

    with pytest.raises(ValidationError):

        RouteResponse(**payload)


def test_metadata_defaults():

    metadata = RouteMetadata(
        provider="osrm",
        profile="driving",
        processing_time_ms=100
    )

    assert metadata.cached is False
    assert metadata.generated_at.tzinfo is not None


def test_negative_processing_time():

    with pytest.raises(ValidationError):

        RouteMetadata(
            provider="osrm",
            profile="driving",
            processing_time_ms=-10
        )


def test_response_serialization(valid_response):

    response = RouteResponse(**valid_response)

    json_data = response.model_dump_json()

    restored = RouteResponse.model_validate_json(
        json_data
    )

    assert restored.request_id == response.request_id

    assert (
        restored.route.route_id
        == response.route.route_id
    )


def test_unknown_response_field(valid_response):

    valid_response["unknown_field"] = True

    with pytest.raises(ValidationError):

        RouteResponse(**valid_response)
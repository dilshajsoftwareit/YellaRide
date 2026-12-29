import pytest

from fastapi.testclient import TestClient

from app.route_optimization.models import (
    Coordinate,
    RouteCandidate,
    RouteOptimizationResponse,
)

from app.route_optimization.geojson import (
    route_to_geojson,
    optimization_to_geojson,
)

from scripts.verify_route_optimization_api import app


@pytest.fixture
def route():

    return RouteCandidate(
        route_id="route_1",
        provider="mock",
        distance_meters=8500,
        duration_seconds=1080,
        eta_seconds=1140,
        score=1.2,
        geometry=[
            Coordinate(17.6868, 83.2185),
            Coordinate(17.7750, 83.3500),
        ],
    )


def test_geojson_feature(route):

    result = route_to_geojson(route)

    assert result["type"] == "Feature"

    assert (
        result["geometry"]["type"]
        == "LineString"
    )


def test_coordinate_order(route):

    result = route_to_geojson(route)

    assert (
        result["geometry"]["coordinates"][0]
        == [83.2185, 17.6868]
    )


def test_selected_route(route):

    result = route_to_geojson(
        route,
        selected=True,
    )

    assert (
        result["properties"]["selected"]
        is True
    )


def test_alternative_route(route):

    result = route_to_geojson(route)

    assert (
        result["properties"]["selected"]
        is False
    )


def test_distance_property(route):

    result = route_to_geojson(route)

    assert (
        result["properties"]["distance_km"]
        == 8.5
    )


def test_eta_property(route):

    result = route_to_geojson(route)

    assert (
        result["properties"]["eta_seconds"]
        == 1140
    )


def test_effective_duration(route):

    result = route_to_geojson(route)

    assert (
        result["properties"][
            "effective_duration_seconds"
        ] == 1140
    )


def test_score_property(route):

    result = route_to_geojson(route)

    assert (
        result["properties"]["score"]
        == 1.2
    )


def test_invalid_geometry():

    route = RouteCandidate(
        route_id="invalid",
        provider="mock",
        distance_meters=1000,
        duration_seconds=100,
        geometry=[],
    )

    with pytest.raises(ValueError):

        route_to_geojson(route)


def test_feature_collection(route):

    result = RouteOptimizationResponse(
        selected_route=route
    )

    geojson = optimization_to_geojson(
        result
    )

    assert (
        geojson["type"]
        == "FeatureCollection"
    )

    assert len(geojson["features"]) == 1


def test_collection_metadata(route):

    result = RouteOptimizationResponse(
        selected_route=route
    )

    geojson = optimization_to_geojson(
        result
    )

    assert (
        geojson["metadata"]["total_routes"]
        == 1
    )


def test_geojson_api():

    with TestClient(app) as client:

        response = client.post(
            "/api/v1/routes/geojson",
            json={
                "origin": {
                    "latitude": 17.6868,
                    "longitude": 83.2185,
                },
                "destination": {
                    "latitude": 17.7750,
                    "longitude": 83.3500,
                },
                "alternatives": 3,
                "preference": "balanced",
            },
        )

    assert response.status_code == 200

    data = response.json()

    assert data["type"] == "FeatureCollection"

    assert len(data["features"]) == 3

    assert sum(
        feature["properties"]["selected"]
        for feature in data["features"]
    ) == 1


def test_visualization_dashboard():

    with TestClient(app) as client:

        response = client.get(
            "/api/v1/routes/visualization"
        )

    assert response.status_code == 200

    assert "YellaRide" in response.text

    assert "text/html" in (
        response.headers["content-type"]
    )
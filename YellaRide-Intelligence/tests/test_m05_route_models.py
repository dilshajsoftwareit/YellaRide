import pytest

from app.route_optimization import (
    Coordinate,
    RoutePreference,
    RouteCandidate,
    RouteOptimizationRequest,
    RouteOptimizationResponse,
    RouteOptimizationConfig,
)

def test_valid_coordinate():
    point = Coordinate(17.6868, 83.2185)
    assert point.latitude == 17.6868

def test_invalid_latitude():
    with pytest.raises(ValueError):
        Coordinate(100, 83.2185)

def test_invalid_longitude():
    with pytest.raises(ValueError):
        Coordinate(17.6868, 200)

def test_default_preference():
    request = RouteOptimizationRequest(
        origin=Coordinate(17.68, 83.21),
        destination=Coordinate(17.75, 83.30),
    )

    assert request.preference == RoutePreference.BALANCED
    assert request.alternatives == 3

def test_invalid_alternatives():
    with pytest.raises(ValueError):
        RouteOptimizationRequest(
            origin=Coordinate(17.68, 83.21),
            destination=Coordinate(17.75, 83.30),
            alternatives=10,
        )

def test_route_distance_conversion():
    route = RouteCandidate(
        route_id="route_1",
        distance_meters=10000,
        duration_seconds=1200,
        provider="osrm",
    )

    assert route.distance_km == 10
    assert route.duration_minutes == 20

def test_negative_distance():
    with pytest.raises(ValueError):
        RouteCandidate(
            route_id="route_1",
            distance_meters=-100,
            duration_seconds=1200,
            provider="osrm",
        )

def test_eta_integration():
    route = RouteCandidate(
        route_id="route_1",
        distance_meters=10000,
        duration_seconds=1200,
        provider="osrm",
        eta_seconds=1500,
    )

    assert route.effective_duration == 1500

def test_eta_fallback():
    route = RouteCandidate(
        route_id="route_1",
        distance_meters=10000,
        duration_seconds=1200,
        provider="osrm",
    )

    assert route.effective_duration == 1200

def test_default_config():
    config = RouteOptimizationConfig()

    assert config.duration_weight == 0.70
    assert config.distance_weight == 0.30

def test_invalid_weights():
    with pytest.raises(ValueError):
        RouteOptimizationConfig(
            duration_weight=0.8,
            distance_weight=0.5,
        )

def test_optimization_response():
    route = RouteCandidate(
        route_id="route_1",
        distance_meters=10000,
        duration_seconds=1200,
        provider="osrm",
    )

    response = RouteOptimizationResponse(
        selected_route=route
    )

    assert response.total_routes == 1
    assert response.selected_route.route_id == "route_1"
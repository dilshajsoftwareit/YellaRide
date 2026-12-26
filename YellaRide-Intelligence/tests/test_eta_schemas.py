
import pytest

from pydantic import ValidationError

from app.schemas.eta import (
    ETACoordinate,
    DistanceRequest,
    DistanceResponse,
    DistanceType,
    ETARequest,
    ETAResponse,
    ETAProvider,
    VehicleType,
    TrafficLevel,
    PickupETARequest,
    PickupETAResponse,
    DestinationETARequest,
    DestinationETAResponse,
    DistanceMatrixRequest,
    DistanceMatrixElement,
    DistanceMatrixResponse,
    MultiStopETARequest,
    MultiStopETALeg,
    MultiStopETAResponse,
)


# ==========================================================
# Test Fixtures
# ==========================================================

@pytest.fixture
def origin():
    return ETACoordinate(
        latitude=17.6868,
        longitude=83.2185,
    )


@pytest.fixture
def destination():
    return ETACoordinate(
        latitude=17.7200,
        longitude=83.3100,
    )


@pytest.fixture
def eta_result():
    return ETAResponse(
        distance_meters=6000,
        distance_km=6,
        base_duration_seconds=600,
        duration_seconds=750,
        duration_minutes=12.5,
        vehicle_type=VehicleType.CAR,
        traffic_level=TrafficLevel.MODERATE,
        traffic_factor=1.25,
        provider=ETAProvider.OSRM,
    )


# ==========================================================
# Coordinate Tests
# ==========================================================

def test_valid_coordinate():
    coordinate = ETACoordinate(
        latitude=17.6868,
        longitude=83.2185,
    )

    assert coordinate.latitude == 17.6868
    assert coordinate.longitude == 83.2185


@pytest.mark.parametrize("latitude", [-91, 91])
def test_invalid_latitude(latitude):
    with pytest.raises(ValidationError):
        ETACoordinate(
            latitude=latitude,
            longitude=83.2185,
        )


@pytest.mark.parametrize("longitude", [-181, 181])
def test_invalid_longitude(longitude):
    with pytest.raises(ValidationError):
        ETACoordinate(
            latitude=17.6868,
            longitude=longitude,
        )


def test_coordinate_boundary():
    coordinate = ETACoordinate(
        latitude=90,
        longitude=180,
    )

    assert coordinate.latitude == 90
    assert coordinate.longitude == 180


def test_non_finite_coordinate():
    with pytest.raises(ValidationError):
        ETACoordinate(
            latitude=float("nan"),
            longitude=83.2185,
        )


def test_unexpected_coordinate_field():
    with pytest.raises(ValidationError):
        ETACoordinate(
            latitude=17.6868,
            longitude=83.2185,
            altitude=100,
        )


# ==========================================================
# Distance Tests
# ==========================================================

def test_distance_request(origin, destination):
    request = DistanceRequest(
        origin=origin,
        destination=destination,
    )

    assert request.distance_type == DistanceType.ROAD
    assert request.vehicle_type == VehicleType.CAR


def test_aerial_distance_request(origin, destination):
    request = DistanceRequest(
        origin=origin,
        destination=destination,
        distance_type="aerial",
    )

    assert request.distance_type == DistanceType.AERIAL


def test_distance_response(origin, destination):
    response = DistanceResponse(
        origin=origin,
        destination=destination,
        distance_meters=5000,
        distance_km=5,
        distance_type="road",
        provider="osrm",
    )

    assert response.distance_km == 5
    assert response.cached is False


def test_negative_distance(origin, destination):
    with pytest.raises(ValidationError):
        DistanceResponse(
            origin=origin,
            destination=destination,
            distance_meters=-100,
            distance_km=-0.1,
            distance_type="road",
        )


# ==========================================================
# ETA Tests
# ==========================================================

def test_eta_request(origin, destination):
    request = ETARequest(
        origin=origin,
        destination=destination,
    )

    assert request.vehicle_type == VehicleType.CAR
    assert request.traffic_level == TrafficLevel.NORMAL


@pytest.mark.parametrize(
    "vehicle",
    ["bike", "auto", "car", "suv"],
)
def test_supported_vehicle_types(
    origin,
    destination,
    vehicle,
):
    request = ETARequest(
        origin=origin,
        destination=destination,
        vehicle_type=vehicle,
    )

    assert request.vehicle_type.value == vehicle


def test_invalid_vehicle_type(origin, destination):
    with pytest.raises(ValidationError):
        ETARequest(
            origin=origin,
            destination=destination,
            vehicle_type="airplane",
        )


def test_invalid_traffic_level(origin, destination):
    with pytest.raises(ValidationError):
        ETARequest(
            origin=origin,
            destination=destination,
            traffic_level="unknown",
        )


def test_eta_response(eta_result):
    assert eta_result.duration_seconds == 750
    assert eta_result.duration_minutes == 12.5
    assert eta_result.provider == ETAProvider.OSRM


def test_negative_duration(eta_result):
    data = eta_result.model_dump()
    data["duration_seconds"] = -50

    with pytest.raises(ValidationError):
        ETAResponse(**data)


def test_invalid_traffic_factor(eta_result):
    data = eta_result.model_dump()
    data["traffic_factor"] = 0

    with pytest.raises(ValidationError):
        ETAResponse(**data)


def test_eta_serialization(eta_result):
    data = eta_result.model_dump(mode="json")

    assert data["vehicle_type"] == "car"
    assert data["traffic_level"] == "moderate"
    assert data["provider"] == "osrm"


# ==========================================================
# Pickup ETA Tests
# ==========================================================

def test_pickup_eta_request(origin, destination):
    request = PickupETARequest(
        driver_id="DRV001",
        driver_location=origin,
        pickup_location=destination,
    )

    assert request.driver_id == "DRV001"


def test_empty_driver_id(origin, destination):
    with pytest.raises(ValidationError):
        PickupETARequest(
            driver_id="",
            driver_location=origin,
            pickup_location=destination,
        )


def test_pickup_eta_response(
    origin,
    destination,
    eta_result,
):
    response = PickupETAResponse(
        driver_id="DRV001",
        driver_location=origin,
        pickup_location=destination,
        eta=eta_result,
    )

    assert response.eta.duration_minutes == 12.5


# ==========================================================
# Destination ETA Tests
# ==========================================================

def test_destination_eta_request(origin, destination):
    request = DestinationETARequest(
        pickup_location=origin,
        destination_location=destination,
    )

    assert request.vehicle_type == VehicleType.CAR


def test_destination_eta_response(
    origin,
    destination,
    eta_result,
):
    response = DestinationETAResponse(
        pickup_location=origin,
        destination_location=destination,
        eta=eta_result,
    )

    assert response.eta.distance_km == 6


# ==========================================================
# Distance Matrix Tests
# ==========================================================

def test_distance_matrix_request(origin, destination):
    request = DistanceMatrixRequest(
        origins=[origin, destination],
        destinations=[destination],
    )

    assert len(request.origins) == 2
    assert len(request.destinations) == 1


def test_empty_matrix_origins(destination):
    with pytest.raises(ValidationError):
        DistanceMatrixRequest(
            origins=[],
            destinations=[destination],
        )


def test_empty_matrix_destinations(origin):
    with pytest.raises(ValidationError):
        DistanceMatrixRequest(
            origins=[origin],
            destinations=[],
        )


def test_matrix_pair_limit(origin, destination):
    with pytest.raises(ValidationError):
        DistanceMatrixRequest(
            origins=[origin] * 11,
            destinations=[destination] * 10,
        )


def test_matrix_maximum_allowed_pairs(
    origin,
    destination,
):
    request = DistanceMatrixRequest(
        origins=[origin] * 10,
        destinations=[destination] * 10,
    )

    assert len(request.origins) == 10
    assert len(request.destinations) == 10


def test_distance_matrix_response():
    element = DistanceMatrixElement(
        origin_index=0,
        destination_index=0,
        distance_meters=5000,
        duration_seconds=600,
        provider="osrm",
    )

    response = DistanceMatrixResponse(
        origin_count=1,
        destination_count=1,
        elements=[element],
    )

    assert len(response.elements) == 1
    assert response.elements[0].reachable is True


def test_unreachable_matrix_element():
    element = DistanceMatrixElement(
        origin_index=0,
        destination_index=0,
        reachable=False,
        error="Route unavailable",
    )

    assert element.reachable is False
    assert element.distance_meters is None


# ==========================================================
# Multi-Stop ETA Tests
# ==========================================================

def test_multi_stop_request(origin, destination):
    request = MultiStopETARequest(
        waypoints=[origin, destination, origin],
        stop_duration_seconds=120,
    )

    assert len(request.waypoints) == 3
    assert request.stop_duration_seconds == 120


def test_insufficient_waypoints(origin):
    with pytest.raises(ValidationError):
        MultiStopETARequest(
            waypoints=[origin],
        )


def test_excessive_waypoints(origin):
    with pytest.raises(ValidationError):
        MultiStopETARequest(
            waypoints=[origin] * 26,
        )


def test_negative_stop_duration(origin, destination):
    with pytest.raises(ValidationError):
        MultiStopETARequest(
            waypoints=[origin, destination],
            stop_duration_seconds=-10,
        )


def test_multi_stop_response(origin, destination):
    leg = MultiStopETALeg(
        leg_index=0,
        origin=origin,
        destination=destination,
        distance_meters=6000,
        duration_seconds=600,
        provider="osrm",
    )

    response = MultiStopETAResponse(
        total_distance_meters=6000,
        total_distance_km=6,
        total_duration_seconds=600,
        total_duration_minutes=10,
        legs=[leg],
    )

    assert len(response.legs) == 1
    assert response.total_distance_km == 6


def test_fallback_provider(eta_result):
    data = eta_result.model_dump()
    data["provider"] = "fallback"
    data["is_estimated"] = True

    response = ETAResponse(**data)

    assert response.provider == ETAProvider.FALLBACK
    assert response.is_estimated is True

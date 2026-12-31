
import pytest

from datetime import datetime, timezone

from app.schemas.eta import (
    ETACoordinate,
    ETARequest,
    ETAProvider,
    VehicleType,
)

from app.services.vehicle_eta import (
    VehicleSpeedProfile,
    VehicleETAService,
    DEFAULT_VEHICLE_PROFILES,
)

from app.services.eta_engine import (
    ETAEngine,
    RouteETAResult,
    calculate_duration_seconds,
)


# ==========================================================
# Fixtures
# ==========================================================

@pytest.fixture
def service():
    return VehicleETAService()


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
def departure():
    return datetime(
        2026, 12, 15, 10, 0,
        tzinfo=timezone.utc,
    )


# ==========================================================
# Default Vehicle Profile Tests
# ==========================================================

@pytest.mark.parametrize(
    "vehicle, expected_speed",
    [
        (VehicleType.BIKE, 35.0),
        (VehicleType.AUTO, 25.0),
        (VehicleType.CAR, 30.0),
        (VehicleType.SUV, 30.0),
    ],
)
def test_default_vehicle_speed(
    service,
    vehicle,
    expected_speed,
):

    assert service.get_average_speed(
        vehicle
    ) == expected_speed


def test_get_vehicle_profile(service):

    profile = service.get_profile(
        VehicleType.BIKE
    )

    assert profile.vehicle_type == VehicleType.BIKE
    assert profile.average_speed_kmh == 35.0


def test_string_vehicle_type(service):

    assert service.get_average_speed(
        "auto"
    ) == 25.0


def test_all_vehicle_profiles(service):

    profiles = service.list_profiles()

    assert len(profiles) == 4
    assert set(profiles) == set(VehicleType)


def test_invalid_vehicle_type(service):

    with pytest.raises(ValueError):

        service.get_average_speed(
            "airplane"
        )


# ==========================================================
# Configuration Validation Tests
# ==========================================================

@pytest.mark.parametrize(
    "speed",
    [0, -10, float("nan"), float("inf")],
)
def test_invalid_vehicle_speed(speed):

    with pytest.raises(ValueError):

        VehicleSpeedProfile(
            vehicle_type=VehicleType.CAR,
            average_speed_kmh=speed,
            description="Invalid profile",
        )


def test_custom_vehicle_speed():

    service = VehicleETAService(
        speed_overrides={
            VehicleType.BIKE: 40.0,
        }
    )

    assert service.get_average_speed(
        VehicleType.BIKE
    ) == 40.0


def test_other_profiles_unchanged():

    service = VehicleETAService(
        speed_overrides={
            VehicleType.BIKE: 40.0,
        }
    )

    assert service.get_average_speed(
        VehicleType.CAR
    ) == 30.0


def test_default_configuration_unchanged():

    VehicleETAService(
        speed_overrides={
            VehicleType.BIKE: 40.0,
        }
    )

    assert DEFAULT_VEHICLE_PROFILES[
        VehicleType.BIKE
    ].average_speed_kmh == 35.0


def test_invalid_speed_override():

    with pytest.raises(ValueError):

        VehicleETAService(
            speed_overrides={
                VehicleType.CAR: -20,
            }
        )


def test_profile_mapping_is_read_only(service):

    profiles = service.list_profiles()

    with pytest.raises(TypeError):

        profiles[VehicleType.CAR] = (
            service.get_profile(VehicleType.BIKE)
        )


# ==========================================================
# Vehicle-Specific ETA Integration Tests
# ==========================================================

@pytest.mark.asyncio
@pytest.mark.parametrize(
    "vehicle, speed",
    [
        (VehicleType.BIKE, 35.0),
        (VehicleType.AUTO, 25.0),
        (VehicleType.CAR, 30.0),
        (VehicleType.SUV, 30.0),
    ],
)
async def test_vehicle_specific_eta(
    origin,
    destination,
    departure,
    vehicle,
    speed,
):

    engine = ETAEngine()

    request = ETARequest(
        origin=origin,
        destination=destination,
        vehicle_type=vehicle,
        departure_time=departure,
    )

    result = await engine.calculate(request)

    expected_duration = calculate_duration_seconds(
        result.distance_meters,
        speed,
    )

    assert result.duration_seconds == pytest.approx(
        expected_duration
    )

    assert result.vehicle_type == vehicle
    assert result.provider == ETAProvider.FALLBACK
    assert result.is_estimated is True


@pytest.mark.asyncio
async def test_bike_faster_than_auto(
    origin,
    destination,
):

    engine = ETAEngine()

    bike_request = ETARequest(
        origin=origin,
        destination=destination,
        vehicle_type=VehicleType.BIKE,
    )

    auto_request = ETARequest(
        origin=origin,
        destination=destination,
        vehicle_type=VehicleType.AUTO,
    )

    bike_result = await engine.calculate(
        bike_request
    )

    auto_result = await engine.calculate(
        auto_request
    )

    assert (
        bike_result.duration_seconds
        < auto_result.duration_seconds
    )


@pytest.mark.asyncio
async def test_custom_profile_integration(
    origin,
    destination,
):

    service = VehicleETAService(
        speed_overrides={
            VehicleType.CAR: 40.0,
        }
    )

    engine = ETAEngine(
        vehicle_eta_service=service
    )

    request = ETARequest(
        origin=origin,
        destination=destination,
        vehicle_type=VehicleType.CAR,
    )

    result = await engine.calculate(request)

    expected = calculate_duration_seconds(
        result.distance_meters,
        40.0,
    )

    assert result.duration_seconds == pytest.approx(
        expected
    )


@pytest.mark.asyncio
async def test_explicit_speed_takes_priority(
    origin,
    destination,
):

    engine = ETAEngine(
        fallback_speed_kmh=50.0,
        vehicle_eta_service=VehicleETAService(
            speed_overrides={
                VehicleType.AUTO: 20.0,
            }
        ),
    )

    request = ETARequest(
        origin=origin,
        destination=destination,
        vehicle_type=VehicleType.AUTO,
    )

    result = await engine.calculate(request)

    expected = calculate_duration_seconds(
        result.distance_meters,
        50.0,
    )

    assert result.duration_seconds == pytest.approx(
        expected
    )


# ==========================================================
# Provider Duration Preservation Tests
# ==========================================================

@pytest.mark.asyncio
@pytest.mark.parametrize(
    "vehicle",
    list(VehicleType),
)
async def test_provider_duration_preserved(
    origin,
    destination,
    vehicle,
):

    async def mock_resolver(request):

        assert request.vehicle_type == vehicle

        return RouteETAResult(
            distance_meters=10000,
            duration_seconds=900,
            provider=ETAProvider.OSRM,
        )

    engine = ETAEngine(
        route_resolver=mock_resolver
    )

    request = ETARequest(
        origin=origin,
        destination=destination,
        vehicle_type=vehicle,
    )

    result = await engine.calculate(request)

    assert result.duration_seconds == 900
    assert result.base_duration_seconds == 900
    assert result.provider == ETAProvider.OSRM
    assert result.is_estimated is False


# ==========================================================
# Zero-Distance Tests
# ==========================================================

@pytest.mark.asyncio
@pytest.mark.parametrize(
    "vehicle",
    list(VehicleType),
)
async def test_zero_distance_vehicle_eta(
    origin,
    vehicle,
):

    engine = ETAEngine()

    request = ETARequest(
        origin=origin,
        destination=origin,
        vehicle_type=vehicle,
    )

    result = await engine.calculate(request)

    assert result.distance_meters == 0
    assert result.duration_seconds == 0
    assert result.vehicle_type == vehicle

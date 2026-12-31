
import pytest

from datetime import datetime, timedelta, timezone

from pydantic import ValidationError

from app.schemas.eta import (
    ETACoordinate,
    ETAProvider,
    VehicleType,
    TrafficLevel,
)

from app.schemas.pickup_eta import (
    PickupETARequest,
    PickupETAResponse,
)

from app.services.eta_engine import (
    ETAEngine,
    RouteETAResult,
)

from app.services.eta_correction import (
    ETACorrectionService,
    CorrectionConfig,
)

from app.services.distance_engine import (
    RoutingUnavailableError,
)

from app.services.pickup_eta import PickupETAEngine


# ==========================================================
# Fixtures
# ==========================================================

@pytest.fixture
def driver_location():

    return ETACoordinate(
        latitude=17.6868,
        longitude=83.2185,
    )


@pytest.fixture
def pickup_location():

    return ETACoordinate(
        latitude=17.7000,
        longitude=83.2400,
    )


@pytest.fixture
def departure():

    return datetime(
        2026, 12, 16, 10, 0,
        tzinfo=timezone.utc,
    )


@pytest.fixture
def pickup_request(
    driver_location,
    pickup_location,
    departure,
):

    return PickupETARequest(
        driver_id="DRV001",
        driver_location=driver_location,
        pickup_location=pickup_location,
        vehicle_type=VehicleType.CAR,
        departure_time=departure,
    )


# ==========================================================
# Schema Tests
# ==========================================================

def test_valid_pickup_request(pickup_request):

    assert pickup_request.driver_id == "DRV001"

    assert (
        pickup_request.vehicle_type
        == VehicleType.CAR
    )


def test_default_pickup_configuration(
    driver_location,
    pickup_location,
):

    request = PickupETARequest(
        driver_id="DRV001",
        driver_location=driver_location,
        pickup_location=pickup_location,
    )

    assert request.vehicle_type == VehicleType.CAR
    assert request.traffic_level == TrafficLevel.NORMAL


@pytest.mark.parametrize(
    "driver_id",
    ["", " ", "DRV 001", "X" * 101],
)
def test_invalid_driver_id(
    driver_location,
    pickup_location,
    driver_id,
):

    with pytest.raises(ValidationError):

        PickupETARequest(
            driver_id=driver_id,
            driver_location=driver_location,
            pickup_location=pickup_location,
        )


def test_invalid_vehicle_type(
    driver_location,
    pickup_location,
):

    with pytest.raises(ValidationError):

        PickupETARequest(
            driver_id="DRV001",
            driver_location=driver_location,
            pickup_location=pickup_location,
            vehicle_type="airplane",
        )


def test_invalid_traffic_level(
    driver_location,
    pickup_location,
):

    with pytest.raises(ValidationError):

        PickupETARequest(
            driver_id="DRV001",
            driver_location=driver_location,
            pickup_location=pickup_location,
            traffic_level="unknown",
        )


# ==========================================================
# Pickup Calculation Tests
# ==========================================================

@pytest.mark.asyncio
async def test_pickup_eta_calculation(
    pickup_request,
):

    engine = PickupETAEngine()

    result = await engine.calculate(
        pickup_request
    )

    assert isinstance(result, PickupETAResponse)

    assert result.driver_id == "DRV001"
    assert result.distance_meters > 0
    assert result.duration_seconds > 0

    assert result.provider == ETAProvider.FALLBACK
    assert result.is_estimated is True


@pytest.mark.asyncio
async def test_pickup_locations_preserved(
    pickup_request,
):

    result = await PickupETAEngine().calculate(
        pickup_request
    )

    assert (
        result.driver_location
        == pickup_request.driver_location
    )

    assert (
        result.pickup_location
        == pickup_request.pickup_location
    )


@pytest.mark.asyncio
async def test_pickup_response_properties(
    pickup_request,
):

    result = await PickupETAEngine().calculate(
        pickup_request
    )

    assert (
        result.pickup_distance_meters
        == result.distance_meters
    )

    assert (
        result.pickup_distance_km
        == result.distance_km
    )

    assert (
        result.pickup_duration_seconds
        == result.duration_seconds
    )

    assert (
        result.pickup_duration_minutes
        == result.duration_minutes
    )

    assert (
        result.estimated_pickup_time
        == result.estimated_arrival_time
    )


@pytest.mark.asyncio
async def test_pickup_arrival_timestamp(
    pickup_request,
    departure,
):

    result = await PickupETAEngine().calculate(
        pickup_request
    )

    expected = departure + timedelta(
        seconds=result.duration_seconds
    )

    assert result.estimated_pickup_time == expected


# ==========================================================
# Vehicle Integration Tests
# ==========================================================

@pytest.mark.asyncio
@pytest.mark.parametrize(
    "vehicle",
    list(VehicleType),
)
async def test_vehicle_specific_pickup(
    pickup_request,
    vehicle,
):

    request = pickup_request.model_copy(
        update={
            "vehicle_type": vehicle,
        }
    )

    result = await PickupETAEngine().calculate(
        request
    )

    assert result.vehicle_type == vehicle
    assert result.duration_seconds > 0


@pytest.mark.asyncio
async def test_vehicle_pickup_comparison(
    pickup_request,
):

    engine = PickupETAEngine()

    bike_request = pickup_request.model_copy(
        update={
            "vehicle_type": VehicleType.BIKE,
        }
    )

    auto_request = pickup_request.model_copy(
        update={
            "vehicle_type": VehicleType.AUTO,
        }
    )

    bike = await engine.calculate(bike_request)
    auto = await engine.calculate(auto_request)

    assert bike.duration_seconds < auto.duration_seconds


# ==========================================================
# Traffic Integration Tests
# ==========================================================

@pytest.mark.asyncio
@pytest.mark.parametrize(
    "traffic, factor",
    [
        (TrafficLevel.NORMAL, 1.0),
        (TrafficLevel.MODERATE, 1.25),
        (TrafficLevel.HEAVY, 1.5),
        (TrafficLevel.SEVERE, 2.0),
    ],
)
async def test_pickup_traffic_adjustment(
    pickup_request,
    traffic,
    factor,
):

    request = pickup_request.model_copy(
        update={
            "traffic_level": traffic,
        }
    )

    result = await PickupETAEngine().calculate(
        request
    )

    assert result.traffic_factor == factor

    assert result.duration_seconds == pytest.approx(
        result.base_duration_seconds * factor
    )


# ==========================================================
# Correction Integration Tests
# ==========================================================

@pytest.mark.asyncio
async def test_pickup_eta_correction(
    pickup_request,
):

    eta_engine = ETAEngine(
        correction_service=ETACorrectionService(
            config=CorrectionConfig(
                default_factor=1.1,
            )
        )
    )

    engine = PickupETAEngine(
        eta_engine=eta_engine
    )

    result = await engine.calculate(
        pickup_request
    )

    assert result.correction_factor == 1.1
    assert result.correction_applied is True

    assert result.duration_seconds == pytest.approx(
        result.traffic_adjusted_duration_seconds * 1.1
    )


# ==========================================================
# Routing Provider Tests
# ==========================================================

@pytest.mark.asyncio
async def test_pickup_provider_integration(
    pickup_request,
):

    calls = []

    async def mock_resolver(request):

        calls.append(request)

        return RouteETAResult(
            distance_meters=3000,
            duration_seconds=360,
            provider=ETAProvider.OSRM,
            cached=True,
        )

    engine = PickupETAEngine(
        eta_engine=ETAEngine(
            route_resolver=mock_resolver,
        )
    )

    result = await engine.calculate(
        pickup_request
    )

    assert len(calls) == 1

    assert (
        calls[0].origin
        == pickup_request.driver_location
    )

    assert (
        calls[0].destination
        == pickup_request.pickup_location
    )

    assert result.distance_meters == 3000
    assert result.duration_seconds == 360
    assert result.provider == ETAProvider.OSRM
    assert result.cached is True


@pytest.mark.asyncio
async def test_pickup_traffic_aware_provider(
    pickup_request,
):

    async def mock_resolver(request):

        return RouteETAResult(
            distance_meters=3000,
            duration_seconds=480,
            provider=ETAProvider.ORS,
            traffic_already_included=True,
        )

    engine = PickupETAEngine(
        eta_engine=ETAEngine(
            route_resolver=mock_resolver,
        )
    )

    request = pickup_request.model_copy(
        update={
            "traffic_level": TrafficLevel.HEAVY,
        }
    )

    result = await engine.calculate(request)

    assert result.duration_seconds == 480
    assert result.traffic_factor == 1.0


@pytest.mark.asyncio
async def test_pickup_provider_fallback(
    pickup_request,
):

    async def unavailable_resolver(request):

        raise RoutingUnavailableError(
            "Routing provider unavailable"
        )

    engine = PickupETAEngine(
        eta_engine=ETAEngine(
            route_resolver=unavailable_resolver,
            allow_fallback=True,
        )
    )

    result = await engine.calculate(
        pickup_request
    )

    assert result.provider == ETAProvider.FALLBACK
    assert result.is_estimated is True
    assert result.duration_seconds > 0


# ==========================================================
# Edge Case Tests
# ==========================================================

@pytest.mark.asyncio
async def test_driver_already_at_pickup(
    pickup_request,
):

    request = pickup_request.model_copy(
        update={
            "pickup_location":
                pickup_request.driver_location,
        }
    )

    result = await PickupETAEngine().calculate(
        request
    )

    assert result.distance_meters == 0
    assert result.duration_seconds == 0
    assert result.correction_applied is False


@pytest.mark.asyncio
async def test_pickup_json_serialization(
    pickup_request,
):

    result = await PickupETAEngine().calculate(
        pickup_request
    )

    data = result.model_dump(mode="json")

    assert data["driver_id"] == "DRV001"
    assert data["vehicle_type"] == "car"
    assert data["provider"] == "fallback"
    assert "estimated_arrival_time" in data
    assert "correction_factor" in data
    assert "traffic_factor" in data

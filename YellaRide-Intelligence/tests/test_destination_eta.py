
import pytest

from datetime import datetime, timedelta, timezone

from pydantic import ValidationError

from app.schemas.eta import (
    ETACoordinate,
    ETAProvider,
    VehicleType,
    TrafficLevel,
)

from app.schemas.destination_eta import (
    JourneyStage,
    DestinationETARequest,
    DestinationETAResponse,
)

from app.services.eta_engine import (
    ETAEngine,
    RouteETAResult,
    ETAUnavailableError,
)

from app.services.eta_correction import (
    CorrectionConfig,
    ETACorrectionService,
)

from app.services.distance_engine import (
    RoutingUnavailableError,
)

from app.services.destination_eta import (
    DestinationETAEngine,
)


# ==========================================================
# Fixtures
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
        latitude=17.7500,
        longitude=83.3500,
    )


@pytest.fixture
def departure():

    return datetime(
        2026, 12, 16, 10, 0,
        tzinfo=timezone.utc,
    )


@pytest.fixture
def destination_request(
    origin,
    destination,
    departure,
):

    return DestinationETARequest(
        trip_id="TRIP001",
        origin=origin,
        destination=destination,
        departure_time=departure,
    )


# ==========================================================
# Schema Tests
# ==========================================================

def test_valid_destination_request(
    destination_request,
):

    assert destination_request.trip_id == "TRIP001"

    assert (
        destination_request.journey_stage
        == JourneyStage.PRE_TRIP
    )


def test_optional_trip_id(origin, destination):

    request = DestinationETARequest(
        origin=origin,
        destination=destination,
    )

    assert request.trip_id is None


def test_default_configuration(origin, destination):

    request = DestinationETARequest(
        origin=origin,
        destination=destination,
    )

    assert request.vehicle_type == VehicleType.CAR
    assert request.traffic_level == TrafficLevel.NORMAL
    assert request.journey_stage == JourneyStage.PRE_TRIP


@pytest.mark.parametrize(
    "trip_id",
    ["", " ", "TRIP 001", "X" * 101],
)
def test_invalid_trip_id(
    origin,
    destination,
    trip_id,
):

    with pytest.raises(ValidationError):

        DestinationETARequest(
            trip_id=trip_id,
            origin=origin,
            destination=destination,
        )


def test_invalid_journey_stage(origin, destination):

    with pytest.raises(ValidationError):

        DestinationETARequest(
            origin=origin,
            destination=destination,
            journey_stage="unknown",
        )


def test_invalid_vehicle(origin, destination):

    with pytest.raises(ValidationError):

        DestinationETARequest(
            origin=origin,
            destination=destination,
            vehicle_type="airplane",
        )


def test_invalid_traffic(origin, destination):

    with pytest.raises(ValidationError):

        DestinationETARequest(
            origin=origin,
            destination=destination,
            traffic_level="unknown",
        )


# ==========================================================
# Destination Calculation Tests
# ==========================================================

@pytest.mark.asyncio
async def test_destination_eta_calculation(
    destination_request,
):

    engine = DestinationETAEngine()

    result = await engine.calculate(
        destination_request
    )

    assert isinstance(
        result,
        DestinationETAResponse,
    )

    assert result.trip_id == "TRIP001"
    assert result.distance_meters > 0
    assert result.duration_seconds > 0

    assert result.provider == ETAProvider.FALLBACK
    assert result.is_estimated is True


@pytest.mark.asyncio
async def test_locations_preserved(
    destination_request,
):

    result = await DestinationETAEngine().calculate(
        destination_request
    )

    assert result.origin == destination_request.origin

    assert (
        result.destination
        == destination_request.destination
    )


@pytest.mark.asyncio
async def test_destination_properties(
    destination_request,
):

    result = await DestinationETAEngine().calculate(
        destination_request
    )

    assert (
        result.destination_distance_meters
        == result.distance_meters
    )

    assert (
        result.destination_distance_km
        == result.distance_km
    )

    assert (
        result.destination_duration_seconds
        == result.duration_seconds
    )

    assert (
        result.destination_duration_minutes
        == result.duration_minutes
    )

    assert (
        result.estimated_destination_time
        == result.estimated_arrival_time
    )


@pytest.mark.asyncio
async def test_destination_arrival_time(
    destination_request,
    departure,
):

    result = await DestinationETAEngine().calculate(
        destination_request
    )

    expected = departure + timedelta(
        seconds=result.duration_seconds
    )

    assert result.estimated_destination_time == expected


# ==========================================================
# Journey Stage Tests
# ==========================================================

@pytest.mark.asyncio
@pytest.mark.parametrize(
    "stage",
    list(JourneyStage),
)
async def test_journey_stage(
    destination_request,
    stage,
):

    request = destination_request.model_copy(
        update={
            "journey_stage": stage,
        }
    )

    result = await DestinationETAEngine().calculate(
        request
    )

    assert result.journey_stage == stage


@pytest.mark.asyncio
async def test_remaining_journey_eta(
    destination_request,
):

    engine = DestinationETAEngine()

    original = await engine.calculate(
        destination_request
    )

    current_location = ETACoordinate(
        latitude=17.7400,
        longitude=83.3300,
    )

    active_request = destination_request.model_copy(
        update={
            "origin": current_location,
            "journey_stage": JourneyStage.IN_PROGRESS,
        }
    )

    remaining = await engine.calculate(
        active_request
    )

    assert (
        remaining.journey_stage
        == JourneyStage.IN_PROGRESS
    )

    assert (
        remaining.distance_meters
        < original.distance_meters
    )

    assert (
        remaining.duration_seconds
        < original.duration_seconds
    )


# ==========================================================
# Vehicle Integration Tests
# ==========================================================

@pytest.mark.asyncio
@pytest.mark.parametrize(
    "vehicle",
    list(VehicleType),
)
async def test_vehicle_specific_destination(
    destination_request,
    vehicle,
):

    request = destination_request.model_copy(
        update={
            "vehicle_type": vehicle,
        }
    )

    result = await DestinationETAEngine().calculate(
        request
    )

    assert result.vehicle_type == vehicle
    assert result.duration_seconds > 0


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
async def test_destination_traffic_adjustment(
    destination_request,
    traffic,
    factor,
):

    request = destination_request.model_copy(
        update={
            "traffic_level": traffic,
        }
    )

    result = await DestinationETAEngine().calculate(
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
async def test_destination_eta_correction(
    destination_request,
):

    correction_service = ETACorrectionService(
        config=CorrectionConfig(
            default_factor=1.1,
        )
    )

    engine = DestinationETAEngine(
        eta_engine=ETAEngine(
            correction_service=correction_service,
        )
    )

    result = await engine.calculate(
        destination_request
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
async def test_destination_provider_integration(
    destination_request,
):

    calls = []

    async def mock_resolver(request):

        calls.append(request)

        return RouteETAResult(
            distance_meters=15000,
            duration_seconds=1800,
            provider=ETAProvider.OSRM,
            cached=True,
        )

    engine = DestinationETAEngine(
        eta_engine=ETAEngine(
            route_resolver=mock_resolver,
        )
    )

    result = await engine.calculate(
        destination_request
    )

    assert len(calls) == 1

    assert (
        calls[0].origin
        == destination_request.origin
    )

    assert (
        calls[0].destination
        == destination_request.destination
    )

    assert result.distance_meters == 15000
    assert result.duration_seconds == 1800
    assert result.provider == ETAProvider.OSRM
    assert result.cached is True


@pytest.mark.asyncio
async def test_traffic_aware_provider(
    destination_request,
):

    async def mock_resolver(request):

        return RouteETAResult(
            distance_meters=15000,
            duration_seconds=2400,
            provider=ETAProvider.ORS,
            traffic_already_included=True,
        )

    engine = DestinationETAEngine(
        eta_engine=ETAEngine(
            route_resolver=mock_resolver,
        )
    )

    request = destination_request.model_copy(
        update={
            "traffic_level": TrafficLevel.SEVERE,
        }
    )

    result = await engine.calculate(request)

    assert result.traffic_factor == 1.0
    assert result.duration_seconds == 2400


@pytest.mark.asyncio
async def test_provider_fallback(
    destination_request,
):

    async def unavailable_resolver(request):

        raise RoutingUnavailableError(
            "Routing provider unavailable"
        )

    engine = DestinationETAEngine(
        eta_engine=ETAEngine(
            route_resolver=unavailable_resolver,
            allow_fallback=True,
        )
    )

    result = await engine.calculate(
        destination_request
    )

    assert result.provider == ETAProvider.FALLBACK
    assert result.is_estimated is True
    assert result.duration_seconds > 0


@pytest.mark.asyncio
async def test_fallback_disabled(
    destination_request,
):

    async def unavailable_resolver(request):

        raise RoutingUnavailableError(
            "Routing provider unavailable"
        )

    engine = DestinationETAEngine(
        eta_engine=ETAEngine(
            route_resolver=unavailable_resolver,
            allow_fallback=False,
        )
    )

    with pytest.raises(ETAUnavailableError):

        await engine.calculate(
            destination_request
        )


# ==========================================================
# Edge Case Tests
# ==========================================================

@pytest.mark.asyncio
async def test_already_at_destination(
    destination_request,
):

    request = destination_request.model_copy(
        update={
            "destination":
                destination_request.origin,
        }
    )

    result = await DestinationETAEngine().calculate(
        request
    )

    assert result.distance_meters == 0
    assert result.duration_seconds == 0
    assert result.correction_applied is False


@pytest.mark.asyncio
async def test_midnight_arrival(
    destination_request,
):

    departure = datetime(
        2026, 12, 16, 23, 50,
        tzinfo=timezone.utc,
    )

    async def mock_resolver(request):

        return RouteETAResult(
            distance_meters=10000,
            duration_seconds=1200,
            provider=ETAProvider.OSRM,
        )

    engine = DestinationETAEngine(
        eta_engine=ETAEngine(
            route_resolver=mock_resolver,
        )
    )

    request = destination_request.model_copy(
        update={
            "departure_time": departure,
        }
    )

    result = await engine.calculate(request)

    assert result.estimated_destination_time == (
        datetime(
            2026, 12, 17, 0, 10,
            tzinfo=timezone.utc,
        )
    )


@pytest.mark.asyncio
async def test_json_serialization(
    destination_request,
):

    result = await DestinationETAEngine().calculate(
        destination_request
    )

    data = result.model_dump(mode="json")

    assert data["trip_id"] == "TRIP001"
    assert data["journey_stage"] == "pre_trip"
    assert data["vehicle_type"] == "car"

    assert "origin" in data
    assert "destination" in data
    assert "estimated_arrival_time" in data
    assert "traffic_factor" in data
    assert "correction_factor" in data

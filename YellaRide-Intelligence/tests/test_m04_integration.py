
import asyncio

from datetime import datetime, timedelta, timezone

import pytest

from app.schemas.eta import (
    ETACoordinate,
    DistanceRequest,
    DistanceType,
    ETARequest,
    ETAProvider,
    VehicleType,
)

from app.schemas.pickup_eta import PickupETARequest

from app.schemas.destination_eta import (
    DestinationETARequest,
    JourneyStage,
)

from app.schemas.distance_matrix import (
    DistanceMatrixRequest,
    MatrixOrigin,
    MatrixDestination,
    MatrixCellStatus,
)

from app.schemas.multi_stop import MultiStopETARequest

from app.services.distance_engine import (
    DistanceEngine,
    RoadDistanceResult,
    RoutingUnavailableError,
)

from app.services.eta_engine import (
    ETAEngine,
    RouteETAResult,
    ETAUnavailableError,
)

from app.services.eta_correction import (
    ETACorrectionService,
)

from app.services.pickup_eta import PickupETAEngine

from app.services.destination_eta import (
    DestinationETAEngine,
)

from app.services.distance_matrix import (
    DistanceMatrixEngine,
)

from app.services.multi_stop_eta import (
    MultiStopETAEngine,
    MultiStopETAError,
)


# ==========================================================
# Integration Test Configuration
# ==========================================================

DEPARTURE_TIME = datetime(
    2026, 12, 25, 9, 0,
    tzinfo=timezone.utc,
)

A = ETACoordinate(
    latitude=17.6868,
    longitude=83.2185,
)

B = ETACoordinate(
    latitude=17.7200,
    longitude=83.3000,
)

C = ETACoordinate(
    latitude=17.7500,
    longitude=83.3300,
)

D = ETACoordinate(
    latitude=17.7800,
    longitude=83.3500,
)


# ==========================================================
# Simulated External Routing Providers
# ==========================================================

async def route_resolver(request):

    return RouteETAResult(
        distance_meters=5000.0,
        duration_seconds=600.0,
        provider=ETAProvider.OSRM,
        cached=False,
    )


async def road_resolver(request):

    return RoadDistanceResult(
        distance_meters=5000.0,
        provider=ETAProvider.OSRM,
        cached=False,
    )


async def unavailable_resolver(request):

    raise RoutingUnavailableError(
        "Simulated routing provider failure"
    )


async def cached_route_resolver(request):

    return RouteETAResult(
        distance_meters=5000.0,
        duration_seconds=600.0,
        provider=ETAProvider.OSRM,
        cached=True,
    )


async def traffic_included_resolver(request):

    return RouteETAResult(
        distance_meters=5000.0,
        duration_seconds=900.0,
        provider=ETAProvider.OSRM,
        traffic_already_included=True,
    )


# ==========================================================
# Shared Helpers
# ==========================================================

def make_eta_request(
    origin=A,
    destination=B,
    vehicle="car",
    traffic="normal",
    departure=DEPARTURE_TIME,
):

    return ETARequest(
        origin=origin,
        destination=destination,
        vehicle_type=vehicle,
        traffic_level=traffic,
        departure_time=departure,
    )


@pytest.fixture
def distance_engine():

    return DistanceEngine(
        road_resolver=road_resolver,
        allow_fallback=False,
    )


@pytest.fixture
def eta_engine(distance_engine):

    return ETAEngine(
        distance_engine=distance_engine,
        route_resolver=route_resolver,
        allow_fallback=False,
        correction_service=ETACorrectionService(
            vehicle_factors={
                VehicleType.CAR: 1.0,
            }
        ),
    )


# ==========================================================
# IT01 - Aerial Distance Calculation
# ==========================================================

def test_aerial_distance_integration(distance_engine):

    request = DistanceRequest(
        origin=A,
        destination=B,
        distance_type=DistanceType.AERIAL,
    )

    result = asyncio.run(
        distance_engine.calculate(request)
    )

    assert result.distance_meters > 0

    assert result.distance_km == pytest.approx(
        result.distance_meters / 1000
    )

    assert result.distance_type == DistanceType.AERIAL


# ==========================================================
# IT02 - Road Distance Calculation
# ==========================================================

def test_road_distance_integration(distance_engine):

    request = DistanceRequest(
        origin=A,
        destination=B,
        distance_type=DistanceType.ROAD,
    )

    result = asyncio.run(
        distance_engine.calculate(request)
    )

    assert result.distance_meters == pytest.approx(5000)

    assert result.distance_km == pytest.approx(5)

    assert result.provider == ETAProvider.OSRM

    assert result.is_estimated is False


# ==========================================================
# IT03 - Base ETA Pipeline
# ==========================================================

def test_base_eta_integration(eta_engine):

    result = asyncio.run(
        eta_engine.calculate(make_eta_request())
    )

    assert result.distance_meters == pytest.approx(5000)

    assert result.base_duration_seconds == pytest.approx(600)

    assert result.duration_seconds == pytest.approx(600)

    assert result.duration_minutes == pytest.approx(10)

    assert result.provider == ETAProvider.OSRM

    assert result.estimated_arrival_time == (
        DEPARTURE_TIME + timedelta(minutes=10)
    )


# ==========================================================
# IT04 - Vehicle-Specific Fallback ETA
# ==========================================================

@pytest.mark.parametrize(
    "vehicle",
    ["bike", "auto", "car", "suv"],
)
def test_vehicle_eta_integration(
    distance_engine,
    vehicle,
):

    engine = ETAEngine(
        distance_engine=distance_engine,
        route_resolver=None,
        allow_fallback=True,
        correction_service=ETACorrectionService(
            vehicle_factors={
                VehicleType(vehicle): 1.0,
            }
        ),
    )

    request = make_eta_request(
        vehicle=vehicle
    )

    result = asyncio.run(
        engine.calculate(request)
    )

    speed_kmh = (
        engine.vehicle_eta_service.get_average_speed(
            request.vehicle_type
        )
    )

    expected_duration = (
        5 / speed_kmh
    ) * 3600

    assert result.vehicle_type == VehicleType(vehicle)

    assert result.distance_meters == pytest.approx(5000)

    assert result.base_duration_seconds == pytest.approx(
        expected_duration
    )

    assert result.duration_seconds == pytest.approx(
        expected_duration
    )

    assert result.provider == ETAProvider.FALLBACK

    assert result.is_estimated is True


# ==========================================================
# IT05 - Traffic ETA Integration
# ==========================================================

@pytest.mark.parametrize(
    "traffic,factor",
    [
        ("normal", 1.0),
        ("moderate", 1.25),
        ("heavy", 1.5),
        ("severe", 2.0),
    ],
)
def test_traffic_eta_integration(
    eta_engine,
    traffic,
    factor,
):

    result = asyncio.run(
        eta_engine.calculate(
            make_eta_request(traffic=traffic)
        )
    )

    expected_duration = 600 * factor

    assert result.traffic_factor == pytest.approx(
        factor
    )

    assert result.traffic_adjusted_duration_seconds == (
        pytest.approx(expected_duration)
    )

    assert result.duration_seconds == pytest.approx(
        expected_duration
    )


# ==========================================================
# IT06 - ETA Correction Integration
# ==========================================================

def test_eta_correction_integration(distance_engine):

    correction_service = ETACorrectionService(
        vehicle_factors={
            VehicleType.CAR: 1.2,
        }
    )

    engine = ETAEngine(
        distance_engine=distance_engine,
        route_resolver=route_resolver,
        correction_service=correction_service,
        allow_fallback=False,
    )

    result = asyncio.run(
        engine.calculate(
            make_eta_request(traffic="heavy")
        )
    )

    # Base: 600 seconds
    # Traffic: 600 * 1.5 = 900 seconds
    # Correction: 900 * 1.2 = 1080 seconds

    assert result.base_duration_seconds == pytest.approx(600)

    assert result.traffic_adjusted_duration_seconds == (
        pytest.approx(900)
    )

    assert result.correction_factor == pytest.approx(1.2)

    assert result.correction_seconds == pytest.approx(180)

    assert result.duration_seconds == pytest.approx(1080)

    assert result.correction_applied is True

    assert result.estimated_arrival_time == (
        DEPARTURE_TIME + timedelta(minutes=18)
    )


# ==========================================================
# IT07 - Pickup ETA Integration
# ==========================================================

def test_pickup_eta_integration(eta_engine):

    engine = PickupETAEngine(
        eta_engine=eta_engine
    )

    request = PickupETARequest(
        driver_id="TEST_DRIVER_001",
        driver_location=A,
        pickup_location=B,
        vehicle_type="car",
        traffic_level="normal",
        departure_time=DEPARTURE_TIME,
    )

    result = asyncio.run(
        engine.calculate(request)
    )

    assert result.driver_id == "TEST_DRIVER_001"

    assert result.pickup_distance_meters == (
        pytest.approx(5000)
    )

    assert result.pickup_duration_seconds == (
        pytest.approx(600)
    )

    assert result.estimated_pickup_time == (
        DEPARTURE_TIME + timedelta(minutes=10)
    )


# ==========================================================
# IT08 - Destination ETA Integration
# ==========================================================

def test_destination_eta_integration(eta_engine):

    engine = DestinationETAEngine(
        eta_engine=eta_engine
    )

    request = DestinationETARequest(
        trip_id="TEST_TRIP_001",
        origin=B,
        destination=C,
        journey_stage=JourneyStage.PRE_TRIP,
        vehicle_type="car",
        traffic_level="normal",
        departure_time=DEPARTURE_TIME,
    )

    result = asyncio.run(
        engine.calculate(request)
    )

    assert result.trip_id == "TEST_TRIP_001"

    assert result.destination_distance_meters == (
        pytest.approx(5000)
    )

    assert result.destination_duration_seconds == (
        pytest.approx(600)
    )

    assert result.estimated_destination_time == (
        DEPARTURE_TIME + timedelta(minutes=10)
    )


# ==========================================================
# IT09 - Distance Matrix Integration
# ==========================================================

def test_distance_matrix_integration(eta_engine):

    async def scenario():

        engine = DistanceMatrixEngine(
            eta_engine=eta_engine,
            max_concurrency=2,
        )

        request = DistanceMatrixRequest(
            origins=[
                MatrixOrigin(
                    origin_id="O1",
                    location=A,
                ),
                MatrixOrigin(
                    origin_id="O2",
                    location=B,
                ),
            ],
            destinations=[
                MatrixDestination(
                    destination_id="D1",
                    location=C,
                ),
                MatrixDestination(
                    destination_id="D2",
                    location=D,
                ),
            ],
            departure_time=DEPARTURE_TIME,
        )

        return await engine.calculate(request)

    result = asyncio.run(scenario())

    assert result.total_pairs == 4

    assert result.successful_pairs == 4

    assert result.failed_pairs == 0

    assert result.success_rate == pytest.approx(100)

    assert len(result.matrix) == 2

    for row in result.matrix:

        assert len(row) == 2

        for cell in row:

            assert cell.status == MatrixCellStatus.SUCCESS

            assert cell.eta is not None

            assert cell.eta.distance_meters == (
                pytest.approx(5000)
            )

            assert cell.eta.duration_seconds == (
                pytest.approx(600)
            )


# ==========================================================
# IT10 - Multi-Stop ETA Integration
# ==========================================================

def test_multi_stop_eta_integration(eta_engine):

    engine = MultiStopETAEngine(
        eta_engine=eta_engine
    )

    request = MultiStopETARequest(
        waypoints=[A, B, C, D],
        vehicle_type="car",
        traffic_level="normal",
        stop_duration_seconds=180,
        departure_time=DEPARTURE_TIME,
    )

    result = asyncio.run(
        engine.calculate(request)
    )

    assert result.total_legs == 3

    assert result.total_stops == 2

    assert result.total_distance_meters == (
        pytest.approx(15000)
    )

    assert result.total_travel_duration_seconds == (
        pytest.approx(1800)
    )

    assert result.total_stop_duration_seconds == (
        pytest.approx(360)
    )

    assert result.total_duration_seconds == (
        pytest.approx(2160)
    )

    assert result.estimated_arrival_time == (
        DEPARTURE_TIME + timedelta(minutes=36)
    )


# ==========================================================
# IT11 - Complete Pickup-to-Destination Journey
# ==========================================================

def test_complete_journey_integration(eta_engine):

    async def scenario():

        pickup_engine = PickupETAEngine(
            eta_engine=eta_engine
        )

        destination_engine = DestinationETAEngine(
            eta_engine=eta_engine
        )

        multi_stop_engine = MultiStopETAEngine(
            eta_engine=eta_engine
        )

        pickup = await pickup_engine.calculate(
            PickupETARequest(
                driver_id="TEST_DRIVER_001",
                driver_location=A,
                pickup_location=B,
                departure_time=DEPARTURE_TIME,
            )
        )

        destination = await destination_engine.calculate(
            DestinationETARequest(
                trip_id="TEST_TRIP_001",
                origin=B,
                destination=C,
                departure_time=pickup.estimated_pickup_time,
            )
        )

        journey = await multi_stop_engine.calculate(
            MultiStopETARequest(
                waypoints=[A, B, C],
                stop_duration_seconds=0,
                departure_time=DEPARTURE_TIME,
            )
        )

        return pickup, destination, journey

    pickup, destination, journey = asyncio.run(
        scenario()
    )

    combined_distance = (
        pickup.distance_meters
        + destination.distance_meters
    )

    combined_duration = (
        pickup.duration_seconds
        + destination.duration_seconds
    )

    assert journey.total_distance_meters == (
        pytest.approx(combined_distance)
    )

    assert journey.total_duration_seconds == (
        pytest.approx(combined_duration)
    )

    assert journey.estimated_arrival_time == (
        destination.estimated_destination_time
    )


# ==========================================================
# IT12 - Provider Failure With Fallback
# ==========================================================

def test_provider_failure_with_fallback():

    engine = ETAEngine(
        route_resolver=unavailable_resolver,
        distance_engine=DistanceEngine(
            allow_fallback=True
        ),
        allow_fallback=True,
    )

    result = asyncio.run(
        engine.calculate(make_eta_request())
    )

    assert result.provider == ETAProvider.FALLBACK

    assert result.is_estimated is True

    assert result.distance_meters > 0

    assert result.duration_seconds > 0


# ==========================================================
# IT13 - Provider Failure Without Fallback
# ==========================================================

def test_provider_failure_without_fallback():

    engine = ETAEngine(
        route_resolver=unavailable_resolver,
        allow_fallback=False,
    )

    with pytest.raises(ETAUnavailableError):

        asyncio.run(
            engine.calculate(make_eta_request())
        )


# ==========================================================
# IT14 - Multi-Stop Failure Propagation
# ==========================================================

def test_multi_stop_failure_propagation():

    eta_engine = ETAEngine(
        route_resolver=unavailable_resolver,
        allow_fallback=False,
    )

    engine = MultiStopETAEngine(
        eta_engine=eta_engine
    )

    request = MultiStopETARequest(
        waypoints=[A, B, C],
        departure_time=DEPARTURE_TIME,
    )

    with pytest.raises(
        MultiStopETAError,
        match="leg 0",
    ):

        asyncio.run(
            engine.calculate(request)
        )


# ==========================================================
# IT15 - Cache Metadata Propagation
# ==========================================================

def test_cache_metadata_integration():

    eta_engine = ETAEngine(
        route_resolver=cached_route_resolver,
        allow_fallback=False,
    )

    engine = MultiStopETAEngine(
        eta_engine=eta_engine
    )

    result = asyncio.run(
        engine.calculate(
            MultiStopETARequest(
                waypoints=[A, B, C],
                departure_time=DEPARTURE_TIME,
            )
        )
    )

    assert result.cached is True

    assert all(
        leg.cached for leg in result.legs
    )


# ==========================================================
# IT16 - Identical Location Handling
# ==========================================================

def test_identical_location_integration():

    async def forbidden_resolver(request):

        pytest.fail(
            "Routing provider should not be called"
        )

    engine = ETAEngine(
        route_resolver=forbidden_resolver,
        allow_fallback=False,
    )

    result = asyncio.run(
        engine.calculate(
            make_eta_request(
                origin=A,
                destination=A,
            )
        )
    )

    assert result.distance_meters == 0

    assert result.duration_seconds == 0

    assert result.estimated_arrival_time == (
        DEPARTURE_TIME
    )


# ==========================================================
# IT17 - Prevent Duplicate Traffic Adjustment
# ==========================================================

def test_traffic_already_included():

    engine = ETAEngine(
        route_resolver=traffic_included_resolver,
        allow_fallback=False,
        correction_service=ETACorrectionService(
            vehicle_factors={
                VehicleType.CAR: 1.0,
            }
        ),
    )

    result = asyncio.run(
        engine.calculate(
            make_eta_request(traffic="heavy")
        )
    )

    assert result.base_duration_seconds == (
        pytest.approx(900)
    )

    assert result.traffic_factor == pytest.approx(1.0)

    assert result.duration_seconds == pytest.approx(900)


# ==========================================================
# IT18 - Partial Matrix Failure
# ==========================================================

def test_partial_matrix_failure():

    async def partial_resolver(request):

        if request.destination == D:

            raise RoutingUnavailableError(
                "Destination unavailable"
            )

        return await route_resolver(request)

    async def scenario():

        eta_engine = ETAEngine(
            route_resolver=partial_resolver,
            allow_fallback=False,
        )

        engine = DistanceMatrixEngine(
            eta_engine=eta_engine,
            max_concurrency=2,
        )

        request = DistanceMatrixRequest(
            origins=[
                MatrixOrigin(
                    origin_id="O1",
                    location=A,
                ),
            ],
            destinations=[
                MatrixDestination(
                    destination_id="D1",
                    location=C,
                ),
                MatrixDestination(
                    destination_id="D2",
                    location=D,
                ),
            ],
            departure_time=DEPARTURE_TIME,
        )

        return await engine.calculate(request)

    result = asyncio.run(scenario())

    assert result.total_pairs == 2

    assert result.successful_pairs == 1

    assert result.failed_pairs == 1

    assert result.success_rate == pytest.approx(50)

    successful_cell = result.matrix[0][0]

    failed_cell = result.matrix[0][1]

    assert successful_cell.status == MatrixCellStatus.SUCCESS

    assert failed_cell.status == MatrixCellStatus.FAILED

    assert failed_cell.eta is None

    assert failed_cell.error_code == "ETA_UNAVAILABLE"


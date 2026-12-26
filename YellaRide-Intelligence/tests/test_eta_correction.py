
import pytest

from datetime import datetime, timedelta, timezone

from app.schemas.eta import (
    ETACoordinate,
    ETARequest,
    ETAProvider,
    VehicleType,
)

from app.services.eta_correction import (
    CorrectionConfig,
    HistoricalETARecord,
    ETACorrectionService,
)

from app.services.eta_engine import (
    ETAEngine,
    RouteETAResult,
)

# ==========================================================
# Fixtures
# ==========================================================

@pytest.fixture
def service():
    return ETACorrectionService()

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
# Configuration Tests
# ==========================================================

def test_default_configuration():

    config = CorrectionConfig()

    assert config.default_factor == 1.0
    assert config.minimum_factor == 0.8
    assert config.maximum_factor == 1.5
    assert config.minimum_samples == 5

@pytest.mark.parametrize(
    "factor",
    [0, -1, 0.5, 2.0, float("nan"), float("inf")],
)
def test_invalid_default_factor(factor):

    with pytest.raises(ValueError):

        CorrectionConfig(
            default_factor=factor
        )

def test_invalid_correction_limits():

    with pytest.raises(ValueError):

        CorrectionConfig(
            minimum_factor=1.5,
            maximum_factor=0.8,
        )

@pytest.mark.parametrize(
    "samples",
    [0, -1, 1.5, True],
)
def test_invalid_minimum_samples(samples):

    with pytest.raises(ValueError):

        CorrectionConfig(
            minimum_samples=samples
        )

# ==========================================================
# Correction Factor Tests
# ==========================================================

@pytest.mark.parametrize(
    "vehicle",
    list(VehicleType),
)
def test_default_vehicle_factor(service, vehicle):

    assert service.get_factor(vehicle) == 1.0

def test_custom_vehicle_factor():

    service = ETACorrectionService(
        vehicle_factors={
            VehicleType.BIKE: 1.2,
        }
    )

    assert service.get_factor("bike") == 1.2
    assert service.get_factor("car") == 1.0

def test_invalid_vehicle_factor():

    with pytest.raises(ValueError):

        ETACorrectionService(
            vehicle_factors={
                VehicleType.CAR: 2.0,
            }
        )

@pytest.mark.parametrize(
    "raw_factor, expected",
    [
        (0.5, 0.8),
        (0.8, 0.8),
        (1.0, 1.0),
        (1.2, 1.2),
        (1.5, 1.5),
        (3.0, 1.5),
    ],
)
def test_clamp_factor(
    service,
    raw_factor,
    expected,
):

    assert service.clamp_factor(
        raw_factor
    ) == expected

# ==========================================================
# Duration Correction Tests
# ==========================================================

@pytest.mark.parametrize(
    "factor, expected",
    [
        (0.8, 960),
        (0.9, 1080),
        (1.0, 1200),
        (1.1, 1320),
        (1.5, 1800),
    ],
)
def test_correct_duration(
    service,
    factor,
    expected,
):

    result = service.correct_duration(
        duration_seconds=1200,
        vehicle_type="car",
        correction_factor=factor,
    )

    assert result.corrected_duration_seconds == (
        pytest.approx(expected)
    )

def test_correction_metadata(service):

    result = service.correct_duration(
        duration_seconds=1200,
        vehicle_type="car",
        correction_factor=1.2,
    )

    assert result.original_duration_seconds == 1200

    assert result.correction_seconds == (
        pytest.approx(240)
    )

    assert result.correction_factor == 1.2
    assert result.correction_applied is True

def test_no_correction_applied(service):

    result = service.correct_duration(
        duration_seconds=1200,
        vehicle_type="car",
    )

    assert result.corrected_duration_seconds == 1200
    assert result.correction_applied is False

def test_zero_duration(service):

    result = service.correct_duration(
        duration_seconds=0,
        vehicle_type="bike",
        correction_factor=1.5,
    )

    assert result.corrected_duration_seconds == 0
    assert result.correction_seconds == 0
    assert result.correction_factor == 1.0
    assert result.correction_applied is False

@pytest.mark.parametrize(
    "duration",
    [-1, float("nan"), float("inf")],
)
def test_invalid_duration(service, duration):

    with pytest.raises(ValueError):

        service.correct_duration(
            duration_seconds=duration,
            vehicle_type="car",
        )

def test_duration_overflow(service):

    with pytest.raises(ValueError):

        service.correct_duration(
            duration_seconds=1.7e308,
            vehicle_type="car",
            correction_factor=1.5,
        )

def test_explicit_factor_priority():

    service = ETACorrectionService(
        vehicle_factors={
            VehicleType.CAR: 1.2,
        }
    )

    result = service.correct_duration(
        duration_seconds=1000,
        vehicle_type="car",
        correction_factor=1.1,
    )

    assert result.correction_factor == 1.1

    assert result.corrected_duration_seconds == (
        pytest.approx(1100)
    )

# ==========================================================
# Historical Calibration Tests
# ==========================================================

@pytest.mark.parametrize(
    "predicted, actual",
    [
        (0, 100),
        (100, 0),
        (-1, 100),
        (100, -1),
        (float("nan"), 100),
        (100, float("inf")),
    ],
)
def test_invalid_historical_record(
    predicted,
    actual,
):

    with pytest.raises(ValueError):

        HistoricalETARecord(
            predicted_duration_seconds=predicted,
            actual_duration_seconds=actual,
        )

def test_historical_calibration(service):

    records = [
        HistoricalETARecord(
            predicted_duration_seconds=duration,
            actual_duration_seconds=duration * 1.1,
        )
        for duration in [
            1200, 1800, 2400, 600, 3000
        ]
    ]

    result = service.calibrate(records)

    assert result.sample_count == 5
    assert result.sufficient_data is True
    assert result.raw_factor == pytest.approx(1.1)
    assert result.correction_factor == pytest.approx(1.1)
    assert result.was_clamped is False

def test_insufficient_historical_data(service):

    records = [
        HistoricalETARecord(
            predicted_duration_seconds=1000,
            actual_duration_seconds=1200,
        )
    ]

    result = service.calibrate(records)

    assert result.sample_count == 1
    assert result.sufficient_data is False
    assert result.correction_factor == 1.0

def test_empty_historical_data(service):

    result = service.calibrate([])

    assert result.sample_count == 0
    assert result.sufficient_data is False
    assert result.correction_factor == 1.0

def test_calibration_upper_limit(service):

    records = [
        HistoricalETARecord(1000, 3000)
        for _ in range(5)
    ]

    result = service.calibrate(records)

    assert result.raw_factor == 3.0
    assert result.correction_factor == 1.5
    assert result.was_clamped is True

def test_calibration_lower_limit(service):

    records = [
        HistoricalETARecord(1000, 400)
        for _ in range(5)
    ]

    result = service.calibrate(records)

    assert result.raw_factor == 0.4
    assert result.correction_factor == 0.8
    assert result.was_clamped is True

def test_calibration_does_not_mutate_service(service):

    records = [
        HistoricalETARecord(1000, 1200)
        for _ in range(5)
    ]

    service.calibrate(records)

    assert service.get_factor("car") == 1.0

# ==========================================================
# ETA Engine Integration Tests
# ==========================================================

@pytest.mark.asyncio
async def test_default_eta_unchanged(
    origin,
    destination,
):

    request = ETARequest(
        origin=origin,
        destination=destination,
        traffic_level="heavy",
    )

    result = await ETAEngine().calculate(request)

    assert result.correction_factor == 1.0
    assert result.correction_applied is False

    assert result.duration_seconds == pytest.approx(
        result.base_duration_seconds * 1.5
    )

@pytest.mark.asyncio
async def test_corrected_fallback_eta(
    origin,
    destination,
):

    correction_service = ETACorrectionService(
        vehicle_factors={
            VehicleType.CAR: 1.1,
        }
    )

    engine = ETAEngine(
        correction_service=correction_service
    )

    request = ETARequest(
        origin=origin,
        destination=destination,
        vehicle_type=VehicleType.CAR,
        traffic_level="heavy",
    )

    result = await engine.calculate(request)

    assert result.traffic_factor == 1.5
    assert result.correction_factor == 1.1

    assert result.duration_seconds == pytest.approx(
        result.base_duration_seconds * 1.5 * 1.1
    )

    assert result.correction_applied is True
    assert result.is_estimated is True

@pytest.mark.asyncio
async def test_provider_eta_correction(
    origin,
    destination,
    departure,
):

    async def mock_resolver(request):

        return RouteETAResult(
            distance_meters=10000,
            duration_seconds=1200,
            provider=ETAProvider.OSRM,
        )

    engine = ETAEngine(
        route_resolver=mock_resolver,
        correction_service=ETACorrectionService(
            config=CorrectionConfig(
                default_factor=1.1,
            )
        ),
    )

    request = ETARequest(
        origin=origin,
        destination=destination,
        traffic_level="heavy",
        departure_time=departure,
    )

    result = await engine.calculate(request)

    assert result.base_duration_seconds == 1200

    assert (
        result.traffic_adjusted_duration_seconds
        == 1800
    )

    assert result.duration_seconds == (
        pytest.approx(1980)
    )

    assert result.estimated_arrival_time == (
        departure + timedelta(minutes=33)
    )

    assert result.provider == ETAProvider.OSRM

@pytest.mark.asyncio
async def test_traffic_aware_provider_correction(
    origin,
    destination,
):

    async def mock_resolver(request):

        return RouteETAResult(
            distance_meters=10000,
            duration_seconds=1200,
            provider=ETAProvider.ORS,
            traffic_already_included=True,
            cached=True,
        )

    engine = ETAEngine(
        route_resolver=mock_resolver,
        correction_service=ETACorrectionService(
            config=CorrectionConfig(
                default_factor=1.1,
            )
        ),
    )

    request = ETARequest(
        origin=origin,
        destination=destination,
        traffic_level="severe",
    )

    result = await engine.calculate(request)

    assert result.traffic_factor == 1.0
    assert result.correction_factor == 1.1

    assert result.duration_seconds == (
        pytest.approx(1320)
    )

    assert result.cached is True
    assert result.provider == ETAProvider.ORS

@pytest.mark.asyncio
async def test_zero_distance_with_correction(origin):

    engine = ETAEngine(
        correction_service=ETACorrectionService(
            config=CorrectionConfig(
                default_factor=1.5,
            )
        )
    )

    request = ETARequest(
        origin=origin,
        destination=origin,
        traffic_level="heavy",
    )

    result = await engine.calculate(request)

    assert result.distance_meters == 0
    assert result.duration_seconds == 0
    assert result.correction_factor == 1.0
    assert result.correction_applied is False
    assert result.is_estimated is False
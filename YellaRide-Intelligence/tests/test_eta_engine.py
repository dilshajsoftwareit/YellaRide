
import pytest

from datetime import datetime, timedelta, timezone

from app.schemas.eta import (
    ETACoordinate,
    ETARequest,
    ETAProvider,
)

from app.services.distance_engine import (
    DistanceEngine,
    RoutingUnavailableError,
    calculate_haversine_distance,
)

from app.services.eta_engine import (
    ETAEngine,
    ETAUnavailableError,
    RouteETAResult,
    calculate_duration_seconds,
    calculate_arrival_time,
    seconds_to_minutes,
    minutes_to_seconds,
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
        latitude=17.7200,
        longitude=83.3100,
    )


@pytest.fixture
def departure():
    return datetime(
        2026, 12, 15, 10, 0, 0,
        tzinfo=timezone.utc,
    )


@pytest.fixture
def eta_request(origin, destination, departure):
    return ETARequest(
        origin=origin,
        destination=destination,
        departure_time=departure,
    )


# ==========================================================
# Duration Conversion Tests
# ==========================================================

def test_seconds_to_minutes():
    assert seconds_to_minutes(600) == 10


def test_minutes_to_seconds():
    assert minutes_to_seconds(10) == 600


def test_zero_duration_conversion():
    assert seconds_to_minutes(0) == 0
    assert minutes_to_seconds(0) == 0


@pytest.mark.parametrize(
    "value",
    [-1, float("nan"), float("inf")],
)
def test_invalid_seconds(value):
    with pytest.raises(ValueError):
        seconds_to_minutes(value)


@pytest.mark.parametrize(
    "value",
    [-1, float("nan"), float("inf")],
)
def test_invalid_minutes(value):
    with pytest.raises(ValueError):
        minutes_to_seconds(value)


# ==========================================================
# Speed-Based Duration Tests
# ==========================================================

def test_calculate_duration():
    duration = calculate_duration_seconds(
        distance_meters=10000,
        speed_kmh=30,
    )

    assert duration == pytest.approx(1200)


def test_zero_distance():
    assert calculate_duration_seconds(
        distance_meters=0,
        speed_kmh=30,
    ) == 0


def test_higher_speed_reduces_duration():
    slow = calculate_duration_seconds(10000, 20)
    fast = calculate_duration_seconds(10000, 40)

    assert fast < slow


@pytest.mark.parametrize(
    "speed",
    [0, -10, float("nan"), float("inf")],
)
def test_invalid_speed(speed):
    with pytest.raises(ValueError):
        calculate_duration_seconds(10000, speed)


@pytest.mark.parametrize(
    "distance",
    [-100, float("nan"), float("inf")],
)
def test_invalid_distance(distance):
    with pytest.raises(ValueError):
        calculate_duration_seconds(distance, 30)


# ==========================================================
# Arrival Time Tests
# ==========================================================

def test_arrival_time(departure):
    result = calculate_arrival_time(
        departure,
        600,
    )

    assert result == departure + timedelta(
        minutes=10
    )


def test_zero_duration_arrival(departure):
    assert calculate_arrival_time(
        departure,
        0,
    ) == departure


def test_arrival_crosses_midnight():
    departure = datetime(
        2026, 12, 15, 23, 55,
        tzinfo=timezone.utc,
    )

    result = calculate_arrival_time(
        departure,
        600,
    )

    assert result.day == 16
    assert result.hour == 0
    assert result.minute == 5


def test_arrival_timezone_conversion():
    ist = timezone(
        timedelta(hours=5, minutes=30)
    )

    departure = datetime(
        2026, 12, 15, 15, 30,
        tzinfo=ist,
    )

    result = calculate_arrival_time(
        departure,
        600,
    )

    assert result.hour == 10
    assert result.minute == 10
    assert result.tzinfo == timezone.utc


def test_naive_departure_time():
    departure = datetime(
        2026, 12, 15, 10, 0
    )

    with pytest.raises(ValueError):
        calculate_arrival_time(departure, 600)


def test_negative_arrival_duration(departure):
    with pytest.raises(ValueError):
        calculate_arrival_time(departure, -1)


# ==========================================================
# Routing Provider Tests
# ==========================================================

@pytest.mark.asyncio
async def test_provider_eta(eta_request):

    async def mock_resolver(request):
        return RouteETAResult(
            distance_meters=10000,
            duration_seconds=900,
            provider=ETAProvider.OSRM,
        )

    engine = ETAEngine(
        route_resolver=mock_resolver,
    )

    result = await engine.calculate(eta_request)

    assert result.distance_km == 10
    assert result.duration_seconds == 900
    assert result.duration_minutes == 15
    assert result.provider == ETAProvider.OSRM
    assert result.is_estimated is False


@pytest.mark.asyncio
async def test_secondary_provider(eta_request):

    async def mock_resolver(request):
        return RouteETAResult(
            distance_meters=10000,
            duration_seconds=1000,
            provider=ETAProvider.ORS,
        )

    engine = ETAEngine(
        route_resolver=mock_resolver,
    )

    result = await engine.calculate(eta_request)

    assert result.provider == ETAProvider.ORS


@pytest.mark.asyncio
async def test_cached_provider_eta(eta_request):

    async def mock_resolver(request):
        return RouteETAResult(
            distance_meters=10000,
            duration_seconds=900,
            provider=ETAProvider.OSRM,
            cached=True,
        )

    engine = ETAEngine(
        route_resolver=mock_resolver,
    )

    result = await engine.calculate(eta_request)

    assert result.cached is True


@pytest.mark.asyncio
async def test_provider_fallback_metadata(eta_request):

    async def mock_resolver(request):
        return RouteETAResult(
            distance_meters=10000,
            duration_seconds=1200,
            provider=ETAProvider.FALLBACK,
        )

    engine = ETAEngine(
        route_resolver=mock_resolver,
    )

    result = await engine.calculate(eta_request)

    assert result.is_estimated is True
    assert result.provider == ETAProvider.FALLBACK


# ==========================================================
# Fallback ETA Tests
# ==========================================================

@pytest.mark.asyncio
async def test_speed_based_fallback(eta_request):

    engine = ETAEngine(
        fallback_speed_kmh=30,
    )

    result = await engine.calculate(eta_request)

    assert result.provider == ETAProvider.FALLBACK
    assert result.is_estimated is True

    expected_duration = calculate_duration_seconds(
        result.distance_meters,
        30,
    )

    assert result.duration_seconds == pytest.approx(
        expected_duration
    )


@pytest.mark.asyncio
async def test_provider_unavailable(eta_request):

    async def unavailable_resolver(request):
        raise RoutingUnavailableError(
            "Provider unavailable"
        )

    engine = ETAEngine(
        route_resolver=unavailable_resolver,
    )

    result = await engine.calculate(eta_request)

    assert result.provider == ETAProvider.FALLBACK
    assert result.is_estimated is True


@pytest.mark.asyncio
async def test_fallback_disabled(eta_request):

    engine = ETAEngine(
        allow_fallback=False,
    )

    with pytest.raises(ETAUnavailableError):
        await engine.calculate(eta_request)


@pytest.mark.asyncio
async def test_provider_fallback_disabled(eta_request):

    async def mock_resolver(request):
        return RouteETAResult(
            distance_meters=10000,
            duration_seconds=1200,
            provider=ETAProvider.FALLBACK,
        )

    engine = ETAEngine(
        route_resolver=mock_resolver,
        allow_fallback=False,
    )

    with pytest.raises(ETAUnavailableError):
        await engine.calculate(eta_request)


@pytest.mark.asyncio
async def test_invalid_provider_duration(eta_request):

    async def mock_resolver(request):
        return RouteETAResult(
            distance_meters=10000,
            duration_seconds=-100,
            provider=ETAProvider.OSRM,
        )

    engine = ETAEngine(
        route_resolver=mock_resolver,
    )

    result = await engine.calculate(eta_request)

    assert result.provider == ETAProvider.FALLBACK


@pytest.mark.asyncio
async def test_invalid_provider_distance(eta_request):

    async def mock_resolver(request):
        return RouteETAResult(
            distance_meters=-100,
            duration_seconds=900,
            provider=ETAProvider.OSRM,
        )

    engine = ETAEngine(
        route_resolver=mock_resolver,
    )

    result = await engine.calculate(eta_request)

    assert result.provider == ETAProvider.FALLBACK


@pytest.mark.asyncio
async def test_invalid_zero_provider_duration(eta_request):

    async def mock_resolver(request):
        return RouteETAResult(
            distance_meters=10000,
            duration_seconds=0,
            provider=ETAProvider.OSRM,
        )

    engine = ETAEngine(
        route_resolver=mock_resolver,
    )

    result = await engine.calculate(eta_request)

    assert result.provider == ETAProvider.FALLBACK


# ==========================================================
# Zero-Distance ETA Tests
# ==========================================================

@pytest.mark.asyncio
async def test_same_location(origin, departure):

    async def unexpected_resolver(request):
        pytest.fail("Provider should not be called")

    engine = ETAEngine(
        route_resolver=unexpected_resolver,
    )

    request = ETARequest(
        origin=origin,
        destination=origin,
        departure_time=departure,
    )

    result = await engine.calculate(request)

    assert result.distance_meters == 0
    assert result.duration_seconds == 0
    assert result.estimated_arrival_time == departure
    assert result.is_estimated is False


# ==========================================================
# Integration and Consistency Tests
# ==========================================================

@pytest.mark.asyncio
async def test_distance_engine_integration(eta_request):

    distance_engine = DistanceEngine(
        road_distance_factor=1.3,
    )

    engine = ETAEngine(
        distance_engine=distance_engine,
    )

    result = await engine.calculate(eta_request)

    aerial_distance = calculate_haversine_distance(
        eta_request.origin,
        eta_request.destination,
    )

    assert result.distance_meters == pytest.approx(
        aerial_distance * 1.3
    )


@pytest.mark.asyncio
async def test_duration_unit_consistency(eta_request):

    result = await ETAEngine().calculate(eta_request)

    assert result.duration_minutes == pytest.approx(
        result.duration_seconds / 60
    )


@pytest.mark.asyncio
async def test_distance_unit_consistency(eta_request):

    result = await ETAEngine().calculate(eta_request)

    assert result.distance_km == pytest.approx(
        result.distance_meters / 1000
    )


@pytest.mark.asyncio
async def test_base_duration_consistency(eta_request):

    result = await ETAEngine().calculate(eta_request)

    assert (
        result.base_duration_seconds
        == result.duration_seconds
    )

    assert result.traffic_factor == 1.0


@pytest.mark.asyncio
async def test_arrival_consistency(eta_request):

    result = await ETAEngine().calculate(eta_request)

    expected = eta_request.departure_time + timedelta(
        seconds=result.duration_seconds
    )

    assert result.estimated_arrival_time == expected


@pytest.mark.asyncio
async def test_default_departure_time(origin, destination):

    before = datetime.now(timezone.utc)

    request = ETARequest(
        origin=origin,
        destination=destination,
    )

    result = await ETAEngine().calculate(request)

    after = datetime.now(timezone.utc)

    calculated_departure = (
        result.estimated_arrival_time
        - timedelta(seconds=result.duration_seconds)
    )

    assert before <= calculated_departure <= after


@pytest.mark.asyncio
async def test_traffic_adjustment_supported(
    eta_request,
):

    request = ETARequest(
        origin=eta_request.origin,
        destination=eta_request.destination,
        vehicle_type=eta_request.vehicle_type,
        departure_time=eta_request.departure_time,
        traffic_level="heavy",
    )

    result = await ETAEngine().calculate(request)

    assert result.traffic_factor == 1.5

    assert result.duration_seconds == pytest.approx(
        result.base_duration_seconds * 1.5
    )


@pytest.mark.asyncio
async def test_unexpected_error_not_hidden(eta_request):

    async def broken_resolver(request):
        raise RuntimeError("Unexpected coding error")

    engine = ETAEngine(
        route_resolver=broken_resolver,
    )

    with pytest.raises(RuntimeError):
        await engine.calculate(eta_request)


def test_invalid_engine_speed():
    with pytest.raises(ValueError):
        ETAEngine(fallback_speed_kmh=0)
    
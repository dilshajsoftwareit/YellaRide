
import pytest

from datetime import datetime, timedelta, timezone

from app.schemas.eta import (
    ETACoordinate,
    ETARequest,
    ETAProvider,
    TrafficLevel,
    VehicleType,
)

from app.services.traffic_eta import (
    TrafficProfile,
    TrafficETAService,
    DEFAULT_TRAFFIC_PROFILES,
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

    return TrafficETAService()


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
# Traffic Profile Tests
# ==========================================================

@pytest.mark.parametrize(
    "level, expected_factor",
    [
        (TrafficLevel.NORMAL, 1.0),
        (TrafficLevel.MODERATE, 1.25),
        (TrafficLevel.HEAVY, 1.5),
        (TrafficLevel.SEVERE, 2.0),
    ],
)
def test_default_traffic_multiplier(
    service,
    level,
    expected_factor,
):

    assert service.get_multiplier(
        level
    ) == expected_factor


def test_string_traffic_level(service):

    assert service.get_multiplier(
        "heavy"
    ) == 1.5


def test_invalid_traffic_level(service):

    with pytest.raises(ValueError):

        service.get_multiplier("unknown")


@pytest.mark.parametrize(
    "multiplier",
    [0, -1, 0.5, float("nan"), float("inf")],
)
def test_invalid_traffic_multiplier(multiplier):

    with pytest.raises(ValueError):

        TrafficProfile(
            traffic_level=TrafficLevel.HEAVY,
            multiplier=multiplier,
            description="Invalid profile",
        )


def test_custom_traffic_multiplier():

    service = TrafficETAService(
        multiplier_overrides={
            TrafficLevel.HEAVY: 1.8,
        }
    )

    assert service.get_multiplier(
        TrafficLevel.HEAVY
    ) == 1.8


def test_default_configuration_unchanged():

    TrafficETAService(
        multiplier_overrides={
            TrafficLevel.HEAVY: 1.8,
        }
    )

    assert DEFAULT_TRAFFIC_PROFILES[
        TrafficLevel.HEAVY
    ].multiplier == 1.5


def test_all_traffic_profiles(service):

    profiles = service.list_profiles()

    assert len(profiles) == 4
    assert set(profiles) == set(TrafficLevel)


def test_read_only_profiles(service):

    profiles = service.list_profiles()

    with pytest.raises(TypeError):

        profiles[TrafficLevel.NORMAL] = (
            service.get_profile(
                TrafficLevel.SEVERE
            )
        )


# ==========================================================
# Traffic Duration Tests
# ==========================================================

@pytest.mark.parametrize(
    "level, expected_duration",
    [
        ("normal", 1200),
        ("moderate", 1500),
        ("heavy", 1800),
        ("severe", 2400),
    ],
)
def test_adjusted_duration(
    service,
    level,
    expected_duration,
):

    result = service.adjust_duration(
        base_duration_seconds=1200,
        traffic_level=level,
    )

    assert result.adjusted_duration_seconds == (
        expected_duration
    )


def test_traffic_delay(service):

    result = service.adjust_duration(
        base_duration_seconds=1200,
        traffic_level="heavy",
    )

    assert result.delay_seconds == 600


@pytest.mark.parametrize(
    "level",
    list(TrafficLevel),
)
def test_zero_duration(service, level):

    result = service.adjust_duration(
        base_duration_seconds=0,
        traffic_level=level,
    )

    assert result.adjusted_duration_seconds == 0
    assert result.delay_seconds == 0


@pytest.mark.parametrize(
    "duration",
    [-100, float("nan"), float("inf")],
)
def test_invalid_base_duration(service, duration):

    with pytest.raises(ValueError):

        service.adjust_duration(
            base_duration_seconds=duration,
            traffic_level="normal",
        )


def test_duration_overflow(service):

    with pytest.raises(ValueError):

        service.adjust_duration(
            base_duration_seconds=1e308,
            traffic_level="severe",
        )


# ==========================================================
# Double Adjustment Prevention
# ==========================================================

@pytest.mark.parametrize(
    "level",
    list(TrafficLevel),
)
def test_traffic_already_included(service, level):

    result = service.adjust_duration(
        base_duration_seconds=1200,
        traffic_level=level,
        traffic_already_included=True,
    )

    assert result.adjusted_duration_seconds == 1200
    assert result.traffic_factor == 1.0
    assert result.delay_seconds == 0


# ==========================================================
# ETA Engine Integration Tests
# ==========================================================

@pytest.mark.asyncio
@pytest.mark.parametrize(
    "level, factor",
    [
        ("normal", 1.0),
        ("moderate", 1.25),
        ("heavy", 1.5),
        ("severe", 2.0),
    ],
)
async def test_traffic_eta_integration(
    origin,
    destination,
    departure,
    level,
    factor,
):

    request = ETARequest(
        origin=origin,
        destination=destination,
        vehicle_type=VehicleType.CAR,
        traffic_level=level,
        departure_time=departure,
    )

    result = await ETAEngine().calculate(request)

    assert result.traffic_factor == factor

    assert result.duration_seconds == pytest.approx(
        result.base_duration_seconds * factor
    )

    assert result.duration_minutes == pytest.approx(
        result.duration_seconds / 60
    )

    assert result.traffic_level.value == level


@pytest.mark.asyncio
async def test_vehicle_and_traffic_integration(
    origin,
    destination,
):

    request = ETARequest(
        origin=origin,
        destination=destination,
        vehicle_type=VehicleType.BIKE,
        traffic_level=TrafficLevel.HEAVY,
    )

    result = await ETAEngine().calculate(request)

    expected_base = calculate_duration_seconds(
        result.distance_meters,
        35,
    )

    assert result.base_duration_seconds == (
        pytest.approx(expected_base)
    )

    assert result.duration_seconds == (
        pytest.approx(expected_base * 1.5)
    )


@pytest.mark.asyncio
async def test_provider_without_traffic(
    origin,
    destination,
):

    async def mock_resolver(request):

        return RouteETAResult(
            distance_meters=10000,
            duration_seconds=1200,
            provider=ETAProvider.OSRM,
            traffic_already_included=False,
        )

    engine = ETAEngine(
        route_resolver=mock_resolver
    )

    request = ETARequest(
        origin=origin,
        destination=destination,
        traffic_level="heavy",
    )

    result = await engine.calculate(request)

    assert result.base_duration_seconds == 1200
    assert result.duration_seconds == 1800
    assert result.traffic_factor == 1.5
    assert result.provider == ETAProvider.OSRM
    assert result.is_estimated is True


@pytest.mark.asyncio
async def test_traffic_aware_provider(
    origin,
    destination,
):

    async def mock_resolver(request):

        return RouteETAResult(
            distance_meters=10000,
            duration_seconds=1200,
            provider=ETAProvider.OSRM,
            traffic_already_included=True,
        )

    engine = ETAEngine(
        route_resolver=mock_resolver
    )

    request = ETARequest(
        origin=origin,
        destination=destination,
        traffic_level="severe",
    )

    result = await engine.calculate(request)

    assert result.duration_seconds == 1200
    assert result.traffic_factor == 1.0
    assert result.is_estimated is False


@pytest.mark.asyncio
async def test_adjusted_arrival_timestamp(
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
        route_resolver=mock_resolver
    )

    request = ETARequest(
        origin=origin,
        destination=destination,
        traffic_level="heavy",
        departure_time=departure,
    )

    result = await engine.calculate(request)

    assert result.estimated_arrival_time == (
        departure + timedelta(minutes=30)
    )


@pytest.mark.asyncio
async def test_custom_traffic_configuration(
    origin,
    destination,
):

    traffic_service = TrafficETAService(
        multiplier_overrides={
            TrafficLevel.HEAVY: 1.8,
        }
    )

    engine = ETAEngine(
        traffic_eta_service=traffic_service
    )

    request = ETARequest(
        origin=origin,
        destination=destination,
        traffic_level="heavy",
    )

    result = await engine.calculate(request)

    assert result.traffic_factor == 1.8

    assert result.duration_seconds == pytest.approx(
        result.base_duration_seconds * 1.8
    )


@pytest.mark.asyncio
async def test_cached_provider_traffic_adjustment(
    origin,
    destination,
):

    async def mock_resolver(request):

        return RouteETAResult(
            distance_meters=10000,
            duration_seconds=1200,
            provider=ETAProvider.ORS,
            cached=True,
        )

    engine = ETAEngine(
        route_resolver=mock_resolver
    )

    request = ETARequest(
        origin=origin,
        destination=destination,
        traffic_level="moderate",
    )

    result = await engine.calculate(request)

    assert result.cached is True
    assert result.duration_seconds == 1500


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "level",
    list(TrafficLevel),
)
async def test_zero_distance_with_traffic(
    origin,
    level,
):

    request = ETARequest(
        origin=origin,
        destination=origin,
        traffic_level=level,
    )

    result = await ETAEngine().calculate(request)

    assert result.distance_meters == 0
    assert result.duration_seconds == 0
    assert result.base_duration_seconds == 0
    assert result.is_estimated is False

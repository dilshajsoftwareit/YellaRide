
import math

import pytest

from app.schemas.eta import (
    ETACoordinate,
    DistanceRequest,
    DistanceType,
    ETAProvider,
)

from app.services.distance_engine import (
    DistanceEngine,
    RoadDistanceResult,
    RoutingUnavailableError,
    calculate_haversine_distance,
    estimate_road_distance,
    meters_to_kilometers,
    kilometers_to_meters,
    EARTH_RADIUS_METERS,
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
def engine():
    return DistanceEngine()


# ==========================================================
# Unit Conversion Tests
# ==========================================================

def test_meters_to_kilometers():
    assert meters_to_kilometers(5000) == 5.0


def test_kilometers_to_meters():
    assert kilometers_to_meters(5) == 5000.0


def test_zero_distance_conversion():
    assert meters_to_kilometers(0) == 0
    assert kilometers_to_meters(0) == 0


@pytest.mark.parametrize(
    "value",
    [-100, float("nan"), float("inf")],
)
def test_invalid_meter_conversion(value):
    with pytest.raises(ValueError):
        meters_to_kilometers(value)


@pytest.mark.parametrize(
    "value",
    [-1, float("nan"), float("inf")],
)
def test_invalid_kilometer_conversion(value):
    with pytest.raises(ValueError):
        kilometers_to_meters(value)


# ==========================================================
# Haversine Tests
# ==========================================================

def test_same_location(origin):
    distance = calculate_haversine_distance(
        origin,
        origin,
    )

    assert distance == 0


def test_positive_distance(origin, destination):
    distance = calculate_haversine_distance(
        origin,
        destination,
    )

    assert distance > 0


def test_distance_symmetry(origin, destination):
    forward = calculate_haversine_distance(
        origin,
        destination,
    )

    reverse = calculate_haversine_distance(
        destination,
        origin,
    )

    assert forward == pytest.approx(reverse)


def test_equator_distance():
    point_a = ETACoordinate(
        latitude=0,
        longitude=0,
    )

    point_b = ETACoordinate(
        latitude=0,
        longitude=1,
    )

    distance = calculate_haversine_distance(
        point_a,
        point_b,
    )

    assert distance == pytest.approx(
        111194.93,
        abs=1,
    )


def test_antipodal_distance():
    point_a = ETACoordinate(
        latitude=0,
        longitude=0,
    )

    point_b = ETACoordinate(
        latitude=0,
        longitude=180,
    )

    distance = calculate_haversine_distance(
        point_a,
        point_b,
    )

    expected = math.pi * EARTH_RADIUS_METERS

    assert distance == pytest.approx(expected)


def test_international_date_line():
    point_a = ETACoordinate(
        latitude=0,
        longitude=179.9,
    )

    point_b = ETACoordinate(
        latitude=0,
        longitude=-179.9,
    )

    distance = calculate_haversine_distance(
        point_a,
        point_b,
    )

    assert distance == pytest.approx(
        22238.99,
        abs=1,
    )


def test_polar_coordinates():
    point_a = ETACoordinate(
        latitude=90,
        longitude=0,
    )

    point_b = ETACoordinate(
        latitude=90,
        longitude=180,
    )

    distance = calculate_haversine_distance(
        point_a,
        point_b,
    )

    assert distance == pytest.approx(
        0,
        abs=0.001,
    )


# ==========================================================
# Estimated Road Distance Tests
# ==========================================================

def test_default_road_distance_factor():
    distance = estimate_road_distance(5000)

    assert distance == pytest.approx(6500)


def test_custom_road_distance_factor():
    distance = estimate_road_distance(
        5000,
        factor=1.5,
    )

    assert distance == pytest.approx(7500)


def test_zero_estimated_distance():
    assert estimate_road_distance(0) == 0


@pytest.mark.parametrize(
    "factor",
    [0, -1, 0.9, float("nan"), float("inf")],
)
def test_invalid_road_distance_factor(factor):
    with pytest.raises(ValueError):
        estimate_road_distance(
            5000,
            factor=factor,
        )


def test_negative_aerial_distance():
    with pytest.raises(ValueError):
        estimate_road_distance(-100)


def test_invalid_engine_configuration():
    with pytest.raises(ValueError):
        DistanceEngine(
            road_distance_factor=0.5,
        )


# ==========================================================
# Aerial Distance Engine Tests
# ==========================================================

def test_aerial_distance_response(
    engine,
    origin,
    destination,
):
    request = DistanceRequest(
        origin=origin,
        destination=destination,
        distance_type="aerial",
    )

    result = engine.calculate_aerial_distance(
        request
    )

    assert result.distance_meters > 0
    assert result.distance_type == DistanceType.AERIAL
    assert result.provider is None
    assert result.is_estimated is False


def test_distance_unit_consistency(
    engine,
    origin,
    destination,
):
    request = DistanceRequest(
        origin=origin,
        destination=destination,
        distance_type="aerial",
    )

    result = engine.calculate_aerial_distance(
        request
    )

    assert result.distance_km == pytest.approx(
        result.distance_meters / 1000
    )


# ==========================================================
# Road Distance Engine Tests
# ==========================================================

@pytest.mark.asyncio
async def test_successful_road_distance(
    origin,
    destination,
):
    async def mock_resolver(request):
        return RoadDistanceResult(
            distance_meters=12500,
            provider=ETAProvider.OSRM,
        )

    engine = DistanceEngine(
        road_resolver=mock_resolver,
    )

    request = DistanceRequest(
        origin=origin,
        destination=destination,
        distance_type="road",
    )

    result = await engine.calculate(request)

    assert result.distance_meters == 12500
    assert result.distance_km == 12.5
    assert result.provider == ETAProvider.OSRM
    assert result.is_estimated is False


@pytest.mark.asyncio
async def test_cached_road_distance(
    origin,
    destination,
):
    async def mock_resolver(request):
        return RoadDistanceResult(
            distance_meters=12000,
            provider=ETAProvider.OSRM,
            cached=True,
        )

    engine = DistanceEngine(
        road_resolver=mock_resolver,
    )

    result = await engine.calculate(
        DistanceRequest(
            origin=origin,
            destination=destination,
        )
    )

    assert result.cached is True


@pytest.mark.asyncio
async def test_secondary_provider(
    origin,
    destination,
):
    async def mock_resolver(request):
        return RoadDistanceResult(
            distance_meters=12000,
            provider=ETAProvider.ORS,
        )

    engine = DistanceEngine(
        road_resolver=mock_resolver,
    )

    result = await engine.calculate(
        DistanceRequest(
            origin=origin,
            destination=destination,
        )
    )

    assert result.provider == ETAProvider.ORS


@pytest.mark.asyncio
async def test_road_distance_fallback(
    origin,
    destination,
):
    async def unavailable_resolver(request):
        raise RoutingUnavailableError(
            "Provider unavailable"
        )

    engine = DistanceEngine(
        road_resolver=unavailable_resolver,
    )

    request = DistanceRequest(
        origin=origin,
        destination=destination,
    )

    result = await engine.calculate(request)

    aerial = calculate_haversine_distance(
        origin,
        destination,
    )

    assert result.provider == ETAProvider.FALLBACK
    assert result.is_estimated is True

    assert result.distance_meters == pytest.approx(
        aerial * 1.3
    )


@pytest.mark.asyncio
async def test_missing_road_resolver(
    engine,
    origin,
    destination,
):
    result = await engine.calculate(
        DistanceRequest(
            origin=origin,
            destination=destination,
        )
    )

    assert result.provider == ETAProvider.FALLBACK
    assert result.is_estimated is True


@pytest.mark.asyncio
async def test_fallback_disabled(
    origin,
    destination,
):
    engine = DistanceEngine(
        allow_fallback=False,
    )

    with pytest.raises(RoutingUnavailableError):
        await engine.calculate(
            DistanceRequest(
                origin=origin,
                destination=destination,
            )
        )


@pytest.mark.asyncio
async def test_zero_road_distance(origin):
    async def unexpected_resolver(request):
        pytest.fail("Provider should not be called")

    engine = DistanceEngine(
        road_resolver=unexpected_resolver,
    )

    result = await engine.calculate(
        DistanceRequest(
            origin=origin,
            destination=origin,
        )
    )

    assert result.distance_meters == 0
    assert result.distance_km == 0


@pytest.mark.asyncio
async def test_invalid_provider_distance(
    origin,
    destination,
):
    async def mock_resolver(request):
        return RoadDistanceResult(
            distance_meters=-500,
            provider=ETAProvider.OSRM,
        )

    engine = DistanceEngine(
        road_resolver=mock_resolver,
    )

    result = await engine.calculate(
        DistanceRequest(
            origin=origin,
            destination=destination,
        )
    )

    assert result.provider == ETAProvider.FALLBACK
    assert result.is_estimated is True


@pytest.mark.asyncio
async def test_aerial_dispatch(
    engine,
    origin,
    destination,
):
    result = await engine.calculate(
        DistanceRequest(
            origin=origin,
            destination=destination,
            distance_type="aerial",
        )
    )

    assert result.distance_type == DistanceType.AERIAL


@pytest.mark.asyncio
async def test_unexpected_error_not_hidden(
    origin,
    destination,
):
    async def broken_resolver(request):
        raise RuntimeError("Unexpected coding error")

    engine = DistanceEngine(
        road_resolver=broken_resolver,
    )

    with pytest.raises(RuntimeError):
        await engine.calculate(
            DistanceRequest(
                origin=origin,
                destination=destination,
            )
        )


@pytest.mark.asyncio
async def test_provider_estimated_result(
    origin,
    destination,
):
    async def mock_resolver(request):
        return RoadDistanceResult(
            distance_meters=12000,
            provider=ETAProvider.FALLBACK,
        )

    engine = DistanceEngine(
        road_resolver=mock_resolver,
    )

    result = await engine.calculate(
        DistanceRequest(
            origin=origin,
            destination=destination,
        )
    )

    assert result.is_estimated is True

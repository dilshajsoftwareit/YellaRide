
import asyncio

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from app.core.exceptions import (
    ProviderUnavailableError,
    RouteNotFoundError,
)

from app.schemas.route import RouteResponse

from app.schemas.eta import (
    ETACoordinate,
    ETARequest,
    DistanceRequest,
    ETAProvider,
)

from app.services.production_routing import (
    ProductionRoutingAdapter,
)

from app.services.distance_engine import (
    RoutingUnavailableError,
)

from app.services.eta_engine import (
    ETAUnavailableError,
)

from app.services.eta_factory import (
    create_production_eta_engine,
    create_production_distance_engine,
)

A = ETACoordinate(
    latitude=17.7333,
    longitude=83.3194,
)

B = ETACoordinate(
    latitude=17.7145,
    longitude=83.3237,
)

def make_response(
    provider="osrm",
    distance=5.25,
    duration=12.5,
    traffic_aware=False,
):

    return RouteResponse(
        provider=provider,
        distance_km=distance,
        eta_minutes=duration,
        geometry={},
        traffic_aware=traffic_aware,
    )

@pytest.fixture
def mock_service():

    return SimpleNamespace(
        calculate_route=AsyncMock(
            return_value=make_response()
        )
    )

@pytest.fixture
def adapter(mock_service):

    return ProductionRoutingAdapter(
        service=mock_service
    )

# ==========================================================
# TC01 - Coordinate Mapping
# ==========================================================

def test_coordinate_mapping(adapter):

    request = adapter.build_route_request(
        A,
        B,
    )

    assert request.pickup.latitude == A.latitude

    assert request.pickup.longitude == A.longitude

    assert request.destination.latitude == B.latitude

    assert request.destination.longitude == B.longitude

# ==========================================================
# TC02 - OSRM ETA Conversion
# ==========================================================

def test_osrm_eta_conversion(adapter):

    result = asyncio.run(
        adapter.resolve_eta(
            ETARequest(
                origin=A,
                destination=B,
            )
        )
    )

    assert result.distance_meters == pytest.approx(
        5250
    )

    assert result.duration_seconds == pytest.approx(
        750
    )

    assert result.provider == ETAProvider.OSRM

    assert result.cached is False

# ==========================================================
# TC03 - ORS ETA Conversion
# ==========================================================

def test_ors_eta_conversion(
    adapter,
    mock_service,
):

    mock_service.calculate_route.return_value = (
        make_response(provider="ors")
    )

    result = asyncio.run(
        adapter.resolve_eta(
            ETARequest(
                origin=A,
                destination=B,
            )
        )
    )

    assert result.provider == ETAProvider.ORS

    assert result.distance_meters == pytest.approx(
        5250
    )

    assert result.duration_seconds == pytest.approx(
        750
    )

# ==========================================================
# TC04 - Road Distance Conversion
# ==========================================================

def test_road_distance_conversion(adapter):

    result = asyncio.run(
        adapter.resolve_distance(
            DistanceRequest(
                origin=A,
                destination=B,
            )
        )
    )

    assert result.distance_meters == pytest.approx(
        5250
    )

    assert result.provider == ETAProvider.OSRM

# ==========================================================
# TC05 - Traffic Metadata
# ==========================================================

@pytest.mark.parametrize(
    "traffic_aware",
    [True, False],
)
def test_traffic_metadata(
    adapter,
    mock_service,
    traffic_aware,
):

    mock_service.calculate_route.return_value = (
        make_response(
            traffic_aware=traffic_aware
        )
    )

    result = asyncio.run(
        adapter.resolve_eta(
            ETARequest(
                origin=A,
                destination=B,
            )
        )
    )

    assert (
        result.traffic_already_included
        is traffic_aware
    )

# ==========================================================
# TC06 - Invalid Provider
# ==========================================================

def test_invalid_provider(
    adapter,
    mock_service,
):

    mock_service.calculate_route.return_value = (
        make_response(provider="unknown")
    )

    with pytest.raises(
        RoutingUnavailableError
    ):

        asyncio.run(
            adapter.resolve_eta(
                ETARequest(
                    origin=A,
                    destination=B,
                )
            )
        )

# ==========================================================
# TC07 - Invalid Distance
# ==========================================================

@pytest.mark.parametrize(
    "distance",
    [-1, float("inf"), float("nan")],
)
def test_invalid_distance(
    adapter,
    distance,
):

    response = make_response(
        distance=distance
    )

    with pytest.raises(
        RoutingUnavailableError
    ):

        adapter.validate_response(response)

# ==========================================================
# TC08 - Invalid Duration
# ==========================================================

@pytest.mark.parametrize(
    "duration",
    [-1, float("inf"), float("nan")],
)
def test_invalid_duration(
    adapter,
    duration,
):

    response = make_response(
        duration=duration
    )

    with pytest.raises(
        RoutingUnavailableError
    ):

        adapter.validate_response(response)

# ==========================================================
# TC09 - Provider Unavailable
# ==========================================================

def test_provider_unavailable(
    adapter,
    mock_service,
):

    mock_service.calculate_route.side_effect = (
        ProviderUnavailableError(
            "All providers unavailable"
        )
    )

    with pytest.raises(
        RoutingUnavailableError
    ):

        asyncio.run(
            adapter.resolve_eta(
                ETARequest(
                    origin=A,
                    destination=B,
                )
            )
        )

# ==========================================================
# TC10 - Route Not Found
# ==========================================================

def test_route_not_found(
    adapter,
    mock_service,
):

    mock_service.calculate_route.side_effect = (
        RouteNotFoundError(
            "No route"
        )
    )

    with pytest.raises(
        RoutingUnavailableError
    ):

        asyncio.run(
            adapter.resolve_eta(
                ETARequest(
                    origin=A,
                    destination=B,
                )
            )
        )

# ==========================================================
# TC11 - Production ETA Factory
# ==========================================================

def test_production_eta_factory(mock_service):

    engine = create_production_eta_engine(
        routing_service_instance=mock_service
    )

    result = asyncio.run(
        engine.calculate(
            ETARequest(
                origin=A,
                destination=B,
            )
        )
    )

    assert result.provider == ETAProvider.OSRM

    assert result.distance_meters == pytest.approx(
        5250
    )

    assert result.base_duration_seconds == (
        pytest.approx(750)
    )

    assert engine.allow_fallback is False

# ==========================================================
# TC12 - Production Distance Factory
# ==========================================================

def test_production_distance_factory(
    mock_service,
):

    engine = create_production_distance_engine(
        routing_service_instance=mock_service
    )

    result = asyncio.run(
        engine.calculate(
            DistanceRequest(
                origin=A,
                destination=B,
            )
        )
    )

    assert result.distance_meters == pytest.approx(
        5250
    )

    assert result.provider == ETAProvider.OSRM

# ==========================================================
# TC13 - Strict Routing Failure
# ==========================================================

def test_strict_routing_failure(
    mock_service,
):

    mock_service.calculate_route.side_effect = (
        ProviderUnavailableError(
            "Provider unavailable"
        )
    )

    engine = create_production_eta_engine(
        allow_fallback=False,
        routing_service_instance=mock_service,
    )

    with pytest.raises(
        ETAUnavailableError
    ):

        asyncio.run(
            engine.calculate(
                ETARequest(
                    origin=A,
                    destination=B,
                )
            )
        )

# ==========================================================
# TC14 - Estimated Fallback
# ==========================================================

def test_estimated_fallback(
    mock_service,
):

    mock_service.calculate_route.side_effect = (
        ProviderUnavailableError(
            "Provider unavailable"
        )
    )

    engine = create_production_eta_engine(
        allow_fallback=True,
        routing_service_instance=mock_service,
    )

    result = asyncio.run(
        engine.calculate(
            ETARequest(
                origin=A,
                destination=B,
            )
        )
    )

    assert result.provider == ETAProvider.FALLBACK

    assert result.is_estimated is True

    assert result.distance_meters > 0

    assert result.duration_seconds > 0
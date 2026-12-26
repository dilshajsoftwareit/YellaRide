
import asyncio

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from fastapi.testclient import TestClient

from app.main import app

from app.api import eta as eta_api

from app.core.exceptions import (
    ProviderUnavailableError,
)

from app.schemas.route import RouteResponse

from app.services.eta_factory import (
    create_production_eta_engine,
    create_production_distance_engine,
)


# ==========================================================
# Test Configuration
# ==========================================================

PREFIX = "/api/v1/eta"

A = {
    "latitude": 17.6868,
    "longitude": 83.2185,
}

B = {
    "latitude": 17.7200,
    "longitude": 83.3000,
}

C = {
    "latitude": 17.7500,
    "longitude": 83.3300,
}

DEPARTURE = "2026-12-25T09:00:00Z"


BASE = {
    "origin": A,
    "destination": B,
    "vehicle_type": "car",
    "traffic_level": "normal",
    "departure_time": DEPARTURE,
}


PICKUP = {
    "driver_id": "DRV001",
    "driver_location": A,
    "pickup_location": B,
    "departure_time": DEPARTURE,
}


DESTINATION = {
    **BASE,
    "trip_id": "TRIP001",
    "journey_stage": "pre_trip",
}


MATRIX = {
    "origins": [
        {
            "origin_id": "O1",
            "location": A,
        }
    ],
    "destinations": [
        {
            "destination_id": "D1",
            "location": B,
        },
        {
            "destination_id": "D2",
            "location": C,
        },
    ],
    "departure_time": DEPARTURE,
}


MULTI_STOP = {
    "waypoints": [A, B, C],
    "stop_duration_seconds": 180,
    "departure_time": DEPARTURE,
}


DISTANCE = {
    "origin": A,
    "destination": B,
    "distance_type": "road",
}


# ==========================================================
# Simulated Provider Response
# ==========================================================

def make_route_response(provider="osrm"):

    return RouteResponse(
        provider=provider,
        distance_km=5.0,
        eta_minutes=10.0,
        geometry={},
        traffic_aware=False,
    )


# ==========================================================
# Test Fixture
# ==========================================================

@pytest.fixture
def api_client(monkeypatch):

    service = SimpleNamespace(
        calculate_route=AsyncMock(
            return_value=make_route_response()
        )
    )

    def test_eta_factory(
        allow_fallback=False,
    ):

        return create_production_eta_engine(
            allow_fallback=allow_fallback,
            routing_service_instance=service,
        )

    def test_distance_factory(
        allow_fallback=False,
    ):

        return create_production_distance_engine(
            allow_fallback=allow_fallback,
            routing_service_instance=service,
        )

    monkeypatch.setattr(
        eta_api,
        "create_production_eta_engine",
        test_eta_factory,
    )

    monkeypatch.setattr(
        eta_api,
        "create_production_distance_engine",
        test_distance_factory,
    )

    with TestClient(app) as client:

        yield client, service


# ==========================================================
# API Registration
# ==========================================================

def test_api_registration(api_client):

    client, _ = api_client

    paths = client.get(
        "/openapi.json"
    ).json()["paths"]

    for endpoint in [
        "distance",
        "calculate",
        "pickup",
        "destination",
        "matrix",
        "multi-stop",
    ]:

        assert "post" in paths[
            f"{PREFIX}/{endpoint}"
        ]

    assert client.get(
        "/health"
    ).status_code == 200


# ==========================================================
# Distance API
# ==========================================================

@pytest.mark.parametrize(
    "distance_type",
    ["aerial", "road"],
)
def test_distance_api(
    api_client,
    distance_type,
):

    client, service = api_client

    response = client.post(
        f"{PREFIX}/distance",
        json={
            **DISTANCE,
            "distance_type": distance_type,
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert data["distance_type"] == distance_type

    assert data["distance_meters"] > 0

    if distance_type == "road":

        assert data["distance_meters"] == 5000

        assert data["provider"] == "osrm"

    else:

        assert service.calculate_route.await_count == 0


# ==========================================================
# General ETA API
# ==========================================================

def test_calculate_eta(api_client):

    client, _ = api_client

    response = client.post(
        f"{PREFIX}/calculate",
        json=BASE,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["distance_meters"] == 5000

    assert data["duration_seconds"] == 600

    assert data["duration_minutes"] == 10

    assert data["provider"] == "osrm"

    assert data["is_estimated"] is False


def test_heavy_traffic_eta(api_client):

    client, _ = api_client

    response = client.post(
        f"{PREFIX}/calculate",
        json={
            **BASE,
            "traffic_level": "heavy",
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert data["traffic_factor"] == 1.5

    assert data["duration_seconds"] == 900


# ==========================================================
# Pickup ETA API
# ==========================================================

def test_pickup_eta(api_client):

    client, _ = api_client

    response = client.post(
        f"{PREFIX}/pickup",
        json=PICKUP,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["driver_id"] == "DRV001"

    assert data["duration_seconds"] == 600


# ==========================================================
# Destination ETA API
# ==========================================================

def test_destination_eta(api_client):

    client, _ = api_client

    response = client.post(
        f"{PREFIX}/destination",
        json=DESTINATION,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["trip_id"] == "TRIP001"

    assert data["duration_seconds"] == 600

    assert data["journey_stage"] == "pre_trip"


# ==========================================================
# Distance Matrix API
# ==========================================================

def test_distance_matrix(api_client):

    client, _ = api_client

    response = client.post(
        f"{PREFIX}/matrix",
        json=MATRIX,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total_pairs"] == 2

    assert data["successful_pairs"] == 2

    assert data["failed_pairs"] == 0

    assert len(data["matrix"][0]) == 2


# ==========================================================
# Multi-Stop ETA API
# ==========================================================

def test_multi_stop_eta(api_client):

    client, _ = api_client

    response = client.post(
        f"{PREFIX}/multi-stop",
        json=MULTI_STOP,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total_legs"] == 2

    assert data["total_stops"] == 1

    assert data["total_distance_meters"] == 10000

    assert data["total_travel_duration_seconds"] == 1200

    assert data["total_stop_duration_seconds"] == 180

    assert data["total_duration_seconds"] == 1380

    assert data["total_duration_minutes"] == 23

    assert data["legs"][-1]["stop_duration_seconds"] == 0


# ==========================================================
# ORS Provider Metadata
# ==========================================================

def test_ors_provider(api_client):

    client, service = api_client

    service.calculate_route.return_value = (
        make_route_response("ors")
    )

    response = client.post(
        f"{PREFIX}/calculate",
        json=BASE,
    )

    assert response.status_code == 200

    assert response.json()["provider"] == "ors"


# ==========================================================
# Request Validation
# ==========================================================

@pytest.mark.parametrize(
    "endpoint,payload",
    [
        (
            "calculate",
            {
                **BASE,
                "origin": {
                    "latitude": 100,
                    "longitude": 83,
                },
            },
        ),
        (
            "calculate",
            {
                **BASE,
                "vehicle_type": "invalid",
            },
        ),
        (
            "multi-stop",
            {
                "waypoints": [A],
            },
        ),
        (
            "multi-stop",
            {
                **MULTI_STOP,
                "stop_duration_seconds": -60,
            },
        ),
        (
            "matrix",
            {
                **MATRIX,
                "origins": [],
            },
        ),
    ],
)
def test_invalid_request(
    api_client,
    endpoint,
    payload,
):

    client, service = api_client

    response = client.post(
        f"{PREFIX}/{endpoint}",
        json=payload,
    )

    assert response.status_code == 422

    assert service.calculate_route.await_count == 0


# ==========================================================
# Timezone Validation
# ==========================================================

@pytest.mark.parametrize(
    "endpoint,payload",
    [
        ("calculate", BASE),
        ("pickup", PICKUP),
        ("destination", DESTINATION),
        ("matrix", MATRIX),
        ("multi-stop", MULTI_STOP),
    ],
)
def test_timezone_validation(
    api_client,
    endpoint,
    payload,
):

    client, service = api_client

    response = client.post(
        f"{PREFIX}/{endpoint}",
        json={
            **payload,
            "departure_time": "2026-12-25T09:00:00",
        },
    )

    assert response.status_code == 422

    assert service.calculate_route.await_count == 0


# ==========================================================
# Matrix Request Limit
# ==========================================================

def test_matrix_pair_limit(api_client):

    client, service = api_client

    payload = {
        "origins": [
            {
                "origin_id": f"O{i}",
                "location": A,
            }
            for i in range(6)
        ],
        "destinations": [
            {
                "destination_id": f"D{i}",
                "location": B,
            }
            for i in range(5)
        ],
    }

    response = client.post(
        f"{PREFIX}/matrix",
        json=payload,
    )

    assert response.status_code == 422

    assert service.calculate_route.await_count == 0


# ==========================================================
# Strict Provider Failure
# ==========================================================

@pytest.mark.parametrize(
    "endpoint,payload",
    [
        ("distance", DISTANCE),
        ("calculate", BASE),
        ("pickup", PICKUP),
        ("destination", DESTINATION),
        ("multi-stop", MULTI_STOP),
    ],
)
def test_strict_provider_failure(
    api_client,
    endpoint,
    payload,
):

    client, service = api_client

    service.calculate_route.side_effect = (
        ProviderUnavailableError(
            "Simulated provider outage"
        )
    )

    response = client.post(
        f"{PREFIX}/{endpoint}",
        json=payload,
    )

    assert response.status_code == 503


# ==========================================================
# Partial Matrix Failure
# ==========================================================

def test_partial_matrix_failure(api_client):

    client, service = api_client

    async def partial_resolver(request):

        if (
            request.destination.latitude
            == C["latitude"]
        ):

            raise ProviderUnavailableError(
                "Destination unavailable"
            )

        return make_route_response()

    service.calculate_route.side_effect = (
        partial_resolver
    )

    response = client.post(
        f"{PREFIX}/matrix",
        json=MATRIX,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["successful_pairs"] == 1

    assert data["failed_pairs"] == 1

    assert data["matrix"][0][1]["status"] == "failed"

    assert data["matrix"][0][1]["eta"] is None


# ==========================================================
# Complete Matrix Failure
# ==========================================================

def test_all_matrix_pairs_fail(api_client):

    client, service = api_client

    service.calculate_route.side_effect = (
        ProviderUnavailableError(
            "All providers unavailable"
        )
    )

    response = client.post(
        f"{PREFIX}/matrix",
        json=MATRIX,
    )

    assert response.status_code == 200

    assert response.json()["successful_pairs"] == 0

    assert response.json()["failed_pairs"] == 2


# ==========================================================
# Estimated Fallback
# ==========================================================

@pytest.mark.parametrize(
    "endpoint,payload",
    [
        ("calculate", BASE),
        ("distance", DISTANCE),
    ],
)
def test_estimated_fallback(
    api_client,
    endpoint,
    payload,
):

    client, service = api_client

    service.calculate_route.side_effect = (
        ProviderUnavailableError(
            "Simulated provider outage"
        )
    )

    response = client.post(
        f"{PREFIX}/{endpoint}",
        params={
            "allow_estimated_fallback": "true",
        },
        json=payload,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["provider"] == "fallback"

    assert data["is_estimated"] is True

    assert data["distance_meters"] > 0


# ==========================================================
# Request Timeout
# ==========================================================

def test_request_timeout(
    api_client,
    monkeypatch,
):

    client, service = api_client

    async def slow_provider(request):

        await asyncio.sleep(0.1)

        return make_route_response()

    service.calculate_route.side_effect = (
        slow_provider
    )

    monkeypatch.setattr(
        eta_api,
        "REQUEST_TIMEOUT_SECONDS",
        0.001,
    )

    response = client.post(
        f"{PREFIX}/calculate",
        json=BASE,
    )

    assert response.status_code == 504

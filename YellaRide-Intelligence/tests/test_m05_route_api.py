from copy import deepcopy

import pytest

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.route_optimization.api_router import router

from app.route_optimization.factory import (
    create_route_optimization_service,
)

from app.route_optimization.models import (
    RouteCandidate,
)


class MockProvider:

    name = "mock"

    async def get_routes(self, request):

        return [
            RouteCandidate(
                route_id="fastest",
                distance_meters=8500,
                duration_seconds=1000,
                provider=self.name,
                geometry=[
                    request.origin,
                    request.destination,
                ],
            ),
            RouteCandidate(
                route_id="shortest",
                distance_meters=7000,
                duration_seconds=1300,
                provider=self.name,
                geometry=[
                    request.origin,
                    request.destination,
                ],
            ),
        ]


@pytest.fixture
def app():

    application = FastAPI()

    application.state.route_optimization_service = (
        create_route_optimization_service(
            primary_provider=MockProvider()
        )
    )

    application.include_router(router)

    return application


@pytest.fixture
def client(app):

    with TestClient(app) as test_client:

        yield test_client


@pytest.fixture
def payload():

    return {
        "origin": {
            "latitude": 17.6868,
            "longitude": 83.2185,
        },
        "destination": {
            "latitude": 17.7750,
            "longitude": 83.3500,
        },
        "preference": "balanced",
        "alternatives": 3,
    }


def test_optimize_success(client, payload):

    response = client.post(
        "/api/v1/routes/optimize",
        json=payload,
    )

    assert response.status_code == 200
    assert response.json()["total_routes"] == 2


def test_fastest_preference(client, payload):

    payload["preference"] = "fastest"

    response = client.post(
        "/api/v1/routes/optimize",
        json=payload,
    )

    assert response.status_code == 200

    assert (
        response.json()["selected_route"]["route_id"]
        == "fastest"
    )


def test_shortest_preference(client, payload):

    payload["preference"] = "shortest"

    response = client.post(
        "/api/v1/routes/optimize",
        json=payload,
    )

    assert response.status_code == 200

    assert (
        response.json()["selected_route"]["route_id"]
        == "shortest"
    )


def test_alternatives(client, payload):

    response = client.post(
        "/api/v1/routes/alternatives",
        json=payload,
    )

    assert response.status_code == 200
    assert len(response.json()["routes"]) == 2


def test_invalid_latitude(client, payload):

    payload["origin"]["latitude"] = 100

    response = client.post(
        "/api/v1/routes/optimize",
        json=payload,
    )

    assert response.status_code == 422


def test_invalid_longitude(client, payload):

    payload["origin"]["longitude"] = 200

    response = client.post(
        "/api/v1/routes/optimize",
        json=payload,
    )

    assert response.status_code == 422


def test_invalid_preference(client, payload):

    payload["preference"] = "invalid"

    response = client.post(
        "/api/v1/routes/optimize",
        json=payload,
    )

    assert response.status_code == 422


def test_invalid_alternatives(client, payload):

    payload["alternatives"] = 10

    response = client.post(
        "/api/v1/routes/optimize",
        json=payload,
    )

    assert response.status_code == 422


def test_same_coordinates(client, payload):

    payload["destination"] = deepcopy(
        payload["origin"]
    )

    response = client.post(
        "/api/v1/routes/optimize",
        json=payload,
    )

    assert response.status_code == 422


def test_missing_origin(client, payload):

    del payload["origin"]

    response = client.post(
        "/api/v1/routes/optimize",
        json=payload,
    )

    assert response.status_code == 422


def test_cache_statistics(client, payload):

    client.post(
        "/api/v1/routes/optimize",
        json=payload,
    )

    client.post(
        "/api/v1/routes/optimize",
        json=payload,
    )

    response = client.get(
        "/api/v1/routes/cache/stats"
    )

    assert response.status_code == 200

    assert (
        response.json()["statistics"]["hits"]
        == 1
    )


def test_health_endpoint(client):

    response = client.get(
        "/api/v1/routes/health"
    )

    assert response.status_code == 200

    assert (
        response.json()["status"]
        == "initialized"
    )


def test_uninitialized_service():

    application = FastAPI()

    application.include_router(router)

    with TestClient(application) as client:

        response = client.get(
            "/api/v1/routes/health"
        )

        assert response.status_code == 503


def test_rerouting_evaluation(client):

    payload = {
        "current_location": {
            "latitude": 17.685,
            "longitude": 83.22,
        },
        "active_route": {
            "route_id": "route_1",
            "provider": "mock",
            "distance_meters": 5000,
            "duration_seconds": 1200,
            "geometry": [
                {
                    "latitude": 17.68,
                    "longitude": 83.21,
                },
                {
                    "latitude": 17.70,
                    "longitude": 83.21,
                },
            ],
        },
        "gps_accuracy_meters": 10,
        "seconds_since_last_reroute": 60,
    }

    response = client.post(
        "/api/v1/routes/reroute/evaluate",
        json=payload,
    )

    assert response.status_code == 200

    assert (
        response.json()["should_reroute"]
        is True
    )


def test_no_route(app, client, payload):

    class EmptyProvider:

        name = "empty"

        async def get_routes(self, request):
            return []

    app.state.route_optimization_service = (
        create_route_optimization_service(
            primary_provider=EmptyProvider()
        )
    )

    response = client.post(
        "/api/v1/routes/optimize",
        json=payload,
    )

    assert response.status_code == 404


def test_provider_failure(app, client, payload):

    class FailedProvider:

        name = "failed"

        async def get_routes(self, request):

            raise RuntimeError(
                "Provider unavailable"
            )

    app.state.route_optimization_service = (
        create_route_optimization_service(
            primary_provider=FailedProvider()
        )
    )

    response = client.post(
        "/api/v1/routes/optimize",
        json=payload,
    )

    assert response.status_code == 503
    
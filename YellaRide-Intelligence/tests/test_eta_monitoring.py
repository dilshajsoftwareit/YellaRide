import asyncio
import json
import logging

from importlib import import_module

import httpx
import pytest

from app.main import app
from app.core.config import settings

from app.core import eta_monitoring as monitoring

from app.core.exceptions import (
    ProviderUnavailableError,
)

from app.providers.factory import (
    ProviderFactory,
)

from app.schemas.route import RouteResponse

from app.services.usage_tracker import UsageTracker


# ==========================================================
# Test Configuration
# ==========================================================

PREFIX = "/api/v1/eta"

METRICS_PATH = "/internal/eta/metrics"

TEST_TOKEN = "test-token-" + ("a" * 32)

ORIGIN = {
    "latitude": 17.7333,
    "longitude": 83.3194,
}

DESTINATION = {
    "latitude": 17.7145,
    "longitude": 83.3237,
}

INTERMEDIATE = {
    "latitude": 17.7255,
    "longitude": 83.3068,
}

BASE_PAYLOAD = {
    "origin": ORIGIN,
    "destination": DESTINATION,
    "vehicle_type": "car",
    "traffic_level": "normal",
}


# ==========================================================
# Simulated Routing Provider
# ==========================================================

class FakeProvider:

    def __init__(
        self,
        name,
        fail=False,
    ):

        self.name = name
        self.fail = fail

    async def calculate_route(
        self,
        request,
    ):

        await asyncio.sleep(0.001)

        if self.fail:

            raise ProviderUnavailableError(
                "Simulated routing provider outage"
            )

        return RouteResponse(

            provider=self.name,

            distance_km=5.0,

            eta_minutes=10.0,

            geometry={},

            traffic_aware=False,

        )


# ==========================================================
# Install Fake Providers
# ==========================================================

def install_fake_providers(
    monkeypatch,
    osrm_fail=False,
    ors_fail=False,
):

    providers = {

        "osrm": FakeProvider(
            "osrm",
            osrm_fail,
        ),

        "ors": FakeProvider(
            "ors",
            ors_fail,
        ),

    }

    monkeypatch.setattr(

        ProviderFactory,

        "get_provider",

        staticmethod(
            lambda name: providers[name]
        ),

    )


# ==========================================================
# Reset Monitoring Before Every Test
# ==========================================================

@pytest.fixture(autouse=True)
def configure_monitoring(monkeypatch):

    monkeypatch.setattr(
        monitoring,
        "metrics",
        monitoring.ETAMetrics(),
    )

    monkeypatch.setattr(
        monitoring,
        "SLOW_REQUEST_MS",
        1500,
    )

    monkeypatch.setenv(
        "ETA_METRICS_TOKEN",
        TEST_TOKEN,
    )

    monkeypatch.setattr(
        settings,
        "PRIMARY_PROVIDER",
        "osrm",
    )

    monkeypatch.setattr(
        settings,
        "FALLBACK_PROVIDER",
        "ors",
    )

    monkeypatch.setattr(
        settings,
        "MAX_RETRIES",
        0,
    )

    monkeypatch.setattr(
        settings,
        "ORS_API_KEY",
        "fake-test-key",
    )

    # Isolate the existing usage tracker.

    routing_module = import_module(
        "app.services.routing_service"
    )

    monkeypatch.setattr(
        routing_module,
        "usage_tracker",
        UsageTracker(),
    )

    install_fake_providers(monkeypatch)

    # Prevent accidental external HTTPX requests.

    async def reject_network(
        self,
        request,
    ):

        raise AssertionError(
            "External HTTP request is not allowed "
            "during monitoring tests"
        )

    monkeypatch.setattr(
        httpx.AsyncHTTPTransport,
        "handle_async_request",
        reject_network,
    )


# ==========================================================
# HTTPX Test Client
# ==========================================================

def build_client():

    return httpx.AsyncClient(

        transport=httpx.ASGITransport(
            app=app,
        ),

        base_url="http://testserver",

    )


# ==========================================================
# Retrieve Endpoint Metrics
# ==========================================================

def endpoint_metrics(name):

    return monitoring.metrics.snapshot()[
        "endpoints"
    ][PREFIX + "/" + name]


# ==========================================================
# Test 1: Request ID
# ==========================================================

@pytest.mark.asyncio
async def test_request_id():

    async with build_client() as client:

        response = await client.post(
            PREFIX + "/calculate",
            json=BASE_PAYLOAD,
        )

    assert response.status_code == 200

    request_id = response.headers[
        "X-Request-ID"
    ]

    assert len(request_id) == 32

    assert int(request_id, 16) >= 0


# ==========================================================
# Test 2: Response-Time Header
# ==========================================================

@pytest.mark.asyncio
async def test_response_time_header():

    async with build_client() as client:

        response = await client.post(
            PREFIX + "/calculate",
            json=BASE_PAYLOAD,
        )

    assert response.status_code == 200

    response_time = float(
        response.headers[
            "X-Response-Time-Ms"
        ]
    )

    assert response_time >= 0


# ==========================================================
# Test 3: Successful Request Monitoring
# ==========================================================

@pytest.mark.asyncio
async def test_successful_request_metrics():

    async with build_client() as client:

        response = await client.post(
            PREFIX + "/calculate",
            json=BASE_PAYLOAD,
        )

    assert response.status_code == 200

    result = endpoint_metrics("calculate")

    assert result["started"] == 1

    assert result["finished"] == 1

    assert result["successful_http"] == 1

    assert result["in_flight"] == 0

    assert result["http_errors"] == 0

    assert result["status_codes"]["200"] == 1

    assert result["result_providers"]["osrm"] == 1

    assert result["recent_sample_count"] == 1

    providers = monitoring.metrics.snapshot()[
        "providers"
    ]

    assert providers["osrm"]["attempts"] == 1

    assert providers["osrm"]["success"] == 1


# ==========================================================
# Test 4: Validation Error Monitoring
# ==========================================================

@pytest.mark.asyncio
async def test_validation_error_metrics():

    async with build_client() as client:

        response = await client.post(
            PREFIX + "/calculate",
            json={},
        )

    assert response.status_code == 422

    result = endpoint_metrics("calculate")

    assert result["started"] == 1

    assert result["finished"] == 1

    assert result["http_errors"] == 1

    assert result["successful_http"] == 0

    assert result["status_codes"]["422"] == 1

    assert result["in_flight"] == 0

    providers = monitoring.metrics.snapshot()[
        "providers"
    ]

    assert providers["osrm"]["attempts"] == 0

    assert providers["ors"]["attempts"] == 0


# ==========================================================
# Test 5: OSRM-to-ORS Fallback Monitoring
# ==========================================================

@pytest.mark.asyncio
async def test_provider_fallback_metrics(
    monkeypatch,
):

    install_fake_providers(
        monkeypatch,
        osrm_fail=True,
    )

    async with build_client() as client:

        response = await client.post(
            PREFIX + "/calculate",
            json=BASE_PAYLOAD,
        )

    assert response.status_code == 200

    assert response.json()["provider"] == "ors"

    providers = monitoring.metrics.snapshot()[
        "providers"
    ]

    assert providers["osrm"]["attempts"] == 1

    assert providers["osrm"]["failed"] == 1

    assert providers["ors"]["success"] == 1

    result = endpoint_metrics("calculate")

    assert result["result_providers"]["ors"] == 1

    assert result["fallback_requests"] == 0


# ==========================================================
# Test 6: Estimated Fallback Monitoring
# ==========================================================

@pytest.mark.asyncio
async def test_estimated_fallback_metrics(
    monkeypatch,
):

    install_fake_providers(
        monkeypatch,
        osrm_fail=True,
        ors_fail=True,
    )

    async with build_client() as client:

        response = await client.post(
            PREFIX + "/calculate",
            params={
                "allow_estimated_fallback": "true"
            },
            json=BASE_PAYLOAD,
        )

    assert response.status_code == 200

    assert response.json()[
        "provider"
    ] == "fallback"

    assert response.json()[
        "is_estimated"
    ] is True

    result = endpoint_metrics("calculate")

    assert result["fallback_requests"] == 1

    assert result["estimated_results"] == 1

    assert result["result_providers"][
        "fallback"
    ] == 1

    providers = monitoring.metrics.snapshot()[
        "providers"
    ]

    assert providers["osrm"]["attempts"] == 1

    assert providers["ors"]["attempts"] == 1


# ==========================================================
# Test 7: Strict Routing Failure
# ==========================================================

@pytest.mark.asyncio
async def test_strict_failure_metrics(
    monkeypatch,
):

    install_fake_providers(
        monkeypatch,
        osrm_fail=True,
        ors_fail=True,
    )

    async with build_client() as client:

        response = await client.post(

            PREFIX + "/calculate",

            params={
                "allow_estimated_fallback": "false"
            },

            json=BASE_PAYLOAD,

        )

    assert response.status_code == 503

    result = endpoint_metrics("calculate")

    assert result["http_errors"] == 1

    assert result["status_codes"]["503"] == 1

    assert result["fallback_requests"] == 0

    assert result["in_flight"] == 0


# ==========================================================
# Test 8: Slow Request Detection
# ==========================================================

@pytest.mark.asyncio
async def test_slow_request_detection(
    monkeypatch,
    caplog,
):

    # Force slow-request detection without
    # introducing unnecessary testing delays.

    monkeypatch.setattr(
        monitoring,
        "SLOW_REQUEST_MS",
        0,
    )

    with caplog.at_level(
        logging.WARNING,
        logger="yellaride.eta.monitoring",
    ):

        async with build_client() as client:

            response = await client.post(
                PREFIX + "/calculate",
                json=BASE_PAYLOAD,
            )

    assert response.status_code == 200

    result = endpoint_metrics("calculate")

    assert result["slow_requests"] == 1

    events = [

        json.loads(record.getMessage())

        for record in caplog.records

        if (
            record.name
            == "yellaride.eta.monitoring"

            and record.getMessage().startswith("{")
        )

    ]

    assert any(

        event.get("event")
        == "eta_request_finished"

        and event.get("slow_request") is True

        for event in events

    )


# ==========================================================
# Test 9: Concurrent Request Monitoring
# ==========================================================

@pytest.mark.asyncio
async def test_concurrent_requests():

    async with build_client() as client:

        responses = await asyncio.gather(

            *(
                client.post(
                    PREFIX + "/calculate",
                    json=BASE_PAYLOAD,
                )

                for _ in range(12)
            )

        )

    assert all(

        response.status_code == 200

        for response in responses

    )

    request_ids = {

        response.headers["X-Request-ID"]

        for response in responses

    }

    assert len(request_ids) == 12

    result = endpoint_metrics("calculate")

    assert result["started"] == 12

    assert result["finished"] == 12

    assert result["successful_http"] == 12

    assert result["in_flight"] == 0

    assert result["http_errors"] == 0

    assert result["recent_sample_count"] == 12


# ==========================================================
# Test 10: Metrics Endpoint Authorization
# ==========================================================

@pytest.mark.asyncio
async def test_metrics_token_protection():

    async with build_client() as client:

        unauthorized = await client.get(
            METRICS_PATH
        )

        assert unauthorized.status_code == 401

        invalid_token = await client.get(

            METRICS_PATH,

            headers={
                "X-Metrics-Token": "invalid-token"
            },

        )

        assert invalid_token.status_code == 401

        authorized = await client.get(

            METRICS_PATH,

            headers={
                "X-Metrics-Token": TEST_TOKEN
            },

        )

        assert authorized.status_code == 200

        assert "providers" in authorized.json()

        assert "endpoints" in authorized.json()

        assert authorized.headers[
            "Cache-Control"
        ] == "no-store"


# ==========================================================
# Test 11: Metrics Disabled Without Valid Token
# ==========================================================

@pytest.mark.asyncio
async def test_metrics_disabled_without_token(
    monkeypatch,
):

    monkeypatch.delenv(
        "ETA_METRICS_TOKEN",
        raising=False,
    )

    async with build_client() as client:

        response = await client.get(
            METRICS_PATH
        )

        assert response.status_code == 503

        monkeypatch.setenv(
            "ETA_METRICS_TOKEN",
            "short-token",
        )

        response = await client.get(
            METRICS_PATH
        )

        assert response.status_code == 503


# ==========================================================
# Test 12: Matrix Failure Monitoring
# ==========================================================

@pytest.mark.asyncio
async def test_matrix_failure_monitoring(
    monkeypatch,
):

    install_fake_providers(
        monkeypatch,
        osrm_fail=True,
        ors_fail=True,
    )

    payload = {

        "origins": [

            {
                "origin_id": "O1",
                "location": ORIGIN,
            },

        ],

        "destinations": [

            {
                "destination_id": "D1",
                "location": DESTINATION,
            },

        ],

    }

    async with build_client() as client:

        response = await client.post(

            PREFIX + "/matrix",

            params={
                "allow_estimated_fallback": "false"
            },

            json=payload,

        )

    assert response.status_code == 200

    assert response.json()["failed_pairs"] == 1

    result = endpoint_metrics("matrix")

    assert result["successful_http"] == 1

    assert result["matrix_failed_pairs"] == 1

    assert result[
        "matrix_requests_with_failures"
    ] == 1


# ==========================================================
# Test 13: Bounded Latency Samples
# ==========================================================

def test_bounded_latency_samples():

    store = monitoring.ETAMetrics()

    endpoint = PREFIX + "/calculate"

    for index in range(300):

        observation = monitoring.Observation(

            request_id=str(index),

            endpoint=endpoint,

        )

        store.start(endpoint)

        store.finish(

            observation,

            status=200,

            outcome="completed",

            duration_ms=10,

        )

    result = store.snapshot()[
        "endpoints"
    ][endpoint]

    assert result["finished"] == 300

    assert result["recent_sample_count"] == 256

    assert result["recent_p95_ms"] == 10

    assert result["average_latency_ms"] == 10

    assert result["in_flight"] == 0


# ==========================================================
# Test 14: Multi-Stop Estimated Fallback
# ==========================================================

@pytest.mark.asyncio
async def test_multi_stop_fallback_monitoring(
    monkeypatch,
):

    install_fake_providers(
        monkeypatch,
        osrm_fail=True,
        ors_fail=True,
    )

    payload = {

        "waypoints": [

            ORIGIN,

            INTERMEDIATE,

            DESTINATION,

        ],

        "stop_duration_seconds": 180,

    }

    async with build_client() as client:

        response = await client.post(

            PREFIX + "/multi-stop",

            params={
                "allow_estimated_fallback": "true"
            },

            json=payload,

        )

    assert response.status_code == 200

    assert len(response.json()["legs"]) == 2

    result = endpoint_metrics("multi-stop")

    assert result["successful_http"] == 1

    assert result["fallback_requests"] == 1

    assert result["result_providers"][
        "fallback"
    ] == 2

    assert result["estimated_results"] == 2


# ==========================================================
# Test 15: Request Cancellation Monitoring
# ==========================================================

@pytest.mark.asyncio
async def test_request_cancellation():

    started = asyncio.Event()

    async def blocked_app(
        scope,
        receive,
        send,
    ):

        started.set()

        await asyncio.sleep(60)

    middleware = (
        monitoring.ETAMonitoringMiddleware(
            blocked_app
        )
    )

    scope = {

        "type": "http",

        "path": PREFIX + "/calculate",

        "state": {},

    }

    async def receive():

        return {
            "type": "http.disconnect"
        }

    async def send(message):

        pass

    task = asyncio.create_task(

        middleware(
            scope,
            receive,
            send,
        )

    )

    await asyncio.wait_for(
        started.wait(),
        timeout=2,
    )

    task.cancel()

    with pytest.raises(asyncio.CancelledError):

        await task

    result = endpoint_metrics("calculate")

    assert result["started"] == 1

    assert result["finished"] == 1

    assert result["cancelled"] == 1

    assert result["in_flight"] == 0

    assert result["successful_http"] == 0


# ==========================================================
# Test 16: Unexpected Exception Monitoring
# ==========================================================

@pytest.mark.asyncio
async def test_unexpected_exception_monitoring():

    async def failing_app(
        scope,
        receive,
        send,
    ):

        raise RuntimeError(
            "Simulated application failure"
        )

    middleware = (
        monitoring.ETAMonitoringMiddleware(
            failing_app
        )
    )

    scope = {

        "type": "http",

        "path": PREFIX + "/calculate",

        "state": {},

    }

    async def receive():

        return {
            "type": "http.disconnect"
        }

    async def send(message):

        pass

    with pytest.raises(RuntimeError):

        await middleware(
            scope,
            receive,
            send,
        )

    result = endpoint_metrics("calculate")

    assert result["started"] == 1

    assert result["finished"] == 1

    assert result["exceptions"] == 1

    assert result["http_errors"] == 1

    assert result["status_codes"]["500"] == 1

    assert result["in_flight"] == 0
    
import asyncio
from dataclasses import replace
from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.pickup_optimization.api_schemas import EXAMPLE, PickupInput
from app.pickup_optimization.config import PickupOptimizationConfig
from app.pickup_optimization.demo import create_demo
from app.pickup_optimization.geojson import collection
from app.pickup_optimization.monitoring import PickupMetrics
from app.pickup_optimization.walking import ORSWalkingProvider
from app.pickup_optimization.exceptions import PickupProviderError

REQUEST = PickupInput(**EXAMPLE).domain()


def test_environment(monkeypatch):
    monkeypatch.setenv("M06_MAX_CANDIDATES", "2")
    monkeypatch.setenv("M06_ENABLE_CACHING", "false")
    cfg = PickupOptimizationConfig.from_environment()
    assert cfg.max_candidates == 2 and not cfg.enable_caching


@pytest.mark.parametrize("options", [
    {"overall_timeout_seconds": 0}, {"concurrency": True}, {"concurrency": 20},
    {"endpoint_tolerance_meters": -1}, {"require_passenger_confirmation": False},
    {"pedestrian_provider": "driving"}, {"snapping_provider": "unknown"},
    {"cache_version": "a:b"}, {"min_eta_savings_seconds": True},
])
def test_configuration_restrictions(options):
    with pytest.raises(ValueError):
        PickupOptimizationConfig(**options)


def test_latency_window_and_disabled_metrics():
    metrics = PickupMetrics()
    for n in range(1200):
        metrics.observe("processing_ms", n)
    assert metrics.snapshot()["measurements"]["processing_ms"] == {
        "samples": 1000, "average": 699.5, "p95": 1149
    }
    disabled = PickupMetrics(False)
    disabled.count("requests")
    disabled.observe("processing_ms", 12)
    assert not disabled.snapshot()["counters"]
    assert not disabled.snapshot()["measurements"]


def test_no_coordinate_or_exception_leak(monkeypatch):
    service = create_demo(PickupOptimizationConfig())
    service.generator.generate = AsyncMock(side_effect=RuntimeError("private-detail"))
    monkeypatch.setattr(app.state, "pickup_demo", service)
    response = TestClient(app).post("/api/v1/pickup/optimize", json=dict(EXAMPLE, mode="demo"))
    assert response.status_code == 500 and "private-detail" not in response.text
    assert service.metrics.counts["optimization_failed"] == 1


def test_deadline_response(monkeypatch):
    service = create_demo(PickupOptimizationConfig(overall_timeout_seconds=.06))

    async def slow(*args):
        await asyncio.sleep(3)

    service.providers.roads.find_nearest_roads = slow
    monkeypatch.setattr(app.state, "pickup_demo", service)
    response = TestClient(app).post("/api/v1/pickup/optimize", json=dict(EXAMPLE, mode="demo"))
    assert response.status_code == 504 and response.headers["x-request-id"]
    assert service.metrics.counts["deadline_exceeded"] == 1


async def test_no_lines_from_empty_geometry():
    service = create_demo(PickupOptimizationConfig())
    service.routing.route_service.optimize = AsyncMock(side_effect=RuntimeError())
    outcome = await service.optimize(REQUEST)
    geo = collection(REQUEST, outcome)
    assert len(geo["features"]) == 7
    assert all(f["geometry"]["type"] == "Point" for f in geo["features"])


@pytest.mark.parametrize("geometry", [
    {"type": "Polygon", "coordinates": [[1, 2], [3, 4]]},
    {"type": "LineString", "coordinates": [[1, 2], [1, 2]]},
    {"type": "LineString", "coordinates": [[1, 2], [3, 95]]},
    {"type": "LineString", "coordinates": []},
])
def test_bad_foot_geometry(geometry):
    with pytest.raises(PickupProviderError):
        ORSWalkingProvider.parse_response({"features": [
            {"properties": {"summary": {"distance": 10, "duration": 5}}, "geometry": geometry}
        ]})


async def test_moved_vehicle_endpoint_excluded():
    service = create_demo(PickupOptimizationConfig())
    optimize = service.routing.route_service.optimize

    async def displaced(request):
        response = await optimize(request)
        if request.destination != REQUEST.passenger_location:
            response.selected_route.geometry[-1] = REQUEST.passenger_location
        return response

    service.routing.route_service.optimize = displaced
    result = await service.optimize(REQUEST)
    assert result.status == "original_retained" and service.metrics.counts["driver_failures"] == 2


async def test_preference_changes_do_not_reuse_decisions():
    service = create_demo(PickupOptimizationConfig())
    first = await service.optimize(REQUEST)
    second = await service.optimize(replace(REQUEST, allow_alternative_pickup=False))
    assert first.requires_passenger_confirmation
    assert second.status == "original_retained" and not second.alternative_candidates

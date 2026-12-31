from secrets import token_hex

from fastapi.testclient import TestClient
import pytest

from app.main import app
from app.pickup_optimization.api_schemas import EXAMPLE
from app.pickup_optimization.config import PickupOptimizationConfig
from app.pickup_optimization.demo import create_demo

BASE = "/api/v1/pickup/"
BODY = dict(EXAMPLE, mode="demo")


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(app.state, "pickup_demo", create_demo(PickupOptimizationConfig()))
    with TestClient(app) as session:
        yield session


@pytest.mark.parametrize("op", ["compare", "optimize", "candidates", "validate", "geojson"])
def test_post_contract(client, op):
    response = client.post(BASE + op, json=BODY)
    assert response.status_code == 200 and response.headers["cache-control"] == "no-store"
    data = response.json()
    if op == "geojson":
        assert data["type"] == "FeatureCollection"
        assert len(data["features"]) == 12
        for f in data["features"]:
            if f["geometry"]["type"] == "LineString":
                assert len(f["geometry"]["coordinates"]) >= 2
        assert data["features"][0]["geometry"]["coordinates"] == [83.29, 17.715]
        data = data["result"]
    assert data["metadata"]["mode"] == "demo"
    assert response.headers["x-request-id"] == data["metadata"]["request_id"]
    if op == "validate":
        assert data["is_valid"] and data["optimization_allowed"]
    elif op == "candidates":
        assert data["evaluation"] == "access_only" and "recommended_candidate" not in data
    else:
        assert data["requires_passenger_confirmation"] and data["status"] == "optimized"
        assert data["recommended_candidate"]["provider"] == "synthetic"


@pytest.mark.parametrize("patch", [
    {"driver_location": {"latitude": 91, "longitude": 0}},
    {"passenger_location": {"latitude": 0, "longitude": -181}},
    {"driver_id": " "}, {"allow_alternative_pickup": "true"}, {"gps_accuracy_meters": -1},
    {"max_walking_distance_meters": False}, {"score": 1}, {"accessibility": "accessible"},
    {"driver_eta_seconds": 1}, {"mode": "other"},
])
def test_reject_untrusted_inputs(client, patch):
    assert client.post(BASE + "compare", json=BODY | patch).status_code == 422


def test_isolation(client, monkeypatch):
    live = app.state.pickup_service
    assert live.routing.route_service is app.state.route_optimization_service
    assert live.providers.cache is not app.state.pickup_demo.providers.cache
    assert client.post(BASE + "validate", json=EXAMPLE).json()["metadata"]["mode"] == "live"
    monkeypatch.setattr(app.state, "pickup_demo", None)
    assert client.post(BASE + "optimize", json=BODY).status_code == 403


def test_visualization_and_openapi(client):
    assert client.get(BASE + "health").json()["enabled"]
    page = client.get(BASE + "visualization")
    assert "Synthetic demo" in page.text and "clearLayers" in page.text and "dashArray" in page.text
    assert len([p for p in client.get("/openapi.json").json()["paths"] if p.startswith(BASE)]) == 8


def test_monitoring_authorization(client, monkeypatch):
    path = BASE + "monitoring/summary"
    monkeypatch.delenv("ETA_METRICS_TOKEN", raising=False)
    assert client.get(path).status_code == 503
    token = token_hex(32)
    monkeypatch.setenv("ETA_METRICS_TOKEN", token)
    assert client.get(path).status_code == 401
    assert client.get(path, headers={"X-Metrics-Token": "wrong"}).status_code == 401
    client.post(BASE + "optimize", json=BODY)
    response = client.get(path, headers={"X-Metrics-Token": token})
    assert response.status_code == 200 and response.headers["cache-control"] == "no-store"
    summary = response.json()["demo"]
    assert summary["counters"]["confirmation_required"] == 1
    assert summary["measurements"]["driver_eta_saved_seconds"]["average"] == 170
    assert token not in response.text and EXAMPLE["driver_id"] not in response.text

from unittest.mock import AsyncMock

import httpx
import pytest
from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import app
from app.route_optimization.live import LiveCache, create_live_service

BASE = "/api/v1/routes/"
BODY = dict(origin=dict(latitude=17, longitude=83),
            destination=dict(latitude=17.1, longitude=83.1), alternatives=2)


def road(bend=17.05, duration=600):
    return dict(distance=15000, duration=duration,
                geometry=dict(type="LineString", coordinates=[
                    [83, 17], [83.05, bend], [83.1, 17.1]
                ]))


@pytest.fixture
def pipeline(monkeypatch):
    monkeypatch.setattr(settings, "ORS_API_KEY", "test")
    redis = AsyncMock()
    redis.get.return_value = None
    redis.set.return_value = True
    calls = []
    batches = {"osrm": [road()], "ors": [road(17.05001), road(17.08), road(17.02, 300)]}

    async def send(client, request, **kwargs):
        import json
        name = "osrm" if request.method == "GET" else "ors"
        calls.append(name)
        batch = batches[name]
        if isinstance(batch, int):
            return httpx.Response(batch, request=request, json={})
        if name == "osrm":
            assert request.url.path.endswith("/driving/83.0,17.0;83.1,17.1")
            assert request.url.params["overview"] == "full"
            data = dict(code="Ok", routes=batch)
        else:
            assert request.url.path.endswith("/directions/driving-car/geojson")
            assert request.headers["Authorization"] == "test"
            assert json.loads(request.content)["coordinates"][0] == [83, 17]
            data = dict(features=[dict(geometry=r["geometry"], properties=dict(summary=r))
                                  for r in batch])
        return httpx.Response(200, request=request, json=data)

    monkeypatch.setattr(httpx.AsyncClient, "send", send)
    monkeypatch.setattr(app.state, "route_optimization_service",
                        create_live_service(LiveCache(redis_service=redis)))
    return TestClient(app), redis, calls, batches


def test_main_pipeline(pipeline, monkeypatch):
    client, redis, calls, _ = pipeline
    first = client.post(BASE + "optimize", json=BODY).json()
    assert calls == ["osrm", "ors"]
    assert first["provider_counts"] == {"osrm": 1, "ors": 3}
    assert first["total_candidates"] == 3
    assert first["total_routes"] == first["requested_routes"] == 2
    assert first["duration_source"] == "m04_eta"
    best = first["selected_route"]
    assert best["provider"] == "ors" and best["duration_seconds"] == 300
    key, raw = redis.set.await_args.args
    assert len(raw) == 3 and "score" not in raw[0] and "eta_seconds" not in raw[0]
    redis.get.return_value = raw
    monkeypatch.setattr(app.state, "route_optimization_service",
                        create_live_service(LiveCache(redis_service=redis)))
    second = client.post(BASE + "geojson", json=dict(
        BODY, preference="fastest", traffic_level="heavy")).json()
    assert redis.get.await_args.args[0] == key and len(calls) == 2
    assert second["metadata"]["cache_status"] == "hit"
    feature = second["features"][0]
    assert feature["properties"]["route_id"] == best["route_id"]
    assert feature["properties"]["eta_seconds"] > best["eta_seconds"]
    assert feature["geometry"]["coordinates"] == road(17.02)["geometry"]["coordinates"]
    assert len(client.post(BASE + "alternatives", json=BODY).json()["routes"]) == 2
    assert client.post(BASE + "reroute/evaluate", json=dict(
        current_location=BODY["origin"], active_route=best)).status_code == 200
    for endpoint in ("health", "visualization", "cache/stats", "monitoring/metrics",
                     "monitoring/infrastructure", "monitoring/summary"):
        assert client.get(BASE + endpoint).status_code == 200
    summary = client.get(BASE + "monitoring/summary").json()
    assert summary["optimization"]["rerouting"]["evaluations"] == 1
    assert summary["infrastructure"]["cache"]["statistics"]["redis_hits"] == 2
    raw[0]["geometry"] = []
    assert client.post(BASE + "optimize", json=BODY).json()["cache_status"] == "miss"
    assert len(calls) == 4


@pytest.mark.parametrize("primary,secondary,status", [
    ([], [], 404), (503, 401, 503), ([], 429, 503), (503, [road()], 200),
    ([road()], 403, 200), ([road(91)], [], 503), ([road()], [road()], 200),
])
def test_partial_and_failure(pipeline, primary, secondary, status):
    client, redis, calls, batches = pipeline
    batches.update(osrm=primary, ors=secondary)
    response = client.post(BASE + "optimize", json=BODY)
    assert response.status_code == status and calls == ["osrm", "ors"]
    if status == 200:
        assert response.json()["total_routes"] == 1
    redis.set.assert_not_called()


def test_local_fallback_and_no_supplement(pipeline):
    client, redis, calls, batches = pipeline
    redis.get.side_effect = redis.set.side_effect = ConnectionError()
    batches["osrm"].append(road(17.08))
    for state in ("miss", "hit"):
        assert client.post(BASE + "optimize", json=BODY).json()["cache_status"] == state
    assert calls == ["osrm"]
    assert client.get(BASE + "cache/stats").json()["statistics"]["local_hits"] == 1


def test_missing_credentials_and_retry(pipeline, monkeypatch):
    client, redis, calls, _ = pipeline
    monkeypatch.setattr(settings, "ORS_API_KEY", "")
    result = client.post(BASE + "optimize", json=BODY).json()
    assert result["provider_status"]["ors"] == "unavailable"
    assert calls == ["osrm"]
    redis.set.assert_not_called()


def test_keys_and_deterministic_ids(pipeline, monkeypatch):
    client, redis, calls, batches = pipeline
    batches["osrm"].append(road(17.08))
    first = client.post(BASE + "optimize", json=BODY).json()
    key = redis.get.await_args.args[0]
    batches["osrm"].reverse()
    monkeypatch.setattr(settings, "ORS_BASE_URL", "https://example.invalid")
    second = client.post(BASE + "optimize", json=BODY).json()
    assert redis.get.await_args.args[0] != key
    assert first["selected_route"]["route_id"] == second["selected_route"]["route_id"]
    assert calls == ["osrm", "osrm"]


def test_m04_failure_uses_provider_time_for_all(pipeline, monkeypatch):
    from app.route_optimization.live import ETAEngine
    client, *_ = pipeline
    monkeypatch.setattr(ETAEngine, "calculate", AsyncMock(side_effect=RuntimeError()))
    data = client.post(BASE + "optimize", json=BODY).json()
    assert data["duration_source"] == "provider_duration"
    assert all(r["eta_seconds"] is None for r in [data["selected_route"], *data["alternative_routes"]])

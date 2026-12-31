"""Run only against an explicitly disposable database."""

from datetime import timedelta
from os import getenv
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy import text

from app.core.config import settings
from app.database.connection import engine
from app.main import app
from app.matching.dispatch import authority
from app.schemas.driver_matching import now
from app.schemas.matching_event import Offer
from app.schemas.route import RouteResponse
from app.services.cache_service import cache_service
from app.services.routing_service import routing_service

pytestmark = pytest.mark.skipif(
    getenv("YR_ISOLATED_TEST") != "1" or settings.DB_NAME != "yellaride_test",
    reason="disposable yellaride_test required",
)


class FakeSpring:
    def __init__(self):
        self.calls = []
        self.held = set()

    def send(self, op, ride):
        self.calls.append(op)
        if op == "reserve":
            if ride.driver_id in self.held:
                return None
            self.held.add(ride.driver_id)
            return Offer(offer_id=uuid4().hex, expires_at=now() + timedelta(seconds=15))


def test_lifecycle(monkeypatch):
    token = uuid4().hex
    monkeypatch.setattr(settings, "MATCHING_TOKEN", SecretStr(token))
    client = TestClient(app)
    base = "/api/v1/matching"
    assert client.get(base + "/none/status").status_code == 401
    client.headers.update({"Authorization": "Bearer " + token, "X-Request-ID": "test"})
    mock = FakeSpring()
    monkeypatch.setitem(app.dependency_overrides, authority, lambda: mock)
    route = AsyncMock(
        return_value=RouteResponse(
            provider="osrm",
            eta_minutes=4,
            distance_km=2,
            geometry={},
            traffic_aware=False,
        )
    )
    monkeypatch.setattr(routing_service, "calculate_route", route)
    monkeypatch.setattr(cache_service, "get", AsyncMock(return_value=None))
    monkeypatch.setattr(cache_service, "set", AsyncMock())
    with engine.begin() as connection:
        connection.execute(
            text("""INSERT INTO service_areas(city_name,boundary,is_active)
            VALUES ('Example',ST_Multi(ST_MakeEnvelope(83,17,84,18,4326)),true)""")
        )

    def call(path, body, code=200, method="POST"):
        response = client.request(method, path, json=body)
        assert response.status_code == code, (path, response.text)
        assert response.headers["X-Request-ID"] == "test"
        return response.json()

    req = dict(
        ride_id="r",
        passenger_id="p",
        vehicle_type="auto",
        requested_at=now().isoformat(),
        pickup=dict(latitude=17.68, longitude=83.22),
        destination=dict(latitude=17.72, longitude=83.31),
    )
    call(
        base + "/validate-request", req | {"pickup": dict(latitude=0, longitude=0)}, 422
    )
    call(base + "/validate-request", req)
    assert call(base + "/drivers", req | {"ride_id": "empty"})["status"] == "NO_DRIVER"
    assert (
        call(
            base + "/drivers",
            req
            | {
                "ride_id": "later",
                "ride_type": "SCHEDULED",
                "scheduled_at": (now() + timedelta(hours=1)).isoformat(),
            },
        )["status"]
        == "SCHEDULED"
    )
    call(base + "/later/activate", {}, 409)
    with engine.begin() as conn:
        conn.execute(
            text("""UPDATE ride_requests SET payload=jsonb_set(jsonb_set(payload::jsonb,
            '{scheduled_at}',to_jsonb(now()-interval '1 minute')),
            '{requested_at}',to_jsonb(now()-interval '2 minutes')) WHERE ride_id='later'""")
        )
    assert call(base + "/later/activate", {})["status"] == "NO_DRIVER"
    for i, key in enumerate(["a", "b", "c", "d"]):
        prefix = "/api/v1/drivers/" + key
        call(
            prefix + "/profile",
            dict(
                profile_version=1,
                vehicle_type="AUTO" if i < 3 else "SUV",
                vehicle_capacity=3,
                documents_verified=True,
                is_active=True,
            ),
            method="PUT",
        )
        state = (
            dict(state_version=1, state="AVAILABLE")
            if i != 2
            else dict(state_version=1, state="BUSY", active_ride_id="other")
        )
        call(prefix + "/availability", state, method="PUT")
        gps = dict(
            driver_id=key,
            latitude=17.681 + i * 0.02,
            longitude=83.22,
            accuracy=5,
            timestamp=now().isoformat(),
            is_available=True,
        )
        call("/api/v1/drivers/location", gps)
        call("/api/v1/drivers/location", gps, 409)
        call(
            "/api/v1/drivers/location",
            gps | {"timestamp": (now() - timedelta(hours=1)).isoformat()},
            409,
        )
        assert client.get(prefix + "/availability").json()["state"] == state["state"]
    batch = call(
        base + "/batch",
        dict(strategy="hungarian", requests=[req, req | {"ride_id": "another"}]),
    )
    assert {pair["recommendation"]["driver_id"] for pair in batch} == {"a", "b"}
    route.reset_mock()
    result = call(base + "/drivers", req)
    assert [m["driver_id"] for m in result["matches"]] == ["a", "b"]
    assert call(base + "/drivers", req) == result and route.await_count == 2
    call(base + "/drivers", req | {"passenger_id": "other"}, 409)
    action = dict(attempt=0)
    from concurrent.futures import ThreadPoolExecutor

    with ThreadPoolExecutor(2) as pool:
        first, duplicate = pool.map(
            lambda _: call(base + "/r/dispatch", action), range(2)
        )
    assert first == duplicate
    assert first == call(base + "/r/dispatch", action)
    assert mock.calls == ["reserve", "dispatch"]
    call(base + "/drivers", req | {"ride_id": "r2"})
    assert call(base + "/r2/dispatch", action)["driver_id"] == "b"
    mock.held.remove("b")
    event = dict(
        ride_id="r",
        driver_id="a",
        offer_id=first["offer_id"],
        event_id="reject",
        kind="DRIVER_REJECTED",
    )
    call(base + "/events", event | {"offer_id": "wrong"}, 409)
    assert call(base + "/events", event) == call(base + "/events", event)
    second = call(base + "/r/reassign", action)
    assert [m["driver_id"] for m in second["matches"]] == ["b"]
    from fastapi import HTTPException

    original_send = mock.send

    def fail_delivery(op, ride):
        if op == "dispatch":
            raise HTTPException(503, "temporary_failure")
        return original_send(op, ride)

    monkeypatch.setattr(mock, "send", fail_delivery)
    call(base + "/r/dispatch", dict(attempt=1), 503)
    assert client.get(base + "/r/status").json()["status"] == "RESERVED"
    engine.dispose()
    monkeypatch.setattr(mock, "send", original_send)
    offer = call(base + "/r/dispatch", dict(attempt=1))
    for kind in ("DRIVER_ACCEPTED", "RIDE_CONFIRMED", "PICKED_UP", "COMPLETED"):
        ev = event | dict(
            kind=kind, driver_id="b", offer_id=offer["offer_id"], event_id=kind
        )
        if kind == "PICKED_UP":
            ev.update(actual_pickup_minutes=5, waiting_seconds=330)
        call(base + "/events", ev)
    call(base + "/r/reassign", dict(attempt=1), 409)
    call(
        base + "/events",
        dict(kind="PASSENGER_CANCELLED", ride_id="r2", event_id="cancel"),
    )
    call(base + "/r2/reassign", action, 409)
    metrics = client.get(base + "/metrics").json()
    assert metrics["pickup"]["pickup_mae_minutes"] == 1
    assert metrics["matching_success_rate"] + metrics["no_driver_rate"] == pytest.approx(1)
    assert metrics["events"]["COMPLETED"] == 1
    assert metrics["events"]["DRIVER_REJECTED"] == 1
    assert metrics["events"]["OFFERED"] == 3
    assert {"p50", "p95", "p99"} <= metrics["worker"]["samples"]["total_ms"].keys()
    assert result["prediction_mode"] == "STATISTICAL_FALLBACK"
    assert result["matches"][0]["eta_source"] == "OSRM"
    assert result["matches"][0]["routing_eta_minutes"] == 4
    assert result["matches"][0]["rank"] == 1
    assert client.get(base + "/models/health").json()["ready"] is False
    from app.database.connection import SessionLocal
    from app.matching.feedback import outcomes

    with SessionLocal() as db:
        rows = list(outcomes(db))
        assert [r["accepted"] for r in rows] == [0, 1]
        assert rows[1]["residual"] == 1 and rows[1]["cancelled"] == 0
    assert client.get("/api/v1/drivers/a/statistics").json()["utilization"] == 0
    assert client.get(base + "/r/status").json()["status"] == "COMPLETED"

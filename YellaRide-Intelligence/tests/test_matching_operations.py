import json
from datetime import timedelta
from http.server import BaseHTTPRequestHandler, HTTPServer
from threading import Thread
from types import SimpleNamespace
from unittest.mock import Mock

import httpx
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy.exc import OperationalError

from app.core.config import settings
from app.database.connection import get_db
from app.main import app
from app.matching import dispatch as ops
from app.schemas.driver_matching import now
from app.schemas.matching_event import Event


def test_expiry(monkeypatch):
    ride = SimpleNamespace(
        id=1,
        ride_id="r",
        driver_id="d",
        offer_id="o",
        attempt=0,
        status="OFFERED",
        expires_at=now() - timedelta(seconds=1),
    )
    monkeypatch.setattr(ops, "lookup", lambda *args: ride)
    db = Mock()
    db.get.return_value = None
    event = Event(
        event_id="e", ride_id="r", driver_id="d", offer_id="o", kind="DRIVER_ACCEPTED"
    )
    with pytest.raises(HTTPException) as ex:
        ops.handle(db, event)
    assert ex.value.detail == "late_response"
    assert (
        ops.handle(db, event.model_copy(update={"kind": "OFFER_EXPIRED"})).status
        == "RETRY_REQUIRED"
    )


def test_spring_retry(monkeypatch):
    monkeypatch.setattr(settings, "SPRING_URL", "https://spring.invalid")
    monkeypatch.setattr(settings, "SPRING_TOKEN", SecretStr("x" * 32))
    request = httpx.Request("POST", "https://spring.invalid/reserve")
    http = Mock(
        side_effect=[
            httpx.ReadTimeout("lost"),
            httpx.Response(
                200,
                request=request,
                json=dict(
                    offer_id="o", expires_at=(now() + timedelta(seconds=10)).isoformat()
                ),
            ),
        ]
    )
    monkeypatch.setattr(httpx, "post", http)
    ride = SimpleNamespace(ride_id="r", attempt=0, driver_id="d", offer_id=None)
    with pytest.raises(HTTPException):
        ops.Spring().send("reserve", ride)
    assert ops.Spring().send("reserve", ride).offer_id == "o"
    assert (
        http.call_args_list[0].kwargs["headers"]
        == http.call_args_list[1].kwargs["headers"]
    )


def test_spring_http_contract(monkeypatch):
    calls = []
    expiry = (now() + timedelta(seconds=15)).isoformat()

    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            calls.append((self.path, self.headers, body))
            self.send_response([200, 204, 409][len(calls) - 1])
            self.end_headers()
            if len(calls) == 1:
                self.wfile.write(json.dumps(dict(offer_id="o", expires_at=expiry)).encode())

    with HTTPServer(("127.0.0.1", 0), Handler) as server:
        monkeypatch.setattr(settings, "SPRING_URL", f"http://127.0.0.1:{server.server_port}/")
        monkeypatch.setattr(settings, "SPRING_TOKEN", SecretStr("x" * 32))
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            client = ops.authority(SimpleNamespace(state=SimpleNamespace(cid="trace-42")))
            ride = SimpleNamespace(ride_id="r", attempt=1, driver_id="d", offer_id=None)
            ride.offer_id = client.send("reserve", ride).offer_id
            client.send("dispatch", ride)
            ride.driver_id, ride.offer_id = "other", None
            assert client.send("reserve", ride) is None
        finally:
            server.shutdown()
            thread.join()

    assert [path for path, _, _ in calls] == ["/reserve", "/dispatch", "/reserve"]
    for (path, headers, body), driver, offer in zip(calls, ["d", "d", "other"], [None, "o", None]):
        assert headers["X-Request-ID"] == "trace-42"
        assert headers["Authorization"] == "Bearer " + "x" * 32
        assert headers["Idempotency-Key"] == f"r:1:{driver}:{path[1:]}"
        assert body == dict(
            ride_id="r", attempt=1, driver_id=driver, offer_id=offer,
            timeout_seconds=settings.DRIVER_OFFER_TIMEOUT_SECONDS,
        )


def test_db_error(monkeypatch):
    def failed():
        raise OperationalError("private", {}, Exception())

    monkeypatch.setitem(app.dependency_overrides, get_db, failed)
    monkeypatch.setattr(settings, "MATCHING_TOKEN", SecretStr("x" * 32))
    response = TestClient(app).get(
        "/api/v1/matching/r/status", headers={"Authorization": "Bearer " + "x" * 32}
    )
    assert response.status_code == 503 and "private" not in response.text

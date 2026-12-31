"""Fixtures for the matching tests.

Unit tests need nothing external. Tests that use the ``api`` fixture need the
disposable yellaride_test database (YR_ISOLATED_TEST=1) and are skipped otherwise.
"""

from os import getenv
from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy import text

from app.core import matching_access
from app.core.config import settings
from app.services.cache_service import cache_service
from app.services.routing_service import routing_service

from .helpers import route

TOKEN = "t" * 40


@pytest.fixture(autouse=True)
def offline(monkeypatch):
    """No Redis, no OSRM table, no rate-limit carry-over unless a test asks."""
    monkeypatch.setattr(cache_service, "get", AsyncMock(return_value=None))
    monkeypatch.setattr(cache_service, "set", AsyncMock())
    monkeypatch.setattr(settings, "MATCHING_ROUTE_TABLE", False)
    matching_access._calls.clear()
    matching_access._location_calls.clear()


@pytest.fixture
def router(monkeypatch):
    """Fake road router. Set ``router.side_effect`` for per-driver behaviour."""
    mock = AsyncMock(return_value=route())
    monkeypatch.setattr(routing_service, "calculate_route", mock)
    return mock


def wipe(engine, area=True):
    with engine.begin() as conn:
        conn.execute(
            text(
                "TRUNCATE matching_events,driver_match_results,ride_requests,"
                "driver_locations,location_history,drivers,service_areas "
                "RESTART IDENTITY CASCADE"
            )
        )
        if area:
            conn.execute(
                text(
                    "INSERT INTO service_areas(city_name,boundary,is_active) VALUES "
                    "('Test',ST_Multi(ST_MakeEnvelope(83,17,84,18,4326)),true)"
                )
            )


class Api:
    def __init__(self, client, engine):
        self.client, self.engine = client, engine

    def post(self, path, body=None, code=200):
        response = self.client.post("/api/v1" + path, json=body)
        assert response.status_code == code, (path, response.status_code, response.text)
        return response.json()

    def get(self, path, code=200):
        response = self.client.get("/api/v1" + path)
        assert response.status_code == code, (path, response.text)
        return response.json()

    def match(self, body, code=200):
        return self.post("/matching/drivers", body, code)

    def sql(self, statement, **params):
        with self.engine.begin() as conn:
            result = conn.execute(text(statement), params)
            return result.all() if result.returns_rows else None

    def driver(self, key, latitude=17.681, longitude=83.22, profile=(), state=None):
        from app.schemas.driver_matching import now

        base = dict(
            profile_version=1,
            vehicle_type="AUTO",
            vehicle_capacity=3,
            documents_verified=True,
            is_active=True,
        )
        for path, body in (
            ("profile", base | dict(profile)),
            ("availability", state or dict(state_version=1, state="AVAILABLE")),
        ):
            response = self.client.put(f"/api/v1/drivers/{key}/{path}", json=body)
            assert response.status_code == 200, response.text
        self.post(
            "/drivers/location",
            dict(
                driver_id=key,
                latitude=latitude,
                longitude=longitude,
                accuracy=5,
                timestamp=now().isoformat(),
            ),
        )


@pytest.fixture
def api(monkeypatch, router):
    if getenv("YR_ISOLATED_TEST") != "1" or settings.DB_NAME != "yellaride_test":
        pytest.skip("disposable yellaride_test required")
    from app.database.connection import engine
    from app.main import app

    monkeypatch.setattr(settings, "MATCHING_TOKEN", SecretStr(TOKEN))
    monkeypatch.setattr(settings, "MATCHING_RPM", 100000)
    wipe(engine)
    with TestClient(app, raise_server_exceptions=False) as client:
        client.headers["Authorization"] = "Bearer " + TOKEN
        yield Api(client, engine)
    wipe(engine, area=False)
    app.dependency_overrides.clear()

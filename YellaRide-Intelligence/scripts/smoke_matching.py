"""Synthetic, local Monaco lifecycle. Run only via verify_matching.ps1 -Monaco."""
import os
from uuid import uuid4

from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.core.config import settings
from app.database.connection import engine
from app.main import app
from app.matching.dispatch import authority
from tests.matching.conftest import Api
from tests.matching.helpers import payload
from tests.matching.test_dispatch_and_events import Spring


def run():
    if not (os.getenv("YR_ISOLATED_TEST") == "1" and settings.DB_NAME == "yellaride_test"
            and settings.DB_HOST == settings.REDIS_HOST == "127.0.0.1"
            and settings.REDIS_PORT == 16381 and settings.DB_USER == "yr_test"):
        raise RuntimeError("Expected isolated verifier environment")
    settings.OSRM_BASE_URL = "http://127.0.0.1:15001"
    settings.MATCHING_ROUTE_TABLE = True
    settings.ORS_API_KEY = ""
    token = uuid4().hex
    settings.MATCHING_TOKEN = SecretStr(token)
    spring = Spring()
    app.dependency_overrides[authority] = lambda: spring
    with TestClient(app, headers={"Authorization": "Bearer " + token}) as client:
        api = Api(client, engine)
        api.sql("INSERT INTO service_areas(city_name,boundary,is_active) VALUES "
                "('Monaco fixture',ST_Multi(ST_MakeEnvelope(7.4,43.7,7.5,43.8,4326)),true)")
        api.driver("monaco1", 43.7311, 7.4197)
        api.driver("monaco2", 43.738, 7.424)
        api.driver("monaco3", 43.737, 7.424, profile={"documents_verified": False})
        body = payload(pickup=dict(latitude=43.741, longitude=7.427),
                       destination=dict(latitude=43.738, longitude=7.424))
        base = "/matching/" + body["ride_id"]
        assert api.post("/matching/validate-request", body)["status"] == "VALID"
        result = api.match(body)
        assert len(result["matches"]) == 2
        assert result["prediction_mode"] == "STATISTICAL_FALLBACK"
        assert all(m["eta_source"] == "OSRM" and m["routing_eta_minutes"] > 0
                   for m in result["matches"])
        assert result["recommended_driver"]["driver_id"] == "monaco2"
        for attempt, kinds in enumerate([["DRIVER_REJECTED"],
                                          ["DRIVER_ACCEPTED", "RIDE_CONFIRMED", "PICKED_UP", "COMPLETED"]]):
            offer = api.post(base + "/dispatch", dict(attempt=attempt))
            assert offer["driver_id"] == ("monaco2", "monaco1")[attempt]
            for kind in kinds:
                event = dict(event_id=uuid4().hex, kind=kind, ride_id=body["ride_id"],
                             driver_id=offer["driver_id"], offer_id=offer["offer_id"])
                if kind == "PICKED_UP":
                    event.update(actual_pickup_minutes=4, waiting_seconds=260)
                api.post("/matching/events", event)
            if not attempt:
                assert api.post(base + "/reassign", dict(attempt=0))["attempt"] == 1
        assert api.get(base + "/status")["status"] == "COMPLETED"
        assert api.sql("SELECT count(*) FROM matching_events e JOIN ride_requests r "
                       "ON r.id=e.ride_request_id WHERE r.ride_id=:ride AND e.kind='OFFERED'",
                       ride=body["ride_id"])[0][0] == 2
        summary = api.get("/matching/metrics")
        assert summary["pickup"]["pickup_mae_minutes"] is not None
        assert summary["worker"]["samples"]["total_ms"]["p95"] > 0
        print("Monaco lifecycle passed: PostGIS, OSRM, simulated Spring, rejection, reassignment, completion")


if __name__ == "__main__":
    run()

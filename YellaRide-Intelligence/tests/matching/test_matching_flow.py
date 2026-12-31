"""End-to-end behaviour of the matching API on a real PostGIS database."""

import asyncio
from datetime import timedelta

import pytest

from app.core import matching_access
from app.core.config import settings
from app.core.exceptions import ProviderUnavailableError, RouteNotFoundError
from app.schemas.driver_matching import now

from .helpers import PICKUP, payload, route

DOWN = ProviderUnavailableError("down")


@pytest.mark.parametrize("level", ["normal", "moderate", "heavy", "severe"])
def test_rush_hour_still_finds_drivers(api, level):
    api.driver("a")
    result = api.match(payload(traffic_level=level))
    assert result["status"] == "DRIVER_RECOMMENDED"


def test_driver_waiting_at_the_pickup(api):
    api.driver("a", **PICKUP)
    best = api.match(payload())["recommended_driver"]
    assert best["driver_id"] == "a" and best["eta_source"] == "AT_PICKUP"


def test_search_expands_past_low_scoring_drivers(api, router):
    for i in range(5):
        api.driver(
            f"poor{i}", 17.681 + i * 0.001, profile=dict(rejected_rides=100000)
        )
    api.driver("good", 17.705, profile=dict(accepted_rides=1000))

    async def answer(request):
        near = request.pickup.latitude < 17.69
        return route(19, 45) if near else route(3, 6)

    router.side_effect = answer
    result = api.match(payload())
    assert result["recommended_driver"]["driver_id"] == "good"
    assert result["rejections"]["below_threshold"] == 5


def test_search_fetches_a_second_page_when_initial_page_is_insufficient(
    api, router, monkeypatch
):
    from app.repositories.driver_matching_repository import driver_matching_repository

    monkeypatch.setattr(settings, "MATCH_SEARCH_DEPTH", 2)
    monkeypatch.setattr(settings, "MATCH_PROGRESSIVE_BATCH", 2)
    monkeypatch.setattr(settings, "MATCH_MAX_SEARCH_DEPTH", 6)
    for i in range(2):
        api.driver(f"poor{i}", 17.681 + i * 0.0002, profile=dict(rejected_rides=100000))
    api.driver("good", 17.705, profile=dict(accepted_rides=1000))

    async def answer(request):
        return route(19, 45) if request.pickup.latitude < 17.69 else route(3, 6)

    router.side_effect = answer
    calls = []
    original = driver_matching_repository.find_candidates

    def tracked(*args, **kwargs):
        calls.append(kwargs.copy())
        return original(*args, **kwargs)

    monkeypatch.setattr(driver_matching_repository, "find_candidates", tracked)
    result = api.match(payload(limit=1))
    assert result["recommended_driver"]["driver_id"] == "good"
    assert result["total_candidates"] == 3
    assert router.await_count == 3
    assert any(call.get("after_distance") is not None for call in calls)


def test_page_retrieval_survives_availability_and_location_changes(
    api, router, monkeypatch
):
    monkeypatch.setattr(settings, "MATCH_SEARCH_DEPTH", 2)
    monkeypatch.setattr(settings, "MATCH_PROGRESSIVE_BATCH", 2)
    monkeypatch.setattr(settings, "MATCH_MAX_SEARCH_DEPTH", 4)
    for i in range(2):
        api.driver(f"poor{i}", 17.681 + i * 0.0002, profile={"rejected_rides": 100000})
    api.driver("good", 17.705, profile={"accepted_rides": 1000})

    from app.repositories.driver_matching_repository import driver_matching_repository

    original = driver_matching_repository.find_candidates
    page = 0

    def changing_candidates(*args, **kwargs):
        nonlocal page
        rows = original(*args, **kwargs)
        if page == 0:
            api.sql("UPDATE drivers SET state='PAUSED' WHERE driver_id='poor1'")
            api.sql(
                "UPDATE driver_locations SET latitude=17.706 "
                "WHERE driver_id='good'"
            )
        page += 1
        return rows

    monkeypatch.setattr(driver_matching_repository, "find_candidates", changing_candidates)

    async def answer(request):
        return route(19, 45) if request.pickup.latitude < 17.69 else route(3, 6)

    router.side_effect = answer
    result = api.match(payload(limit=1))
    assert result["recommended_driver"]["driver_id"] == "good"
    assert result["total_candidates"] == 3
    assert len({row["driver_id"] for row in result["matches"]}) == len(result["matches"])


def test_search_stops_once_enough_drivers_are_eligible(api, router):
    api.driver("near", 17.681)
    api.driver("far", 17.74)
    result = api.match(payload(limit=1))
    assert result["total_candidates"] == 1 and router.await_count == 1


def test_radius_is_a_hard_cap(api):
    api.driver("far", 17.73)
    assert api.match(payload(radius_km=1))["status"] == "NO_DRIVER"
    assert api.match(payload(radius_km=8))["status"] == "DRIVER_RECOMMENDED"


def test_outage_is_503_then_the_same_request_succeeds(api, router):
    api.driver("a")
    router.side_effect = DOWN
    body = payload()
    response = api.client.post("/api/v1/matching/drivers", json=body)
    assert response.status_code == 503
    assert response.json() == {"detail": "routing_unavailable"}
    assert response.headers["Retry-After"] == "2"
    assert api.get(f"/matching/{body['ride_id']}/status")["status"] == "PENDING"
    router.side_effect = None
    assert api.match(body)["status"] == "DRIVER_RECOMMENDED"


def test_unreachable_drivers_are_no_driver_not_outage(api, router):
    api.driver("a")
    router.side_effect = RouteNotFoundError("river")
    result = api.match(payload())
    assert result["status"] == "NO_DRIVER"
    assert result["rejections"]["route_unavailable"] == 1


def test_no_supply_is_no_driver_even_during_outage(api, router):
    router.side_effect = DOWN
    assert api.match(payload())["status"] == "NO_DRIVER"


def needs_reassignment(api):
    body = payload()
    api.match(body)
    api.sql("UPDATE ride_requests SET status='RETRY_REQUIRED'")
    return body, f"/matching/{body['ride_id']}/reassign"


def test_failed_reassignment_can_be_retried(api, router):
    api.driver("a")
    _, path = needs_reassignment(api)
    router.side_effect = DOWN
    for _ in range(5):  # Repeats must not burn the retry allowance.
        api.post(path, {"attempt": 0}, 503)
    router.side_effect = None
    result = api.post(path, {"attempt": 0})
    assert result["status"] == "DRIVER_RECOMMENDED" and result["attempt"] == 1
    api.post(path, {"attempt": 0}, 409)  # Finished attempts stay finished.


def test_resume_cannot_skip_attempts(api, router):
    api.driver("a")
    _, path = needs_reassignment(api)
    router.side_effect = DOWN
    api.post(path, {"attempt": 0}, 503)
    api.post(path, {"attempt": 7}, 409)


def test_retry_limit(api, monkeypatch):
    monkeypatch.setattr(settings, "MAX_MATCHING_RETRIES", 2)
    api.driver("a")
    _, path = needs_reassignment(api)
    for attempt in (0, 1):
        api.post(path, {"attempt": attempt})
        api.sql("UPDATE ride_requests SET status='RETRY_REQUIRED'")
    assert api.post(path, {"attempt": 2}, 409)["detail"] == "retry_not_allowed"


def test_first_request_cannot_be_reassigned_while_pending(api, router):
    api.driver("a")
    router.side_effect = DOWN
    body = payload()
    api.match(body, 503)
    api.post(f"/matching/{body['ride_id']}/reassign", {"attempt": 0}, 409)


@pytest.mark.parametrize(
    "profile,state",
    [
        (dict(is_active=False), None),
        (dict(documents_verified=False), None),
        (dict(vehicle_type="CAR"), None),
        (dict(vehicle_capacity=1), None),
        (dict(duty=["SCHEDULED"]), None),
        ({}, dict(state_version=1, state="OFFLINE")),
        ({}, dict(state_version=1, state="PAUSED")),
        ({}, dict(state_version=1, state="SUSPENDED")),
        ({}, dict(state_version=1, state="BUSY", active_ride_id="other")),
    ],
)
def test_ineligible_drivers_are_never_offered(api, profile, state):
    api.driver("a", profile=profile, state=state)
    assert api.match(payload(passengers=2))["status"] == "NO_DRIVER"


def test_stale_gps_is_excluded(api):
    api.driver("a")
    api.sql("UPDATE driver_locations SET event_at=now()-interval '10 minutes'")
    assert api.match(payload())["status"] == "NO_DRIVER"


def test_gps_going_stale_during_routing(api, router, monkeypatch):
    monkeypatch.setattr(settings, "DRIVER_LOCATION_MAX_AGE_SECONDS", 1)
    api.driver("a")

    async def slow(_):
        await asyncio.sleep(1.2)
        return route()

    router.side_effect = slow
    result = api.match(payload())
    assert result["status"] == "NO_DRIVER" and result["rejections"]["stale"] == 1


def test_candidate_cap(api, monkeypatch):
    monkeypatch.setattr(settings, "MAX_DRIVER_CANDIDATES", 3)
    for i in range(6):
        api.driver(f"d{i}", 17.681 + i * 0.0005)
    result = api.match(payload(limit=3))
    assert [m["driver_id"] for m in result["matches"]] == ["d0", "d1", "d2"]


@pytest.mark.parametrize(
    "changes",
    [
        dict(pickup=dict(latitude=91, longitude=83)),
        dict(pickup=dict(latitude="NaN", longitude=83)),
        dict(vehicle_type="JET"),
        dict(ride_id="has space"),
        dict(ride_id="x'; DROP TABLE drivers;--"),
        dict(ride_id="x" * 101),
        dict(passengers=0),
        dict(limit=999),
        dict(radius_km=0),
        dict(traffic_level="gridlock"),
        dict(requested_at="2026-01-01T10:00:00"),
        dict(unknown_field=1),
    ],
)
def test_bad_input_is_422_and_writes_nothing(api, changes):
    api.match(payload() | changes, 422)
    assert api.sql("SELECT count(*) FROM ride_requests")[0][0] == 0


def test_replay_and_conflicting_replay(api, router):
    api.driver("a")
    body = payload()
    first = api.match(body)
    assert api.match(body) == first and router.await_count == 1
    api.match(body | dict(passengers=2), 409)


def test_wrong_or_missing_token(api):
    for header in ("", "Bearer wrong", "Basic " + "t" * 40, "Bearer " + "t" * 39):
        response = api.client.get(
            "/api/v1/matching/x/status", headers={"Authorization": header}
        )
        assert response.status_code == 401


def test_gps_traffic_cannot_block_matching(api, monkeypatch):
    api.driver("a")
    matching_access._calls.clear()
    matching_access._location_calls.clear()
    monkeypatch.setattr(settings, "MATCHING_RPM", 5)
    monkeypatch.setattr(settings, "LOCATION_RPM", 10)
    codes = []
    for _ in range(15):
        body = dict(driver_id="a", accuracy=5, timestamp=now().isoformat())
        codes.append(
            api.client.post(
                "/api/v1/drivers/location",
                json=body | dict(latitude=17.681, longitude=83.22),
            ).status_code
        )
    assert codes == [200] * 10 + [429] * 5
    assert api.match(payload())["status"] == "DRIVER_RECOMMENDED"


def test_batch_never_shares_a_driver(api):
    api.driver("a")
    api.driver("b", 17.682)
    pairs = api.post(
        "/matching/batch",
        dict(strategy="hungarian", requests=[payload() for _ in range(3)]),
    )
    chosen = [
        p["recommendation"]["driver_id"] for p in pairs if p["recommendation"]
    ]
    assert sorted(chosen) == ["a", "b"]
    assert api.sql("SELECT count(*) FROM ride_requests")[0][0] == 0


def test_batch_survives_one_unroutable_pickup(api, router):
    api.driver("a")

    async def answer(request):
        if request.destination.latitude > 17.6805:
            raise DOWN
        return route()

    router.side_effect = answer
    ok, broken = payload(), payload(pickup=dict(latitude=17.681, longitude=83.22))
    broken["pickup"] = dict(latitude=17.6808, longitude=83.22)
    pairs = api.post("/matching/batch", dict(requests=[ok, broken]))
    assert [bool(p["recommendation"]) for p in pairs] == [True, False]
    router.side_effect = DOWN
    api.post("/matching/batch", dict(requests=[payload()]), 503)


def test_scheduled_ride_activation_recovers_from_outage(api, router):
    api.driver("a", profile=dict(duty=["INSTANT", "SCHEDULED"]))
    body = payload(ride_type="SCHEDULED", scheduled_at=now() + timedelta(hours=1))
    assert api.match(body)["status"] == "SCHEDULED"
    path = f"/matching/{body['ride_id']}/activate"
    api.post(path, {}, 409)
    api.sql(
        "UPDATE ride_requests SET payload=jsonb_set(jsonb_set(payload::jsonb,"
        "'{scheduled_at}',to_jsonb(now()-interval '1 minute')),"
        "'{requested_at}',to_jsonb(now()-interval '2 minutes'))"
    )
    router.side_effect = DOWN
    api.post(path, {}, 503)
    router.side_effect = None
    assert api.post(path, {})["status"] == "DRIVER_RECOMMENDED"


def test_search_returns_the_nearest_drivers_in_order(api):
    from random import Random

    from app.database.connection import SessionLocal
    from app.repositories.driver_matching_repository import (
        driver_matching_repository as repo,
    )

    from .helpers import booking

    rng = Random(3)
    spots = {
        f"d{i}": (17.68 + rng.uniform(-0.03, 0.03), 83.22 + rng.uniform(-0.03, 0.03))
        for i in range(40)
    }
    for key, (lat, lon) in spots.items():
        api.driver(key, lat, lon)
    with SessionLocal() as db:
        everyone = repo.find_candidates(db, booking(), 20, limit=50)
        nearest = repo.find_candidates(db, booking(), 20, limit=10)
    distances = [r["distance_km"] for r in everyone]
    assert len(everyone) == 40 and distances == sorted(distances)
    assert [r["driver_id"] for r in nearest] == [
        r["driver_id"] for r in everyone[:10]
    ]


@pytest.mark.parametrize("held", ["RESERVED", "OFFERED"])
def test_gps_and_expiry_cannot_release_hold(api, held):
    api.driver("held", state=dict(state_version=3, state=held, active_ride_id="ride",
                                  reserved_until=(now() + timedelta(minutes=1)).isoformat()))
    path = "/drivers/held/availability"
    assert api.get(path)["state"] == held
    assert api.client.put("/api/v1" + path, json={"state_version": 2, "state": "AVAILABLE"}).status_code == 409
    api.sql("UPDATE drivers SET reserved_until=now()-interval '1 minute'")
    assert api.match(payload())["status"] == "NO_DRIVER"
    assert api.client.put("/api/v1" + path, json={"state_version": 4, "state": "AVAILABLE"}).status_code == 200
    assert api.match(payload())["status"] == "DRIVER_RECOMMENDED"


def test_availability_changes_while_routing(api, router):
    api.driver("a")
    api.driver("b", 17.682)

    async def change(_):
        api.sql("UPDATE drivers SET state='PAUSED' WHERE driver_id='a'")
        return route()

    router.side_effect = change
    result = api.match(payload())
    assert [m["driver_id"] for m in result["matches"]] == ["b"]
    assert result["matches"][0]["rank"] == 1
    assert result["rejections"]["eligibility_changed"] == 1


def test_migrated_constraints_and_spatial_index(api):
    assert api.sql("SELECT 1 FROM pg_indexes WHERE tablename='driver_locations' AND indexdef ILIKE '%using gist (location)%'")
    assert api.sql("SELECT count(*) FROM pg_constraint WHERE conrelid='driver_match_results'::regclass AND contype='f'")[0][0] == 2
    assert api.sql("SELECT 1 FROM pg_constraint WHERE conname='uq_attempt_driver' AND contype='u'")

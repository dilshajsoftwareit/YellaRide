"""Dispatch, callbacks, training labels and every state transition."""

from datetime import timedelta
from types import SimpleNamespace
from unittest.mock import Mock
from uuid import uuid4

import pytest
from fastapi import HTTPException

from app.matching import dispatch as ops
from app.matching.dispatch import TRANSITIONS, authority
from app.schemas.driver_matching import now
from app.schemas.matching_event import Event, Offer

from .helpers import payload

STATUSES = [
    "PENDING", "SCHEDULED", "DRIVER_RECOMMENDED", "NO_DRIVER", "RESERVING",
    "RESERVED", "OFFERED", "ACCEPTED", "CONFIRMED", "PICKED_UP", "COMPLETED",
    "CANCELLED", "DRIVER_CANCELLED", "RETRY_REQUIRED",
]


@pytest.mark.parametrize("status", STATUSES)
@pytest.mark.parametrize("kind", sorted(TRANSITIONS))
def test_every_event_in_every_state(monkeypatch, status, kind):
    expired = kind == "OFFER_EXPIRED"
    ride = SimpleNamespace(
        id=1, ride_id="r", driver_id="d", offer_id="o", attempt=0, status=status,
        expires_at=now() + timedelta(seconds=-1 if expired else 60),
    )
    monkeypatch.setattr(ops, "lookup", lambda *_: ride)
    monkeypatch.setattr(ops, "record", lambda *_: None)
    db = Mock()
    db.get.return_value = None
    event = Event(
        event_id="e", ride_id="r", driver_id="d", offer_id="o", kind=kind,
        actual_pickup_minutes=3 if kind == "PICKED_UP" else None,
    )
    allowed, target = TRANSITIONS[kind]
    if status in allowed:
        assert ops.handle(db, event).status == target
    else:
        with pytest.raises(HTTPException) as error:
            ops.handle(db, event)
        assert error.value.status_code == 409 and ride.status == status
        db.commit.assert_not_called()


class Spring:
    def __init__(self, busy=(), fail=()):
        self.calls, self.busy, self.fail = [], set(busy), list(fail)

    def send(self, operation, ride):
        self.calls.append((operation, ride.driver_id))
        if operation in self.fail:
            self.fail.remove(operation)
            raise HTTPException(503, "retry_same_operation")
        if operation == "reserve":
            if ride.driver_id in self.busy:
                return None
            self.busy.add(ride.driver_id)
            return Offer(offer_id=uuid4().hex, expires_at=now() + timedelta(seconds=30))


def recommended(api, spring, drivers="ab"):
    from app.main import app

    for i, key in enumerate(drivers):
        api.driver(key, 17.681 + i * 0.002)
    app.dependency_overrides[authority] = lambda: spring
    body = payload()
    api.match(body)
    return body, f"/matching/{body['ride_id']}"


def test_conflict_falls_through_to_next_driver(api):
    spring = Spring(busy="a")
    _, base = recommended(api, spring)
    status = api.post(base + "/dispatch", {"attempt": 0})
    assert status["status"] == "OFFERED" and status["driver_id"] == "b"
    assert api.sql("SELECT driver_id FROM driver_match_results WHERE selected") == [("b",)]


def test_driver_revalidated_after_reservation_before_dispatch(api):
    class MutatingSpring(Spring):
        def send(self, operation, ride):
            result = super().send(operation, ride)
            if operation == "reserve":
                api.sql(
                    "UPDATE drivers SET state='PAUSED' WHERE driver_id=:driver",
                    driver=ride.driver_id,
                )
            return result

    spring = MutatingSpring()
    _, base = recommended(api, spring, "a")
    status = api.post(base + "/dispatch", {"attempt": 0})
    assert status["status"] == "RETRY_REQUIRED"
    assert status["driver_id"] is None
    assert all(operation != "dispatch" for operation, _ in spring.calls)


def test_every_driver_taken(api):
    spring = Spring(busy="ab")
    _, base = recommended(api, spring)
    status = api.post(base + "/dispatch", {"attempt": 0})
    assert status["status"] == "RETRY_REQUIRED" and status["driver_id"] is None
    result = api.post(base + "/reassign", {"attempt": 0})
    assert result["status"] == "NO_DRIVER"  # Conflicted drivers stay excluded.


@pytest.mark.parametrize("failing", ["reserve", "dispatch"])
def test_lost_response_is_resumed_on_the_same_driver(api, failing):
    spring = Spring(fail=[failing])
    _, base = recommended(api, spring)
    api.post(base + "/dispatch", {"attempt": 0}, 503)
    assert api.post(base + "/dispatch", {"attempt": 0})["driver_id"] == "a"
    assert {driver for _, driver in spring.calls} == {"a"}


def test_wrong_attempt_and_unknown_ride(api):
    spring = Spring()
    _, base = recommended(api, spring)
    api.post(base + "/dispatch", {"attempt": 1}, 409)
    api.post("/matching/nope/dispatch", {"attempt": 0}, 404)
    assert spring.calls == []


def test_duplicate_and_reused_event_ids(api):
    spring = Spring()
    body, base = recommended(api, spring)
    offer = api.post(base + "/dispatch", {"attempt": 0})
    event = dict(
        event_id="e1", ride_id=body["ride_id"], driver_id="a",
        offer_id=offer["offer_id"], kind="DRIVER_ACCEPTED",
    )
    assert api.post("/matching/events", event) == api.post("/matching/events", event)
    api.post("/matching/events", event | dict(kind="DRIVER_REJECTED"), 409)
    count = api.sql("SELECT count(*) FROM matching_events WHERE event_id='e1'")
    assert count[0][0] == 1


def exported_labels():
    from app.database.connection import SessionLocal
    from app.matching.feedback import outcomes

    with SessionLocal() as db:
        return [r["accepted"] for r in outcomes(db)]


def expire(api, body, offer):
    api.sql("UPDATE ride_requests SET expires_at=now()-interval '1 second'")
    api.post(
        "/matching/events",
        dict(
            event_id="x", ride_id=body["ride_id"], driver_id="a",
            offer_id=offer, kind="OFFER_EXPIRED",
        ),
    )


def test_ignored_offer_is_a_refusal(api):
    body, base = recommended(api, Spring())
    offer = api.post(base + "/dispatch", {"attempt": 0})["offer_id"]
    expire(api, body, offer)
    assert exported_labels() == [0]


def test_undelivered_offer_is_not_a_refusal(api):
    body, base = recommended(api, Spring(fail=["dispatch"]))
    api.post(base + "/dispatch", {"attempt": 0}, 503)
    offer = api.get(base + "/status")["offer_id"]
    expire(api, body, offer)
    assert exported_labels() == []

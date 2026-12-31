from typing import Protocol

import httpx
from fastapi import HTTPException, Request
from pydantic import ValidationError

from app.core.config import settings
from app.core.matching_monitoring import metrics
from app.matching.records import lookup, record
from app.models.matching_event import MatchingEvent
from app.repositories.driver_matching_repository import (
    driver_matching_repository as repo,
)
from app.repositories.driver_matching_repository import validate_area
from app.schemas.driver_matching import Booking, now
from app.schemas.matching_event import Offer, Status


class Authority(Protocol):
    def send(self, operation: str, ride) -> Offer | None: ...


class Spring:
    def __init__(self, correlation_id=None):
        self.correlation_id = correlation_id

    def send(self, operation, ride):
        if not settings.SPRING_URL:
            raise HTTPException(503, "spring_disabled")
        key = f"{ride.ride_id}:{ride.attempt}:{ride.driver_id}:{operation}"
        try:
            response = httpx.post(
                settings.SPRING_URL.rstrip("/") + "/" + operation,
                headers={
                    "Authorization": "Bearer "
                    + settings.SPRING_TOKEN.get_secret_value(),
                    "Idempotency-Key": key,
                    **({"X-Request-ID": self.correlation_id} if self.correlation_id else {}),
                },
                timeout=2,
                trust_env=False,
                json=dict(
                    ride_id=ride.ride_id,
                    driver_id=ride.driver_id,
                    offer_id=ride.offer_id,
                    attempt=ride.attempt,
                    timeout_seconds=settings.DRIVER_OFFER_TIMEOUT_SECONDS,
                ),
            )
            if response.status_code == 409 and operation == "reserve":
                return None
            response.raise_for_status()
            return (
                Offer.model_validate_json(response.content)
                if operation == "reserve"
                else None
            )
        except (httpx.HTTPError, ValidationError):
            raise HTTPException(503, "retry_same_operation") from None


def authority(request: Request = None) -> Authority:
    if not settings.SPRING_URL:
        raise HTTPException(503, "spring_disabled")
    return Spring(request.state.cid if request else None)


def restore(ride):
    # Stored matching data deliberately omits passenger identity.
    return Booking.model_validate(
        ride.payload | {"passenger_id": "redacted"}, context={"restore": True}
    )


def dispatch(db, ride_id, attempt, client):
    ride = lookup(db, ride_id)
    if ride.attempt != attempt:
        raise HTTPException(409, "attempt_changed")
    if ride.status in ("OFFERED", "ACCEPTED", "CONFIRMED"):
        return Status.model_validate(ride)
    if ride.status not in ("DRIVER_RECOMMENDED", "RESERVING", "RESERVED"):
        raise HTTPException(409, "dispatch_not_allowed")
    request = restore(ride)
    validate_area(db, request)
    for match in ride.result["matches"]:
        driver_id = match["driver_id"]
        if ride.status == "DRIVER_RECOMMENDED":
            if not repo.find_candidates(db, request, only=driver_id):
                continue
            ride.driver_id = driver_id
            ride.status = "RESERVING"
            record(db, ride, ride.status)
            db.commit()
            ride = lookup(db, ride_id)
        if ride.attempt == attempt and ride.status in (
            "OFFERED",
            "ACCEPTED",
            "CONFIRMED",
        ):
            return Status.model_validate(ride)
        if ride.attempt != attempt or ride.status not in ("RESERVING", "RESERVED"):
            raise HTTPException(409, "ride_changed")
        if ride.driver_id != driver_id:
            continue
        if ride.status == "RESERVING":
            offer = client.send("reserve", ride)
            if not offer:
                metrics.count("conflicts")
                record(db, ride, "CONFLICT")
                ride.status = "DRIVER_RECOMMENDED"
                continue
            ride.status, ride.offer_id, ride.expires_at = (
                "RESERVED",
                offer.offer_id,
                offer.expires_at,
            )
            record(db, ride, "RESERVED")
            db.commit()
            ride = lookup(db, ride_id)
        if ride.attempt == attempt and ride.status in (
            "OFFERED",
            "ACCEPTED",
            "CONFIRMED",
        ):
            return Status.model_validate(ride)
        if ride.status != "RESERVED" or ride.attempt != attempt:
            raise HTTPException(409, "ride_changed")
        if ride.expires_at <= now():
            raise HTTPException(409, "expired_requires_spring_event")
        # Reservation and routing are deliberately separate operations. The
        # driver may have changed state while Spring was reserving the offer;
        # never dispatch a driver that is no longer eligible.
        if not repo.find_candidates(
            db,
            request,
            only=driver_id,
            limit=1,
            reserved_ride_id=ride.ride_id,
        ):
            metrics.count("dispatch_eligibility_changed")
            ride.status = "DRIVER_RECOMMENDED"
            record(db, ride, "DRIVER_UNAVAILABLE")
            ride.driver_id = ride.offer_id = ride.expires_at = None
            db.commit()
            ride = lookup(db, ride_id)
            continue
        client.send("dispatch", ride)
        from app.models.driver_match import DriverMatchResult

        db.query(DriverMatchResult).filter_by(
            ride_request_id=ride.id, attempt=ride.attempt, driver_id=ride.driver_id
        ).update({"selected": True})
        ride.status = "OFFERED"
        record(db, ride, "OFFERED")
        db.commit()
        return Status.model_validate(ride)
    ride.driver_id = None
    ride.status = "RETRY_REQUIRED"
    record(db, ride, ride.status)
    db.commit()
    return Status.model_validate(ride)


TRANSITIONS = {
    "DRIVER_ACCEPTED": ({"OFFERED"}, "ACCEPTED"),
    "DRIVER_REJECTED": ({"OFFERED"}, "RETRY_REQUIRED"),
    "OFFER_EXPIRED": ({"OFFERED", "RESERVED"}, "RETRY_REQUIRED"),
    "DRIVER_UNAVAILABLE": ({"OFFERED", "RESERVED", "ACCEPTED"}, "RETRY_REQUIRED"),
    "ASSIGNMENT_FAILED": ({"OFFERED", "RESERVED", "ACCEPTED"}, "RETRY_REQUIRED"),
    "RIDE_CONFIRMED": ({"ACCEPTED"}, "CONFIRMED"),
    "DRIVER_CANCELLED": ({"ACCEPTED", "CONFIRMED"}, "DRIVER_CANCELLED"),
    "PICKED_UP": ({"CONFIRMED"}, "PICKED_UP"),
    "COMPLETED": ({"PICKED_UP"}, "COMPLETED"),
    "PASSENGER_CANCELLED": (
        {
            "PENDING",
            "DRIVER_RECOMMENDED",
            "SCHEDULED",
            "RESERVING",
            "RESERVED",
            "OFFERED",
            "ACCEPTED",
            "RETRY_REQUIRED",
            "NO_DRIVER",
            "CONFIRMED",
        },
        "CANCELLED",
    ),
}


def handle(db, event):
    ride = lookup(db, event.ride_id)
    data = event.model_dump(mode="json")
    existing = db.get(MatchingEvent, event.event_id)
    if existing:
        if existing.data != data:
            raise HTTPException(409, "event_id_conflict")
        return Status.model_validate(ride)
    allowed, target = TRANSITIONS[event.kind]
    if ride.status not in allowed:
        raise HTTPException(409, "invalid_transition")
    if event.kind != "PASSENGER_CANCELLED" or event.offer_id or event.driver_id:
        if not ride.offer_id or (ride.driver_id, ride.offer_id) != (
            event.driver_id,
            event.offer_id,
        ):
            raise HTTPException(409, "offer_mismatch")
    if (
        event.kind in ("DRIVER_ACCEPTED", "DRIVER_REJECTED")
        and now() >= ride.expires_at
    ):
        raise HTTPException(409, "late_response")
    if event.kind == "OFFER_EXPIRED" and now() < ride.expires_at:
        raise HTTPException(409, "offer_still_active")
    if (event.kind == "PICKED_UP") != (event.actual_pickup_minutes is not None):
        raise HTTPException(422, "invalid_pickup_feedback")
    ride.status = target
    record(db, ride, event.kind, data, event.event_id)
    db.commit()
    metrics.count(event.kind)
    return Status.model_validate(ride)

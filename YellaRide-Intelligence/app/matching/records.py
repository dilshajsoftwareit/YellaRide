from hashlib import sha256
from uuid import uuid4

from fastapi import HTTPException
from geoalchemy2.elements import WKTElement
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert

from app.models.driver_match import DriverMatchResult
from app.models.matching_event import MatchingEvent
from app.models.ride_request import RideRequest


def lookup(db, ride_id, lock=True):
    query = (
        select(RideRequest)
        .filter_by(ride_id=ride_id)
        .execution_options(populate_existing=True)
    )
    ride = db.scalar(query.with_for_update() if lock else query)
    if not ride:
        raise HTTPException(404, "unknown_ride")
    return ride


def interrupted(ride):
    """A reassignment attempt that was claimed but never produced a result."""
    return ride.status == "PENDING" and ride.attempt > 0 and not ride.result


def record(db, ride, kind, data=None, event_id=None):
    db.add(
        MatchingEvent(
            event_id=event_id or uuid4().hex,
            ride_request_id=ride.id,
            kind=kind,
            attempt=ride.attempt,
            driver_id=ride.driver_id,
            offer_id=ride.offer_id,
            data=data or {},
        )
    )


def fingerprint(req):
    return sha256(req.model_dump_json().encode()).hexdigest()


def register(db, req):
    def point(coord):
        return WKTElement(f"POINT({coord.longitude} {coord.latitude})", srid=4326)

    digest = fingerprint(req)
    created = db.scalar(
        insert(RideRequest)
        .values(
            ride_id=req.ride_id,
            fingerprint=digest,
            requested_at=req.requested_at,
            pickup_location=point(req.pickup),
            destination_location=point(req.destination),
            payload=req.model_dump(mode="json", exclude={"passenger_id"}),
            status="PENDING",
        )
        .on_conflict_do_nothing(index_elements=["ride_id"])
        .returning(RideRequest.id)
    )
    ride = lookup(db, req.ride_id)
    if digest != ride.fingerprint:
        raise HTTPException(409, "ride_payload_conflict")
    if created:
        record(db, ride, "REQUESTED")
    return ride


def persist(db, ride, response, snapshots):
    response.attempt = ride.attempt
    ride.status = response.status
    ride.result = response.model_dump(mode="json")
    ride.driver_id = (
        response.recommended_driver.driver_id if response.recommended_driver else None
    )
    for match in response.matches:
        db.add(
            DriverMatchResult(
                ride_request_id=ride.id,
                attempt=ride.attempt,
                driver_id=match.driver_id,
                match_score=match.match_score,
                rank=match.rank,
                distance_km=match.distance_km,
                eta_minutes=match.eta_minutes,
                selected=False,
                snapshot=dict(
                    features=snapshots[match.driver_id],
                    prediction=match.model_dump(exclude={"driver_name"}),
                ),
            )
        )
    record(db, ride, ride.status, {"rejections": response.rejections})
    db.commit()

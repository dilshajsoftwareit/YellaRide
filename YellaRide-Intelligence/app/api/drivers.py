from anyio import from_thread
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.core.matching_access import authorize, authorize_location
from app.database.connection import get_db
from app.matching.cache import cached, save
from app.models.driver import Driver
from app.repositories.driver_repository import driver_repository
from app.schemas.driver import (
    Availability,
    DriverLocationRequest,
    Identifier,
    LocationAck,
    NearbyDriversRequest,
    Profile,
    Statistics,
)
from app.schemas.driver_matching import now

router = APIRouter(prefix="/api/v1/drivers", tags=["Driver Location Intelligence"])


def get_driver(db, driver_id, lock=False):
    driver = db.get(Driver, driver_id, with_for_update=lock)
    if not driver:
        raise HTTPException(404, "unknown_driver")
    return driver


@router.post("/location")
def update_driver_location(
    request: DriverLocationRequest, http: Request, db: Session = Depends(get_db)
) -> LocationAck:
    authorize_location(http)
    get_driver(db, request.driver_id, True)
    return driver_repository.update_location(db, request)


@router.post("/nearby")
def find_nearby_drivers(
    request: NearbyDriversRequest, http: Request, db: Session = Depends(get_db)
):
    authorize(http)
    drivers = driver_repository.find_nearby(db, request)
    return dict(
        total_drivers=len(drivers),
        radius_km=request.radius_km,
        distance_type="geographical",
        drivers=drivers,
    )


def sync(db, driver_id, body, key):
    d = get_driver(db, driver_id, True)
    if getattr(body, key) <= getattr(d, key):
        if type(body).model_validate(d) == body:
            return body
        raise HTTPException(409, "stale_version")
    for field, value in body.model_dump().items():
        setattr(d, field, value)
    if isinstance(body, Profile):
        d.acceptance_rate = d.accepted_rides / max(
            1, d.accepted_rides + d.rejected_rides
        )
    elif body.reserved_until and body.reserved_until <= now():
        raise HTTPException(409, "expired_reservation")
    db.commit()
    return body


@router.put("/{driver_id}/profile", dependencies=[Depends(authorize)])
def put_profile(
    driver_id: Identifier, profile: Profile, db: Session = Depends(get_db)
) -> Profile:
    db.execute(insert(Driver).values(driver_id=driver_id).on_conflict_do_nothing())
    return sync(db, driver_id, profile, "profile_version")


@router.get("/{driver_id}/profile", dependencies=[Depends(authorize)])
def profile(driver_id: Identifier, db: Session = Depends(get_db)) -> Profile:
    return Profile.model_validate(get_driver(db, driver_id))


@router.put("/{driver_id}/availability", dependencies=[Depends(authorize)])
def put_state(
    driver_id: Identifier, state: Availability, db: Session = Depends(get_db)
) -> Availability:
    return sync(db, driver_id, state, "state_version")


@router.get("/{driver_id}/availability", dependencies=[Depends(authorize)])
def availability(driver_id: Identifier, db: Session = Depends(get_db)) -> Availability:
    return Availability.model_validate(get_driver(db, driver_id))


@router.get("/{driver_id}/statistics", dependencies=[Depends(authorize)])
def statistics(driver_id: Identifier, db: Session = Depends(get_db)) -> Statistics:
    from sqlalchemy import select

    version = db.scalar(select(Driver.profile_version).filter_by(driver_id=driver_id))
    if version is None:
        raise HTTPException(404, "unknown_driver")
    db.commit()
    key = f"stats:{driver_id}:{version}"
    hit = from_thread.run(cached, key, Statistics)
    if hit:
        return hit
    d = get_driver(db, driver_id)
    key = f"stats:{driver_id}:{d.profile_version}"
    result = Statistics(
        acceptance_rate=d.acceptance_rate,
        completion_rate=d.completed_rides / max(1, d.accepted_rides),
        utilization=d.active_seconds / max(1, d.online_seconds),
        idle_seconds=d.idle_seconds,
    )
    db.commit()
    from_thread.run(save, key, result)
    return result

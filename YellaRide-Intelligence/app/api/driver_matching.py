from time import monotonic

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.matching_access import authorize
from app.database.connection import get_db
from app.matching.dispatch import authority, dispatch, handle, restore
from app.matching.feedback import summary
from app.matching.optimization import assign
from app.matching.records import fingerprint, interrupted, lookup
from app.ml.registry import load
from app.models.ride_request import RideRequest
from app.repositories.driver_matching_repository import (
    driver_matching_repository as repo,
)
from app.repositories.driver_matching_repository import validate_area
from app.schemas.driver_matching import (
    Batch,
    Booking,
    DriverMatchingRequest,
    DriverMatchingResponse,
    Identifier,
    Pair,
    Validation,
    now,
)
from app.schemas.matching_event import Action, Event, Status
from app.services.driver_matching_service import driver_matching_service as service

router = APIRouter(
    prefix="/api/v1/matching",
    tags=["AI Driver Matching"],
    dependencies=[Depends(authorize)],
)


@router.post("/validate-request")
def validate(request: Booking, db: Session = Depends(get_db)) -> Validation:
    region = validate_area(db, request)
    ride = db.query(RideRequest).filter_by(ride_id=request.ride_id).first()
    if ride and fingerprint(request) != ride.fingerprint:
        raise HTTPException(409, "ride_payload_conflict")
    return Validation(
        ride_id=request.ride_id,
        status=ride.status if ride else "VALID",
        service_area_id=region,
    )


@router.post("/drivers")
def match_drivers(
    request: DriverMatchingRequest, db: Session = Depends(get_db)
) -> DriverMatchingResponse:
    return service.match(db, request)


@router.get("/{ride_id}/status")
def status(ride_id: Identifier, db: Session = Depends(get_db)) -> Status:
    return Status.model_validate(lookup(db, ride_id, False))


@router.post("/{ride_id}/dispatch")
def send(
    ride_id: Identifier,
    action: Action,
    db: Session = Depends(get_db),
    client=Depends(authority),
) -> Status:
    return dispatch(db, ride_id, action.attempt, client)


@router.post("/{ride_id}/activate")
def activate(
    ride_id: Identifier, db: Session = Depends(get_db)
) -> DriverMatchingResponse:
    return service.match(db, restore(lookup(db, ride_id)), activate=True)


@router.post("/{ride_id}/reassign")
def retry(
    ride_id: Identifier, action: Action, db: Session = Depends(get_db)
) -> DriverMatchingResponse:
    ride = lookup(db, ride_id)
    resuming = ride.attempt == action.attempt + 1 and interrupted(ride)
    if ride.attempt != action.attempt and not resuming:
        raise HTTPException(409, "attempt_changed")
    return service.match(db, restore(ride), retry=True)


@router.post("/events")
def callback(event: Event, db: Session = Depends(get_db)) -> Status:
    return handle(db, event)


@router.get("/models/health")
def health() -> dict:
    return dict(
        enabled=settings.ML_INFERENCE_ENABLED,
        version=settings.MODEL_VERSION,
        ready=bool(settings.ML_INFERENCE_ENABLED and load(settings.MODEL_VERSION)),
    )


@router.get("/metrics")
def metrics(db: Session = Depends(get_db)) -> dict:
    return summary(db)


@router.post("/batch")
def batch(body: Batch, db: Session = Depends(get_db)) -> list[Pair]:
    """Preview only. No reservation or writes."""
    deadline = monotonic() + settings.MATCH_TIMEOUT
    choices, outages = [], 0
    for req in body.requests:
        if db.query(RideRequest).filter_by(ride_id=req.ride_id).first():
            raise HTTPException(409, "already_matching")
        try:
            response, _ = service.recommend(
                db,
                req.model_copy(update={"limit": settings.MAX_DRIVER_CANDIDATES}),
                validate_area(db, req),
                deadline=deadline,
            )
        except HTTPException as exc:
            if exc.detail != "routing_unavailable":
                raise
            # One unroutable pickup must not discard the other pairings.
            outages += 1
            if outages == len(body.requests):
                raise
            choices.append({})
            continue
        choices.append({m.driver_id: m for m in response.matches})
    edges = []
    for req, row in zip(body.requests, choices):
        eligible = {d["driver_id"] for d in repo.find_candidates(db, req, ids=list(row))} if row else set()
        edges.append({k: m.match_score for k, m in row.items() if k in eligible})
    selection = assign(
        edges,
        [(now() - r.requested_at).total_seconds() for r in body.requests],
        body.strategy,
    )
    if monotonic() >= deadline:
        raise HTTPException(504, "matching_timeout")
    return [
        Pair(ride_id=r.ride_id, recommendation=row.get(key))
        for r, row, key in zip(body.requests, choices, selection)
    ]


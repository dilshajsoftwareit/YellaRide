from fastapi import (
    APIRouter,
    Depends,
    HTTPException
)

from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

from app.database.connection import get_db

from app.schemas.driver import (
    DriverLocationRequest,
    NearbyDriversRequest
)

from app.repositories.driver_repository import (
    driver_repository
)


router = APIRouter(
    prefix="/api/v1/drivers",
    tags=["Driver Location Intelligence"]
)


@router.post("/location")
def update_driver_location(
    request: DriverLocationRequest,
    db: Session = Depends(get_db)
):

    try:

        return driver_repository.update_location(
            db,
            request
        )

    except SQLAlchemyError:

        db.rollback()

        raise HTTPException(
            status_code=503,
            detail="Database unavailable"
        )


@router.post("/nearby")
def find_nearby_drivers(
    request: NearbyDriversRequest,
    db: Session = Depends(get_db)
):

    try:

        drivers = driver_repository.find_nearby(
            db,
            request
        )

        return {
            "total_drivers": len(drivers),
            "radius_km": request.radius_km,
            "distance_type": "geographical",
            "drivers": drivers
        }

    except SQLAlchemyError:

        raise HTTPException(
            status_code=503,
            detail="Database unavailable"
        )
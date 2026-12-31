from fastapi import (
    APIRouter,
    Depends,
    HTTPException
)

from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

from app.database.connection import get_db

from app.schemas.service_area import (
    ServiceAreaRequest
)

from app.repositories.service_area_repository import (
    service_area_repository
)


router = APIRouter(
    prefix="/api/v1/service-areas",
    tags=["Service Area Intelligence"]
)


@router.post("/validate")
def validate_service_area(
    request: ServiceAreaRequest,
    db: Session = Depends(get_db)
):

    try:

        return service_area_repository.validate_location(
            db,
            request.latitude,
            request.longitude
        )

    except SQLAlchemyError:

        raise HTTPException(
            status_code=503,
            detail="Database unavailable"
        )

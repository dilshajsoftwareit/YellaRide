from fastapi import APIRouter

from app.schemas.gps import GPSFilterRequest
from app.services.gps_filter_service import gps_filter_service


router = APIRouter(
    prefix="/api/v1/gps",
    tags=["GPS Intelligence"]
)


@router.post("/filter")
def filter_gps(request: GPSFilterRequest):
    return gps_filter_service.filter_location(request)

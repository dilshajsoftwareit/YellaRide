from pydantic import BaseModel, Field

from app.schemas.location import Coordinates


class DriverLocationRequest(Coordinates):

    driver_id: str = Field(
        min_length=1,
        max_length=100
    )

    accuracy: float | None = Field(
        default=None,
        ge=0,
        allow_inf_nan=False
    )

    is_available: bool = False


class NearbyDriversRequest(Coordinates):

    radius_km: float = Field(
        default=3,
        gt=0,
        le=20
    )

    limit: int = Field(
        default=20,
        ge=1,
        le=100
    )
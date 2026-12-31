
from datetime import datetime
from typing import Optional

from pydantic import Field, field_validator

from app.schemas.eta import (
    MultiStopETARequest as BaseMultiStopETARequest,
    MultiStopETALeg as BaseMultiStopETALeg,
    MultiStopETAResponse as BaseMultiStopETAResponse,
)


# ==========================================================
# Multi-Stop ETA Request
# ==========================================================

class MultiStopETARequest(BaseMultiStopETARequest):

    departure_time: Optional[datetime] = None

    @field_validator("departure_time")
    @classmethod
    def validate_departure_time(cls, value):

        if value is not None and value.utcoffset() is None:

            raise ValueError(
                "Departure time must include a timezone"
            )

        return value


# ==========================================================
# Multi-Stop ETA Leg
# ==========================================================

class MultiStopETALeg(BaseMultiStopETALeg):

    stop_duration_seconds: float = Field(
        default=0,
        ge=0,
    )

    cumulative_distance_meters: float = Field(
        ...,
        ge=0,
    )

    cumulative_duration_seconds: float = Field(
        ...,
        ge=0,
    )

    departure_time: datetime

    estimated_arrival_time: datetime

    cached: bool = False


# ==========================================================
# Multi-Stop ETA Response
# ==========================================================

class MultiStopETAResponse(BaseMultiStopETAResponse):

    legs: list[MultiStopETALeg] = Field(
        ...,
        min_length=1,
    )

    total_travel_duration_seconds: float = Field(
        ...,
        ge=0,
    )

    total_stops: int = Field(
        ...,
        ge=0,
    )

    total_legs: int = Field(
        ...,
        ge=1,
    )

    departure_time: datetime

    estimated_arrival_time: datetime

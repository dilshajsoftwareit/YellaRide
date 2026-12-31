from typing import Literal

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field

from app.schemas.driver_matching import Identifier


class Offer(BaseModel):
    offer_id: Identifier
    expires_at: AwareDatetime


class Action(BaseModel):
    attempt: int = Field(ge=0, le=20)


class Status(Action):
    model_config = ConfigDict(from_attributes=True)
    ride_id: Identifier
    status: str
    driver_id: str | None
    offer_id: str | None
    expires_at: AwareDatetime | None


class Event(BaseModel):
    model_config = ConfigDict(extra="forbid")
    event_id: Identifier
    ride_id: Identifier
    driver_id: Identifier | None = None
    offer_id: Identifier | None = None
    kind: Literal[
        "DRIVER_ACCEPTED",
        "DRIVER_REJECTED",
        "OFFER_EXPIRED",
        "DRIVER_UNAVAILABLE",
        "PASSENGER_CANCELLED",
        "ASSIGNMENT_FAILED",
        "RIDE_CONFIRMED",
        "DRIVER_CANCELLED",
        "PICKED_UP",
        "COMPLETED",
    ]
    actual_pickup_minutes: float | None = Field(None, ge=0, le=1440)
    waiting_seconds: float | None = Field(None, ge=0, le=86400)

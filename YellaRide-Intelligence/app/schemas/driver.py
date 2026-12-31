from typing import Annotated, Literal

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, model_validator

from app.schemas.driver_matching import Identifier, RideType, Vehicle
from app.schemas.location import Coordinates

Count = Annotated[int, Field(ge=0, le=2147483647)]


class DriverLocationRequest(Coordinates):
    driver_id: Identifier
    accuracy: float = Field(ge=0, allow_inf_nan=False)
    timestamp: AwareDatetime
    speed: float | None = Field(None, ge=0, le=150)
    heading: float | None = Field(None, ge=0, lt=360)
    is_available: bool | None = Field(None, deprecated=True)


class NearbyDriversRequest(Coordinates):
    radius_km: float = Field(3, gt=0, le=20)
    limit: int = Field(20, ge=1, le=100)


class Profile(BaseModel):
    model_config = ConfigDict(extra="forbid", from_attributes=True)
    profile_version: Count = Field(gt=0)
    driver_name: str | None = Field(None, max_length=150)
    vehicle_type: Vehicle
    vehicle_capacity: int = Field(ge=1, le=16)
    rating: float = Field(5, ge=0, le=5)
    documents_verified: bool
    is_active: bool
    duty: list[RideType] = Field(default=["INSTANT"], max_length=2)
    accepted_rides: Count = 0
    rejected_rides: Count = 0
    completed_rides: Count = 0
    cancelled_rides: Count = 0
    online_seconds: Count = 0
    idle_seconds: Count = 0
    active_seconds: Count = 0

    @model_validator(mode="after")
    def totals(self):
        if self.active_seconds + self.idle_seconds > self.online_seconds:
            raise ValueError("Invalid workload")
        if self.completed_rides + self.cancelled_rides > self.accepted_rides:
            raise ValueError("Invalid outcomes")
        return self


class Availability(BaseModel):
    model_config = ConfigDict(extra="forbid", from_attributes=True)
    state_version: Count
    state: Literal[
        "OFFLINE", "AVAILABLE", "RESERVED", "OFFERED", "BUSY", "PAUSED", "SUSPENDED"
    ]
    active_ride_id: Identifier | None = None
    reserved_until: AwareDatetime | None = None

    @model_validator(mode="after")
    def consistent(self):
        held = self.state in ("RESERVED", "OFFERED")
        if held != bool(self.reserved_until) or (held or self.state == "BUSY") != bool(
            self.active_ride_id
        ):
            raise ValueError("Inconsistent ride or expiration")
        return self


class Statistics(BaseModel):
    acceptance_rate: float
    completion_rate: float
    utilization: float
    idle_seconds: int


class LocationAck(BaseModel):
    driver_id: str
    h3_index: str
    status: str

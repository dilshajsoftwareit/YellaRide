from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal

from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    ValidationInfo,
    field_validator,
    model_validator,
)

from app.core.config import settings
from app.schemas.eta import TrafficLevel
from app.schemas.location import Coordinates

Identifier = Annotated[str, Field(pattern=r"^[a-zA-Z0-9_-]{1,100}$")]
Vehicle = Literal["BIKE", "AUTO", "CAR", "SUV"]
RideType = Literal["INSTANT", "SCHEDULED"]


def now():
    return datetime.now(UTC)


class DriverMatchingRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    pickup: Coordinates
    destination: Coordinates
    ride_id: Identifier | None = None
    passenger_id: Identifier | None = None
    vehicle_type: Vehicle | None = None
    ride_type: RideType = "INSTANT"
    requested_at: AwareDatetime = Field(default_factory=now)
    scheduled_at: AwareDatetime | None = None
    passengers: int = Field(1, ge=1, le=16)
    traffic_level: TrafficLevel = TrafficLevel.NORMAL
    radius_km: float = Field(
        default_factory=lambda: max(settings.radii),
        gt=0,
        le=settings.MAX_SEARCH_RADIUS_KM,
    )
    limit: int = Field(settings.TOP_K_DRIVERS, ge=1, le=settings.MAX_DRIVER_CANDIDATES)

    @field_validator("vehicle_type", "ride_type", mode="before")
    @classmethod
    def normalize(cls, v):
        return v.strip().upper() if isinstance(v, str) else v

    @field_validator("requested_at", "scheduled_at")
    @classmethod
    def utc(cls, v):
        return v.astimezone(UTC) if v else v

    @model_validator(mode="after")
    def validate_booking(self, info: ValidationInfo):
        if self.ride_id or self.passenger_id or self.ride_type == "SCHEDULED":
            if not (
                self.ride_id
                and self.passenger_id
                and self.vehicle_type
                and "requested_at" in self.model_fields_set
            ):
                raise ValueError("Booking requires both IDs, vehicle and requested_at")
        if self.requested_at > now() + timedelta(seconds=10):
            raise ValueError("Future request")
        if self.ride_type == "SCHEDULED":
            if (
                not self.scheduled_at
                or self.scheduled_at <= self.requested_at
                or (
                    self.scheduled_at <= now()
                    and not (info.context or {}).get("restore")
                )
            ):
                raise ValueError("Future schedule required")
        elif self.scheduled_at:
            raise ValueError("Unexpected schedule")
        return self


class Booking(DriverMatchingRequest):
    ride_id: Identifier
    passenger_id: Identifier
    vehicle_type: Vehicle
    requested_at: AwareDatetime


class DriverMatch(BaseModel):
    driver_id: str
    driver_name: str | None = None
    vehicle_type: Vehicle
    distance_km: float
    road_distance_km: float
    routing_eta_minutes: float
    pickup_eta_minutes: float
    eta_minutes: float
    eta_source: str
    confidence: str
    acceptance_probability: float
    cancellation_probability: float
    reliability_score: float
    idle_priority_score: float
    utilization: float
    components: dict[str, float]
    match_score: float
    rank: int
    model_version: str | None = None


class DriverMatchingResponse(BaseModel):
    ride_id: str | None = None
    status: str
    matching_strategy: str = "GREEDY_WEIGHTED"
    prediction_mode: str = "STATISTICAL_FALLBACK"
    total_candidates: int = 0
    eligible_candidates: int = 0
    rejections: dict[str, int] = {}
    recommended_driver: DriverMatch | None = None
    matches: list[DriverMatch] = []
    attempt: int = 0


class Validation(BaseModel):
    ride_id: str
    status: str
    service_area_id: int


class Batch(BaseModel):
    requests: list[Booking] = Field(min_length=1, max_length=20)
    strategy: Literal["greedy", "hungarian", "hungarian_coverage"] = settings.MATCHING_STRATEGY

    @model_validator(mode="after")
    def unique(self):
        if len({r.ride_id for r in self.requests}) != len(self.requests):
            raise ValueError("Duplicate ride")
        if any(r.ride_type != "INSTANT" for r in self.requests):
            raise ValueError("Scheduled rides excluded")
        return self


class Pair(BaseModel):
    ride_id: Identifier
    recommendation: DriverMatch | None

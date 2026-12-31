from enum import Enum

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.route_request import Coordinate


class WaypointType(str, Enum):

    ORIGIN = "origin"
    INTERMEDIATE = "intermediate"
    DESTINATION = "destination"


class WaypointModel(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        allow_inf_nan=False
    )


class JourneyPoint(WaypointModel):

    sequence: int = Field(ge=0)

    point_type: WaypointType

    coordinate: Coordinate


class PlannedLeg(WaypointModel):

    leg_index: int = Field(ge=0)

    origin: Coordinate

    destination: Coordinate

    straight_line_distance_meters: float = Field(
        ge=0
    )


class WaypointPlan(WaypointModel):

    points: list[JourneyPoint] = Field(
        min_length=2
    )

    legs: list[PlannedLeg] = Field(
        min_length=1
    )

    waypoint_count: int = Field(
        ge=0,
        le=10
    )

    total_straight_line_distance_meters: float = Field(
        ge=0
    )

    is_round_trip: bool = False


class JourneyMetrics(WaypointModel):

    total_distance_meters: float = Field(ge=0)

    total_duration_seconds: float = Field(ge=0)

    leg_count: int = Field(ge=1)

    cumulative_distances_meters: list[float]

    cumulative_durations_seconds: list[float]

    @property
    def total_distance_km(self) -> float:

        return round(
            self.total_distance_meters / 1000,
            3
        )

    @property
    def total_duration_minutes(self) -> float:

        return round(
            self.total_duration_seconds / 60,
            2
        )

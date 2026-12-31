
from datetime import datetime
from enum import Enum
from typing import Optional

from pydantic import BaseModel, Field

from app.schemas.eta import (
    ETACoordinate,
    ETAResponse,
    TrafficLevel,
    VehicleType,
)


# ==========================================================
# Journey Stage
# ==========================================================

class JourneyStage(str, Enum):

    PRE_TRIP = "pre_trip"
    IN_PROGRESS = "in_progress"


# ==========================================================
# Destination ETA Request
# ==========================================================

class DestinationETARequest(BaseModel):

    trip_id: Optional[str] = Field(
        default=None,
        min_length=1,
        max_length=100,
        pattern=r"^\S+$",
    )

    origin: ETACoordinate

    destination: ETACoordinate

    vehicle_type: VehicleType = VehicleType.CAR

    traffic_level: TrafficLevel = TrafficLevel.NORMAL

    journey_stage: JourneyStage = JourneyStage.PRE_TRIP

    departure_time: Optional[datetime] = None


# ==========================================================
# Destination ETA Response
# ==========================================================

class DestinationETAResponse(ETAResponse):

    trip_id: Optional[str] = None

    origin: ETACoordinate

    destination: ETACoordinate

    journey_stage: JourneyStage

    @property
    def destination_distance_meters(self) -> float:

        return self.distance_meters

    @property
    def destination_distance_km(self) -> float:

        return self.distance_km

    @property
    def destination_duration_seconds(self) -> float:

        return self.duration_seconds

    @property
    def destination_duration_minutes(self) -> float:

        return self.duration_minutes

    @property
    def estimated_destination_time(
        self,
    ) -> Optional[datetime]:

        return self.estimated_arrival_time

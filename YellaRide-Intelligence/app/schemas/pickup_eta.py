
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field

from app.schemas.eta import (
    ETACoordinate,
    ETAResponse,
    TrafficLevel,
    VehicleType,
)


# ==========================================================
# Pickup ETA Request
# ==========================================================

class PickupETARequest(BaseModel):

    driver_id: str = Field(
        min_length=1,
        max_length=100,
        pattern=r"^\S+$",
    )

    driver_location: ETACoordinate

    pickup_location: ETACoordinate

    vehicle_type: VehicleType = VehicleType.CAR

    traffic_level: TrafficLevel = TrafficLevel.NORMAL

    departure_time: Optional[datetime] = None


# ==========================================================
# Pickup ETA Response
# ==========================================================

class PickupETAResponse(ETAResponse):

    driver_id: str

    driver_location: ETACoordinate

    pickup_location: ETACoordinate

    @property
    def pickup_distance_meters(self) -> float:

        return self.distance_meters

    @property
    def pickup_distance_km(self) -> float:

        return self.distance_km

    @property
    def pickup_duration_seconds(self) -> float:

        return self.duration_seconds

    @property
    def pickup_duration_minutes(self) -> float:

        return self.duration_minutes

    @property
    def estimated_pickup_time(
        self,
    ) -> Optional[datetime]:

        return self.estimated_arrival_time

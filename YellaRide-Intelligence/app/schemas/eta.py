
from datetime import datetime
from enum import Enum
from typing import List, Optional


from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    model_validator,
)


# ==========================================================
# Common Schema Configuration
# ==========================================================

class ETABaseModel(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        allow_inf_nan=False,
    )


# ==========================================================
# Enumerations
# ==========================================================

class VehicleType(str, Enum):
    BIKE = "bike"
    AUTO = "auto"
    CAR = "car"
    SUV = "suv"


class TrafficLevel(str, Enum):
    NORMAL = "normal"
    MODERATE = "moderate"
    HEAVY = "heavy"
    SEVERE = "severe"


class DistanceType(str, Enum):
    AERIAL = "aerial"
    ROAD = "road"


class ETAProvider(str, Enum):
    OSRM = "osrm"
    ORS = "ors"
    FALLBACK = "fallback"


# ==========================================================
# Coordinate Schema
# ==========================================================

class ETACoordinate(ETABaseModel):
    latitude: float = Field(
        ...,
        ge=-90,
        le=90,
        description="Latitude in decimal degrees",
    )

    longitude: float = Field(
        ...,
        ge=-180,
        le=180,
        description="Longitude in decimal degrees",
    )


# ==========================================================
# Distance Schemas
# ==========================================================

class DistanceRequest(ETABaseModel):
    origin: ETACoordinate
    destination: ETACoordinate

    distance_type: DistanceType = DistanceType.ROAD
    vehicle_type: VehicleType = VehicleType.CAR


class DistanceResponse(ETABaseModel):
    origin: ETACoordinate
    destination: ETACoordinate

    distance_meters: float = Field(..., ge=0)
    distance_km: float = Field(..., ge=0)

    distance_type: DistanceType
    provider: Optional[ETAProvider] = None

    is_estimated: bool = False
    cached: bool = False


# ==========================================================
# Base ETA Schemas
# ==========================================================

class ETARequest(ETABaseModel):
    origin: ETACoordinate
    destination: ETACoordinate

    vehicle_type: VehicleType = VehicleType.CAR
    traffic_level: TrafficLevel = TrafficLevel.NORMAL

    departure_time: Optional[datetime] = None


class ETAResponse(ETABaseModel):
    distance_meters: float = Field(..., ge=0)
    distance_km: float = Field(..., ge=0)

    base_duration_seconds: float = Field(..., ge=0)
    duration_seconds: float = Field(..., ge=0)
    duration_minutes: float = Field(..., ge=0)

    vehicle_type: VehicleType
    traffic_level: TrafficLevel

    traffic_factor: float = Field(default=1.0, gt=0)

    provider: ETAProvider

    is_estimated: bool = False
    cached: bool = False

    estimated_arrival_time: Optional[datetime] = None

    traffic_adjusted_duration_seconds: Optional[float] = Field(
        default=None,
        ge=0,
    )


    correction_factor: float = Field(
        default=1.0,
        gt=0,
    )

    correction_seconds: float = Field(
        default=0.0,
    )

    correction_applied: bool = False


# ==========================================================
# Pickup ETA Schemas
# ==========================================================

class PickupETARequest(ETABaseModel):
    driver_id: str = Field(..., min_length=1, max_length=100)

    driver_location: ETACoordinate
    pickup_location: ETACoordinate

    vehicle_type: VehicleType = VehicleType.CAR
    traffic_level: TrafficLevel = TrafficLevel.NORMAL


class PickupETAResponse(ETABaseModel):
    driver_id: str

    driver_location: ETACoordinate
    pickup_location: ETACoordinate

    eta: ETAResponse


# ==========================================================
# Destination ETA Schemas
# ==========================================================

class DestinationETARequest(ETABaseModel):
    pickup_location: ETACoordinate
    destination_location: ETACoordinate

    vehicle_type: VehicleType = VehicleType.CAR
    traffic_level: TrafficLevel = TrafficLevel.NORMAL

    departure_time: Optional[datetime] = None


class DestinationETAResponse(ETABaseModel):
    pickup_location: ETACoordinate
    destination_location: ETACoordinate

    eta: ETAResponse


# ==========================================================
# Distance Matrix Schemas
# ==========================================================

class DistanceMatrixRequest(ETABaseModel):
    origins: List[ETACoordinate] = Field(
        ...,
        min_length=1,
        max_length=25,
    )

    destinations: List[ETACoordinate] = Field(
        ...,
        min_length=1,
        max_length=25,
    )

    vehicle_type: VehicleType = VehicleType.CAR
    traffic_level: TrafficLevel = TrafficLevel.NORMAL

    @model_validator(mode="after")
    def validate_matrix_size(self):
        total_pairs = len(self.origins) * len(self.destinations)

        if total_pairs > 100:
            raise ValueError(
                "Distance matrix cannot exceed 100 pairs"
            )

        return self


class DistanceMatrixElement(ETABaseModel):
    origin_index: int = Field(..., ge=0)
    destination_index: int = Field(..., ge=0)

    distance_meters: Optional[float] = Field(
        default=None,
        ge=0,
    )

    duration_seconds: Optional[float] = Field(
        default=None,
        ge=0,
    )

    reachable: bool = True

    provider: Optional[ETAProvider] = None
    error: Optional[str] = None


class DistanceMatrixResponse(ETABaseModel):
    origin_count: int = Field(..., ge=1)
    destination_count: int = Field(..., ge=1)

    elements: List[DistanceMatrixElement]

    cached: bool = False


# ==========================================================
# Multi-Stop ETA Schemas
# ==========================================================

class MultiStopETARequest(ETABaseModel):
    waypoints: List[ETACoordinate] = Field(
        ...,
        min_length=2,
        max_length=25,
    )

    vehicle_type: VehicleType = VehicleType.CAR
    traffic_level: TrafficLevel = TrafficLevel.NORMAL

    stop_duration_seconds: float = Field(
        default=0,
        ge=0,
        le=3600,
    )


class MultiStopETALeg(ETABaseModel):
    leg_index: int = Field(..., ge=0)

    origin: ETACoordinate
    destination: ETACoordinate

    distance_meters: float = Field(..., ge=0)
    duration_seconds: float = Field(..., ge=0)

    provider: ETAProvider
    is_estimated: bool = False


class MultiStopETAResponse(ETABaseModel):
    total_distance_meters: float = Field(..., ge=0)
    total_distance_km: float = Field(..., ge=0)

    total_duration_seconds: float = Field(..., ge=0)
    total_duration_minutes: float = Field(..., ge=0)

    total_stop_duration_seconds: float = Field(
        default=0,
        ge=0,
    )

    legs: List[MultiStopETALeg] = Field(
        ...,
        min_length=1,
    )

    is_estimated: bool = False
    cached: bool = False

from enum import Enum

from pydantic import BaseModel, ConfigDict, Field


class VehicleCategory(str, Enum):

    BIKE = "bike"
    AUTO = "auto"
    MINI = "mini"
    SEDAN = "sedan"
    CAR = "car"
    SUV = "suv"
    BICYCLE = "bicycle"
    PEDESTRIAN = "pedestrian"


class RoutingProvider(str, Enum):

    OSRM = "osrm"
    ORS = "ors"


class ProfileModel(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        frozen=True
    )


class VehicleProfile(ProfileModel):

    vehicle: VehicleCategory

    profile: str

    is_approximate: bool = False

    description: str


class ProviderCapability(ProfileModel):

    provider: RoutingProvider

    profile: str

    provider_profile: str

    max_waypoints: int = Field(ge=0)

    supports_alternatives: bool = False

    supports_steps: bool = True

    supports_multi_stop_alternatives: bool = False


class ProfileResolution(ProfileModel):

    vehicle: VehicleCategory | None = None

    provider: RoutingProvider

    profile: str

    provider_profile: str

    is_approximate: bool = False

    waypoint_count: int = Field(ge=0)

    alternatives_requested: bool = False

    warnings: tuple[str, ...] = ()


class CapabilityResult(ProfileModel):

    provider: RoutingProvider

    supported: bool

    reasons: tuple[str, ...] = ()

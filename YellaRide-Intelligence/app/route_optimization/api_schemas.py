from typing import List, Optional

from pydantic import BaseModel, Field

from app.schemas.eta import TrafficLevel
from .models import RoutePreference
from .rerouting_models import ReroutingReason


class CoordinateSchema(BaseModel):

    latitude: float = Field(
        ge=-90,
        le=90,
        allow_inf_nan=False,
    )

    longitude: float = Field(
        ge=-180,
        le=180,
        allow_inf_nan=False,
    )


class OptimizationRequestSchema(BaseModel):
    model_config = {"extra": "forbid"}
    traffic_level: TrafficLevel = TrafficLevel.NORMAL

    origin: CoordinateSchema
    destination: CoordinateSchema

    preference: RoutePreference = (
        RoutePreference.BALANCED
    )

    alternatives: int = Field(
        default=3,
        ge=1,
        le=5,
        strict=True,
    )


class RouteSchema(BaseModel):

    route_id: str = Field(min_length=1)
    provider: str = Field(min_length=1)

    distance_meters: float = Field(
        gt=0,
        allow_inf_nan=False,
    )

    duration_seconds: float = Field(
        gt=0,
        allow_inf_nan=False,
    )

    eta_seconds: Optional[float] = Field(
        default=None,
        gt=0,
        allow_inf_nan=False,
    )

    score: Optional[float] = Field(
        default=None,
        ge=0,
        allow_inf_nan=False,
    )

    geometry: List[CoordinateSchema] = Field(
        default_factory=list
    )


class RouteMetadata(BaseModel):
    requested_routes: int = 3
    total_candidates: int = 0
    provider_counts: dict[str, int] = Field(default_factory=dict)
    provider_status: dict[str, str] = Field(default_factory=dict)
    duration_source: str = "provider_duration"
    cache_status: str = "bypass"


class OptimizationResponseSchema(RouteMetadata):

    selected_route: RouteSchema

    alternative_routes: List[RouteSchema]

    preference: RoutePreference

    total_routes: int

    processing_time_ms: float


class AlternativesResponseSchema(RouteMetadata):

    routes: List[RouteSchema]

    total_routes: int

    preference: RoutePreference


class ReroutingRequestSchema(BaseModel):

    current_location: CoordinateSchema

    active_route: RouteSchema

    previous_eta_seconds: Optional[float] = Field(
        default=None,
        ge=0,
        allow_inf_nan=False,
    )

    current_eta_seconds: Optional[float] = Field(
        default=None,
        ge=0,
        allow_inf_nan=False,
    )

    seconds_since_last_reroute: Optional[float] = Field(
        default=None,
        ge=0,
        allow_inf_nan=False,
    )

    gps_accuracy_meters: Optional[float] = Field(
        default=None,
        ge=0,
        allow_inf_nan=False,
    )


class ReroutingResponseSchema(BaseModel):

    should_reroute: bool

    reason: ReroutingReason

    deviation_meters: float

    eta_increase_seconds: float

    eta_increase_percent: float
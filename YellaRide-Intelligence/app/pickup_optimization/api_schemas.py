from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, StrictBool

from app.route_optimization.models import Coordinate
from .models import PickupCandidate, PickupOptimizationRequest, PickupOptimizationResponse
from .validation import PickupValidationResult

EXAMPLE = dict(
    driver_id="local-driver",
    driver_location=dict(latitude=17.715, longitude=83.29),
    passenger_location=dict(latitude=17.72, longitude=83.30),
    gps_accuracy_meters=8, max_walking_distance_meters=200,
    allow_alternative_pickup=True,
)


class Point(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False, strict=True)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


class PickupInput(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False, strict=True,
                              str_strip_whitespace=True, json_schema_extra={"examples": [EXAMPLE]})
    driver_id: str = Field(min_length=1, max_length=128)
    driver_location: Point
    passenger_location: Point
    gps_accuracy_meters: float | None = Field(None, ge=0)
    max_walking_distance_meters: float = Field(200, ge=0)
    allow_alternative_pickup: StrictBool = True
    mode: Literal["live", "demo"] = "live"

    def domain(self):
        return PickupOptimizationRequest(
            self.driver_id, Coordinate(**self.driver_location.model_dump()),
            Coordinate(**self.passenger_location.model_dump()), self.gps_accuracy_meters,
            self.allow_alternative_pickup, self.max_walking_distance_meters,
        )


class ValidationOutput(BaseModel):
    is_valid: bool
    optimization_allowed: bool
    gps_accuracy_level: str
    direct_distance_meters: float
    effective_walking_limit_meters: float
    warnings: list[str]
    metadata: dict
    processing_time_ms: float


class CandidateOutput(BaseModel):
    original_candidate: PickupCandidate
    alternative_candidates: list[PickupCandidate]
    validation: PickupValidationResult
    evaluation: Literal["access_only"]
    warnings: list[str]
    metadata: dict
    processing_time_ms: float


class PickupOutput(BaseModel):
    original_candidate: PickupCandidate
    recommended_candidate: PickupCandidate | None
    alternative_candidates: list[PickupCandidate]
    status: str
    requires_passenger_confirmation: bool
    processing_time_ms: float
    metadata: dict
    decision_reasons: list[str]
    warnings: list[str]
    eta_savings_seconds: float | None
    distance_savings_meters: float | None
    effective_savings_seconds: float | None

    @classmethod
    def from_result(cls, result: PickupOptimizationResponse):
        return cls(**vars(result), eta_savings_seconds=result.eta_savings_seconds,
                   distance_savings_meters=result.distance_savings_meters)


class PickupCollection(BaseModel):
    type: Literal["FeatureCollection"]
    features: list[dict]
    result: PickupOutput

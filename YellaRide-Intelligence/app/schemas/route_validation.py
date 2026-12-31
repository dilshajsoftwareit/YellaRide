from enum import Enum

from pydantic import BaseModel, ConfigDict, Field


class ValidationSeverity(str, Enum):

    ERROR = "error"
    WARNING = "warning"


class ValidationCode(str, Enum):

    INVALID_GEOMETRY = "invalid_geometry"

    GEOMETRY_FORMAT_MISMATCH = "geometry_format_mismatch"

    ORIGIN_MISMATCH = "origin_mismatch"

    DESTINATION_MISMATCH = "destination_mismatch"

    INVALID_ROUTE_LEGS = "invalid_route_legs"

    DISTANCE_MISMATCH = "distance_mismatch"

    DURATION_MISMATCH = "duration_mismatch"

    IMPOSSIBLE_DISTANCE = "impossible_distance"

    INVALID_DURATION = "invalid_duration"

    UNREALISTIC_SPEED = "unrealistic_speed"

    GEOMETRY_LENGTH_MISMATCH = "geometry_length_mismatch"

    DUPLICATE_ROUTE = "duplicate_route"

    PROFILE_MISMATCH = "profile_mismatch"

    ALTERNATIVE_LIMIT_EXCEEDED = "alternative_limit_exceeded"


class RouteValidationConfig(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        frozen=True,
        allow_inf_nan=False
    )

    endpoint_tolerance_meters: float = Field(
        default=100,
        ge=0
    )

    waypoint_tolerance_meters: float = Field(
        default=100,
        ge=0
    )

    distance_tolerance_meters: float = Field(
        default=10,
        ge=0
    )

    distance_tolerance_ratio: float = Field(
        default=0.02,
        ge=0,
        le=1
    )

    duration_tolerance_seconds: float = Field(
        default=5,
        ge=0
    )

    duration_tolerance_ratio: float = Field(
        default=0.02,
        ge=0,
        le=1
    )

    minimum_distance_tolerance_meters: float = Field(
        default=100,
        ge=0
    )

    minimum_distance_tolerance_ratio: float = Field(
        default=0.05,
        ge=0,
        le=1
    )

    geometry_length_tolerance_meters: float = Field(
        default=100,
        ge=0
    )

    geometry_length_tolerance_ratio: float = Field(
        default=0.20,
        ge=0,
        le=1
    )

    max_driving_speed_kmh: float = Field(
        default=160,
        gt=0
    )

    max_cycling_speed_kmh: float = Field(
        default=60,
        gt=0
    )

    max_walking_speed_kmh: float = Field(
        default=15,
        gt=0
    )


class ValidationIssue(BaseModel):

    code: ValidationCode

    severity: ValidationSeverity

    message: str

    route_id: str | None = None

    expected: float | None = None

    actual: float | None = None


class ValidationReport(BaseModel):

    issues: list[ValidationIssue] = Field(
        default_factory=list
    )

    checked_routes: int = Field(
        default=0,
        ge=0
    )

    @property
    def error_count(self) -> int:

        return sum(
            issue.severity == ValidationSeverity.ERROR
            for issue in self.issues
        )

    @property
    def warning_count(self) -> int:

        return sum(
            issue.severity == ValidationSeverity.WARNING
            for issue in self.issues
        )

    @property
    def is_valid(self) -> bool:

        return self.error_count == 0

    @property
    def quality_score(self) -> int:

        penalty = (
            self.error_count * 25
            + self.warning_count * 5
        )

        return max(0, 100 - penalty)

    def to_dict(self) -> dict:

        result = self.model_dump(mode="json")

        result.update({
            "is_valid": self.is_valid,
            "error_count": self.error_count,
            "warning_count": self.warning_count,
            "quality_score": self.quality_score
        })

        return result

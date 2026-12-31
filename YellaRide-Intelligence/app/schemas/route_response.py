from datetime import datetime, timezone
from typing import Literal
from uuid import UUID, uuid4

from typing_extensions import Self

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    model_validator
)

from app.schemas.route_request import (
    Coordinate,
    RoutingProfile,
    GeometryFormat
)


class ResponseModel(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        allow_inf_nan=False
    )


class GeoJSONLineString(ResponseModel):
    type: Literal["LineString"] = "LineString"

    coordinates: list[tuple[float, float]] = Field(
        min_length=2
    )

    @model_validator(mode="after")
    def validate_coordinates(self) -> Self:

        for longitude, latitude in self.coordinates:
            Coordinate(
                latitude=latitude,
                longitude=longitude
            )

        return self


class RouteGeometry(ResponseModel):

    format: GeometryFormat

    data: GeoJSONLineString | str

    @model_validator(mode="after")
    def validate_geometry(self) -> Self:

        if self.format == GeometryFormat.GEOJSON:

            if not isinstance(self.data, GeoJSONLineString):
                raise ValueError(
                    "GeoJSON geometry requires a LineString"
                )

        else:

            if not isinstance(self.data, str):
                raise ValueError(
                    "Polyline geometry requires a string"
                )

            if not self.data.strip():
                raise ValueError(
                    "Encoded geometry cannot be empty"
                )

        return self


class RouteStep(ResponseModel):

    instruction: str = Field(min_length=1)

    distance_meters: float = Field(ge=0)

    duration_seconds: float = Field(ge=0)

    maneuver_type: str | None = None

    road_name: str | None = None

    location: Coordinate | None = None


class RouteLeg(ResponseModel):

    leg_index: int = Field(ge=0)

    origin: Coordinate

    destination: Coordinate

    distance_meters: float = Field(ge=0)

    duration_seconds: float = Field(ge=0)

    steps: list[RouteStep] = Field(
        default_factory=list
    )


class RouteSummary(ResponseModel):

    distance_meters: float = Field(ge=0)

    duration_seconds: float = Field(ge=0)

    @property
    def distance_km(self) -> float:
        return round(self.distance_meters / 1000, 3)

    @property
    def duration_minutes(self) -> float:
        return round(self.duration_seconds / 60, 2)


class Route(ResponseModel):

    route_id: UUID = Field(
        default_factory=uuid4
    )

    summary: RouteSummary

    geometry: RouteGeometry

    legs: list[RouteLeg] = Field(
        min_length=1
    )

    @model_validator(mode="after")
    def validate_leg_order(self) -> Self:

        for index, leg in enumerate(self.legs):

            if leg.leg_index != index:
                raise ValueError(
                    "Route legs must have sequential indexes"
                )

        return self


class RouteMetadata(ResponseModel):

    provider: str = Field(min_length=1)

    profile: RoutingProfile

    processing_time_ms: float = Field(ge=0)

    cached: bool = False

    generated_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc)
    )


class RouteResponse(ResponseModel):

    request_id: UUID = Field(
        default_factory=uuid4
    )

    status: Literal["success"] = "success"

    route: Route

    alternatives: list[Route] = Field(
        default_factory=list
    )

    metadata: RouteMetadata

    @model_validator(mode="after")
    def validate_route_ids(self) -> Self:

        route_ids = [
            self.route.route_id,
            *[
                route.route_id
                for route in self.alternatives
            ]
        ]

        if len(route_ids) != len(set(route_ids)):
            raise ValueError(
                "Route IDs must be unique"
            )

        return self

from enum import Enum
from typing_extensions import Self

from pydantic import BaseModel, ConfigDict, Field, model_validator


class RoutingProfile(str, Enum):
    DRIVING = "driving"
    CYCLING = "cycling"
    WALKING = "walking"


class GeometryFormat(str, Enum):
    GEOJSON = "geojson"
    POLYLINE = "polyline"
    POLYLINE6 = "polyline6"


class Coordinate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    latitude: float = Field(
        ...,
        ge=-90,
        le=90,
        allow_inf_nan=False,
        description="Latitude of the location"
    )

    longitude: float = Field(
        ...,
        ge=-180,
        le=180,
        allow_inf_nan=False,
        description="Longitude of the location"
    )

class RoutePreference(str, Enum):

    FASTEST = "fastest"
    SHORTEST = "shortest"
    BALANCED = "balanced"

class RouteRequest(BaseModel):
    preference: RoutePreference = RoutePreference.FASTEST

    max_alternatives: int = Field(
        default=2,
        ge=0,
        le=3,
        description="Maximum number of additional routes"
    )
    
    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={
            "example": {
                "origin": {
                    "latitude": 17.6868,
                    "longitude": 83.2185
                },
                "destination": {
                    "latitude": 17.7215,
                    "longitude": 83.3123
                },
                "waypoints": [],
                "profile": "driving",
                "alternatives": False,
                "geometry_format": "geojson",
                "include_steps": True
            }
        }
    )

    origin: Coordinate

    destination: Coordinate

    waypoints: list[Coordinate] = Field(
        default_factory=list,
        max_length=10,
        description="Intermediate stops in travel order"
    )

    profile: RoutingProfile = RoutingProfile.DRIVING

    alternatives: bool = False

    geometry_format: GeometryFormat = GeometryFormat.GEOJSON

    include_steps: bool = True

    @model_validator(mode="after")
    def validate_route(self) -> Self:

        points = [
            self.origin,
            *self.waypoints,
            self.destination
        ]

        for current, following in zip(points, points[1:]):
            if current == following:
                raise ValueError(
                    "Consecutive route locations must be different"
                )

        return self

from dataclasses import dataclass, field
from enum import Enum
from math import isfinite
from typing import List, Optional


class RoutePreference(str, Enum):
    FASTEST = "fastest"
    SHORTEST = "shortest"
    BALANCED = "balanced"


@dataclass(frozen=True)
class Coordinate:
    latitude: float
    longitude: float

    def __post_init__(self):
        if not -90 <= self.latitude <= 90:
            raise ValueError("Invalid latitude")

        if not -180 <= self.longitude <= 180:
            raise ValueError("Invalid longitude")


@dataclass
class RouteOptimizationRequest:
    origin: Coordinate
    destination: Coordinate
    preference: RoutePreference = RoutePreference.BALANCED
    alternatives: int = 3
    traffic_level: str = "normal"
    cache_status: str = "bypass"

    def __post_init__(self):
        self.preference = RoutePreference(self.preference)

        if type(self.alternatives) is not int:
            raise ValueError("Alternatives must be an integer")

        if not 1 <= self.alternatives <= 5:
            raise ValueError(
                "Alternatives must be between 1 and 5"
            )


@dataclass
class RouteCandidate:
    route_id: str
    distance_meters: float
    duration_seconds: float
    provider: str

    geometry: List[Coordinate] = field(
        default_factory=list
    )

    eta_seconds: Optional[float] = None
    score: Optional[float] = None
    traffic_aware: bool = False
    provider_counts: dict = field(default_factory=dict)
    provider_status: dict = field(default_factory=dict)

    def __post_init__(self):
        values = {
            "distance": self.distance_meters,
            "duration": self.duration_seconds,
            "ETA": self.eta_seconds,
            "score": self.score,
        }

        for name, value in values.items():
            if value is not None:
                if not isfinite(value) or value < 0:
                    raise ValueError(f"Invalid {name}")

        if not self.route_id.strip():
            raise ValueError("Route ID is required")

        if not self.provider.strip():
            raise ValueError("Provider is required")

    @property
    def distance_km(self) -> float:
        return round(self.distance_meters / 1000, 2)

    @property
    def duration_minutes(self) -> float:
        return round(self.duration_seconds / 60, 2)

    @property
    def effective_duration(self) -> float:
        if self.eta_seconds is not None:
            return self.eta_seconds

        return self.duration_seconds


@dataclass
class RouteOptimizationResponse:
    selected_route: RouteCandidate

    alternative_routes: List[RouteCandidate] = field(
        default_factory=list
    )

    preference: RoutePreference = RoutePreference.BALANCED
    processing_time_ms: float = 0.0
    metadata: dict = field(default_factory=dict)

    @property
    def total_routes(self) -> int:
        return 1 + len(self.alternative_routes)
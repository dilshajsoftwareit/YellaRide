from dataclasses import dataclass
from math import isfinite


@dataclass(frozen=True)
class PickupOptimizationConfig:

    # Scoring weights
    eta_weight: float = 0.45
    distance_weight: float = 0.20
    walking_weight: float = 0.25
    accessibility_weight: float = 0.10

    # Candidate generation
    search_radius_meters: float = 150.0
    max_walking_distance_meters: float = 200.0
    max_candidates: int = 5

    # Recommendation constraints
    min_eta_savings_seconds: float = 30.0
    max_gps_accuracy_meters: float = 100.0

    # Performance
    request_timeout_seconds: float = 10.0
    cache_ttl_seconds: int = 120

    # Feature controls
    enable_caching: bool = True
    enable_provider_fallback: bool = True
    require_passenger_confirmation: bool = True

    enabled: bool = True
    monitoring_enabled: bool = True
    visualization_enabled: bool = True
    demo_enabled: bool = False
    overall_timeout_seconds: float = 35.0
    endpoint_tolerance_meters: float = 25.0
    concurrency: int = 3
    registry_path: str = ""
    snapping_provider: str = "osrm"
    pedestrian_provider: str = "ors"
    cache_version: str = "v1"

    @classmethod
    def from_environment(cls):
        from dataclasses import fields
        from os import environ
        from dotenv import dotenv_values
        from pydantic import TypeAdapter
        from app.core.config import PROJECT_ROOT

        values = {**dotenv_values(PROJECT_ROOT / ".env.pickup"), **environ}
        options = {}
        for item in fields(cls):
            key = "M06_" + item.name.upper()
            if key in values:
                options[item.name] = TypeAdapter(item.type).validate_python(values[key])
        return cls(**options)

    def __post_init__(self):
        for flag in (self.enabled, self.enable_caching, self.monitoring_enabled,
                     self.demo_enabled, self.visualization_enabled, self.enable_provider_fallback):
            if type(flag) is not bool:
                raise ValueError("Invalid feature flag")
        if type(self.concurrency) is not int or not 1 <= self.concurrency <= 10:
            raise ValueError("Invalid pickup concurrency")
        if self.snapping_provider not in ("osrm", "disabled"):
            raise ValueError("Unsupported road provider")
        if self.pedestrian_provider not in ("ors", "disabled"):
            raise ValueError("Unsupported walking provider")
        if not self.cache_version.isalnum():
            raise ValueError("Invalid pickup cache version")
        if self.require_passenger_confirmation is not True:
            raise ValueError("Passenger confirmation is mandatory")


        weights = (
            self.eta_weight,
            self.distance_weight,
            self.walking_weight,
            self.accessibility_weight,
        )

        if any(
            isinstance(weight, bool) or not isfinite(weight) or weight < 0
            for weight in weights
        ):
            raise ValueError("Invalid pickup scoring weights")

        if abs(sum(weights) - 1.0) > 1e-6:
            raise ValueError(
                "Pickup scoring weights must sum to 1.0"
            )

        positive_values = {
            "Search radius": self.search_radius_meters,
            "Maximum walking distance":
                self.max_walking_distance_meters,
            "GPS accuracy": self.max_gps_accuracy_meters,
            "Overall timeout": self.overall_timeout_seconds,
            "Endpoint tolerance": self.endpoint_tolerance_meters,
            "Request timeout": self.request_timeout_seconds,
        }

        for name, value in positive_values.items():
            if isinstance(value, bool) or not isfinite(value) or value <= 0:
                raise ValueError(f"Invalid {name}")

        if (
            type(self.max_candidates) is not int
            or not 1 <= self.max_candidates <= 10
        ):
            raise ValueError("Invalid candidate limit")

        if (
            isinstance(self.min_eta_savings_seconds, bool)
            or not isfinite(self.min_eta_savings_seconds)
            or self.min_eta_savings_seconds < 0
        ):
            raise ValueError("Invalid minimum ETA savings")

        if (
            type(self.cache_ttl_seconds) is not int
            or self.cache_ttl_seconds <= 0
        ):
            raise ValueError("Invalid cache TTL")


DEFAULT_PICKUP_CONFIG = PickupOptimizationConfig()
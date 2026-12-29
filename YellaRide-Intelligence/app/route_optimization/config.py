from dataclasses import dataclass
from math import isfinite

@dataclass(frozen=True)
class RouteOptimizationConfig:
    duration_weight: float = 0.70
    distance_weight: float = 0.30

    max_alternatives: int = 5
    default_alternatives: int = 3

    request_timeout_seconds: float = 10.0
    cache_ttl_seconds: int = 300

    enable_eta_integration: bool = True
    enable_provider_fallback: bool = True

    def __post_init__(self):
        weights = (
            self.duration_weight,
            self.distance_weight,
        )

        if any(
            not isfinite(w) or w < 0
            for w in weights
        ):
            raise ValueError("Invalid scoring weights")

        if abs(sum(weights) - 1.0) > 1e-6:
            raise ValueError(
                "Scoring weights must sum to 1.0"
            )

        if not (
            1 <= self.default_alternatives
            <= self.max_alternatives <= 5
        ):
            raise ValueError("Invalid alternatives limit")

        if (
            not isfinite(self.request_timeout_seconds)
            or self.request_timeout_seconds <= 0
        ):
            raise ValueError("Invalid request timeout")

        if self.cache_ttl_seconds <= 0:
            raise ValueError("Invalid cache TTL")

DEFAULT_CONFIG = RouteOptimizationConfig()
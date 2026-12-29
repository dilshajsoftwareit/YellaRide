from dataclasses import dataclass
from math import isfinite


@dataclass(frozen=True)
class ReroutingConfig:

    deviation_threshold_meters: float = 100.0
    eta_increase_threshold_percent: float = 20.0
    eta_increase_threshold_seconds: float = 120.0
    cooldown_seconds: float = 30.0
    max_gps_accuracy_meters: float = 50.0

    def __post_init__(self):

        values = (
            self.deviation_threshold_meters,
            self.eta_increase_threshold_percent,
            self.eta_increase_threshold_seconds,
            self.cooldown_seconds,
            self.max_gps_accuracy_meters,
        )

        if any(
            not isfinite(value) or value <= 0
            for value in values
        ):
            raise ValueError(
                "Rerouting thresholds must be finite and positive"
            )


DEFAULT_REROUTING_CONFIG = ReroutingConfig()
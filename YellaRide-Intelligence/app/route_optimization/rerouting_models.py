from dataclasses import dataclass
from enum import Enum
from math import isfinite
from typing import Optional

from .models import Coordinate, RouteCandidate


class ReroutingReason(str, Enum):

    NONE = "none"
    ROUTE_DEVIATION = "route_deviation"
    ETA_INCREASE = "eta_increase"
    COOLDOWN_ACTIVE = "cooldown_active"
    INVALID_GEOMETRY = "invalid_geometry"
    POOR_GPS_ACCURACY = "poor_gps_accuracy"


@dataclass
class ReroutingRequest:

    current_location: Coordinate
    active_route: RouteCandidate

    previous_eta_seconds: Optional[float] = None
    current_eta_seconds: Optional[float] = None
    seconds_since_last_reroute: Optional[float] = None
    gps_accuracy_meters: Optional[float] = None

    def __post_init__(self):

        values = (
            self.previous_eta_seconds,
            self.current_eta_seconds,
            self.seconds_since_last_reroute,
            self.gps_accuracy_meters,
        )

        for value in values:

            if value is not None:
                if not isfinite(value) or value < 0:
                    raise ValueError(
                        "Rerouting values must be finite "
                        "and non-negative"
                    )


@dataclass
class ReroutingDecision:

    should_reroute: bool
    reason: ReroutingReason

    deviation_meters: float = 0.0
    eta_increase_seconds: float = 0.0
    eta_increase_percent: float = 0.0
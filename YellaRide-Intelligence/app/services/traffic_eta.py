
import math

from dataclasses import dataclass
from types import MappingProxyType
from typing import Mapping, Optional, Union

from app.schemas.eta import TrafficLevel


# ==========================================================
# Traffic Profile
# ==========================================================

@dataclass(frozen=True)
class TrafficProfile:

    traffic_level: TrafficLevel
    multiplier: float
    description: str

    def __post_init__(self):

        if not isinstance(
            self.traffic_level,
            TrafficLevel,
        ):
            raise ValueError("Invalid traffic level")

        if (
            not math.isfinite(self.multiplier)
            or self.multiplier < 1.0
        ):
            raise ValueError(
                "Traffic multiplier must be finite "
                "and at least 1.0"
            )


# ==========================================================
# Default Traffic Profiles
# ==========================================================

DEFAULT_TRAFFIC_PROFILES = MappingProxyType({

    TrafficLevel.NORMAL: TrafficProfile(
        traffic_level=TrafficLevel.NORMAL,
        multiplier=1.0,
        description="Normal traffic",
    ),

    TrafficLevel.MODERATE: TrafficProfile(
        traffic_level=TrafficLevel.MODERATE,
        multiplier=1.25,
        description="Moderate congestion",
    ),

    TrafficLevel.HEAVY: TrafficProfile(
        traffic_level=TrafficLevel.HEAVY,
        multiplier=1.5,
        description="Heavy congestion",
    ),

    TrafficLevel.SEVERE: TrafficProfile(
        traffic_level=TrafficLevel.SEVERE,
        multiplier=2.0,
        description="Severe congestion",
    ),
})


# ==========================================================
# Traffic Adjustment Result
# ==========================================================

@dataclass(frozen=True)
class TrafficAdjustmentResult:

    base_duration_seconds: float
    adjusted_duration_seconds: float
    delay_seconds: float

    traffic_level: TrafficLevel
    traffic_factor: float

    traffic_already_included: bool = False


# ==========================================================
# Traffic Adjustment Service
# ==========================================================

class TrafficETAService:

    def __init__(
        self,
        multiplier_overrides: Optional[
            Mapping[TrafficLevel, float]
        ] = None,
    ):

        self._profiles = dict(
            DEFAULT_TRAFFIC_PROFILES
        )

        if multiplier_overrides is not None:

            for level, multiplier in (
                multiplier_overrides.items()
            ):

                traffic_level = TrafficLevel(level)

                current_profile = self._profiles[
                    traffic_level
                ]

                self._profiles[traffic_level] = (
                    TrafficProfile(
                        traffic_level=traffic_level,
                        multiplier=multiplier,
                        description=(
                            current_profile.description
                        ),
                    )
                )

    # ------------------------------------------------------
    # Get Traffic Profile
    # ------------------------------------------------------

    def get_profile(
        self,
        traffic_level: Union[TrafficLevel, str],
    ) -> TrafficProfile:

        level = TrafficLevel(traffic_level)

        return self._profiles[level]

    # ------------------------------------------------------
    # Get Traffic Multiplier
    # ------------------------------------------------------

    def get_multiplier(
        self,
        traffic_level: Union[TrafficLevel, str],
    ) -> float:

        return self.get_profile(
            traffic_level
        ).multiplier

    # ------------------------------------------------------
    # List Traffic Profiles
    # ------------------------------------------------------

    def list_profiles(
        self,
    ) -> Mapping[TrafficLevel, TrafficProfile]:

        return MappingProxyType(
            dict(self._profiles)
        )

    # ------------------------------------------------------
    # Apply Traffic Adjustment
    # ------------------------------------------------------

    def adjust_duration(
        self,
        base_duration_seconds: float,
        traffic_level: Union[TrafficLevel, str],
        traffic_already_included: bool = False,
    ) -> TrafficAdjustmentResult:

        if (
            not math.isfinite(base_duration_seconds)
            or base_duration_seconds < 0
        ):
            raise ValueError(
                "Base duration must be finite "
                "and non-negative"
            )

        level = TrafficLevel(traffic_level)

        # Prevent double-counting traffic delays.
        if traffic_already_included:

            multiplier = 1.0

        else:

            multiplier = self.get_multiplier(level)

        adjusted_duration = (
            base_duration_seconds * multiplier
        )

        if not math.isfinite(adjusted_duration):

            raise ValueError(
                "Adjusted duration is too large"
            )

        delay = (
            adjusted_duration
            - base_duration_seconds
        )

        return TrafficAdjustmentResult(
            base_duration_seconds=(
                base_duration_seconds
            ),
            adjusted_duration_seconds=(
                adjusted_duration
            ),
            delay_seconds=delay,
            traffic_level=level,
            traffic_factor=multiplier,
            traffic_already_included=(
                traffic_already_included
            ),
        )

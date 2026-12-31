from dataclasses import dataclass, field
from enum import Enum
from math import isfinite
from typing import List, Optional

from app.route_optimization.models import Coordinate


class PickupCandidateType(str, Enum):

    ORIGINAL = "original"
    ROAD_SNAPPED = "road_snapped"
    NEARBY_ROAD = "nearby_road"
    DESIGNATED_PICKUP = "designated_pickup"


class AccessibilityStatus(str, Enum):

    ACCESSIBLE = "accessible"
    RESTRICTED = "restricted"
    UNKNOWN = "unknown"


class PickupOptimizationStatus(str, Enum):

    OPTIMIZED = "optimized"
    ORIGINAL_RETAINED = "original_retained"
    NO_VALID_CANDIDATE = "no_valid_candidate"


@dataclass(frozen=True)
class PickupOptimizationRequest:

    driver_id: str
    driver_location: Coordinate
    passenger_location: Coordinate

    gps_accuracy_meters: Optional[float] = None
    allow_alternative_pickup: bool = True
    max_walking_distance_meters: float = 200.0

    def __post_init__(self):

        if (
            not isinstance(self.driver_id, str)
            or not self.driver_id.strip()
        ):
            raise ValueError("Driver ID is required")

        if not isinstance(self.driver_location, Coordinate):
            raise ValueError("Invalid driver location")

        if not isinstance(self.passenger_location, Coordinate):
            raise ValueError("Invalid passenger location")

        if type(self.allow_alternative_pickup) is not bool:
            raise ValueError("Invalid alternative pickup permission")
        if isinstance(self.max_walking_distance_meters, bool) or isinstance(self.gps_accuracy_meters, bool):
            raise ValueError("Invalid numeric constraint")
        if self.gps_accuracy_meters is not None:
            if (
                not isfinite(self.gps_accuracy_meters)
                or self.gps_accuracy_meters < 0
            ):
                raise ValueError("Invalid GPS accuracy")

        if (
            not isfinite(self.max_walking_distance_meters)
            or self.max_walking_distance_meters < 0
        ):
            raise ValueError("Invalid maximum walking distance")


@dataclass
class PickupCandidate:

    candidate_id: str
    location: Coordinate
    candidate_type: PickupCandidateType

    accessibility: AccessibilityStatus = (
        AccessibilityStatus.UNKNOWN
    )

    driver_distance_meters: Optional[float] = None
    driver_eta_seconds: Optional[float] = None

    walking_distance_meters: Optional[float] = None
    walking_duration_seconds: Optional[float] = None

    accessibility_score: Optional[float] = None
    optimization_score: Optional[float] = None

    provider: Optional[str] = None

    geometry: List[Coordinate] = field(
        default_factory=list
    )

    metadata: dict = field(default_factory=dict)

    eligible: bool = False
    meets_recommendation_rules: bool = False
    decision_reasons: List[str] = field(default_factory=list)
    effective_pickup_seconds: Optional[float] = None
    driver_wait_seconds: Optional[float] = None
    passenger_wait_seconds: Optional[float] = None

    def __post_init__(self):

        if (
            not isinstance(self.candidate_id, str)
            or not self.candidate_id.strip()
        ):
            raise ValueError("Candidate ID is required")

        if not isinstance(self.location, Coordinate):
            raise ValueError("Invalid candidate location")

        self.candidate_type = PickupCandidateType(
            self.candidate_type
        )

        self.accessibility = AccessibilityStatus(
            self.accessibility
        )

        values = {
            "Driver distance": self.driver_distance_meters,
            "Driver ETA": self.driver_eta_seconds,
            "Walking distance": self.walking_distance_meters,
            "Walking duration": self.walking_duration_seconds,
        }

        for name, value in values.items():

            if value is not None:
                if isinstance(value, bool) or not isfinite(value) or value < 0:
                    raise ValueError(f"Invalid {name}")

        scores = {
            "Accessibility score": self.accessibility_score,
            "Optimization score": self.optimization_score,
        }

        for name, value in scores.items():

            if value is not None:
                if isinstance(value, bool) or not isfinite(value) or not 0 <= value <= 1:
                    raise ValueError(f"Invalid {name}")

    @property
    def driver_distance_km(self) -> Optional[float]:

        if self.driver_distance_meters is None:
            return None

        return round(
            self.driver_distance_meters / 1000, 2
        )

    @property
    def driver_eta_minutes(self) -> Optional[float]:

        if self.driver_eta_seconds is None:
            return None

        return round(
            self.driver_eta_seconds / 60, 2
        )

    @property
    def is_accessible(self) -> bool:

        return (
            self.accessibility
            == AccessibilityStatus.ACCESSIBLE
        )


@dataclass
class PickupOptimizationResponse:

    original_candidate: PickupCandidate

    recommended_candidate: Optional[PickupCandidate] = None

    alternative_candidates: List[PickupCandidate] = field(
        default_factory=list
    )

    status: PickupOptimizationStatus = (
        PickupOptimizationStatus.ORIGINAL_RETAINED
    )

    requires_passenger_confirmation: bool = False

    processing_time_ms: float = 0.0

    metadata: dict = field(default_factory=dict)

    warnings: List[str] = field(default_factory=list)
    decision_reasons: List[str] = field(default_factory=list)
    effective_savings_seconds: Optional[float] = None

    @property
    def eta_savings_seconds(self) -> Optional[float]:

        if self.recommended_candidate is None:
            return None

        original_eta = self.original_candidate.driver_eta_seconds
        recommended_eta = (
            self.recommended_candidate.driver_eta_seconds
        )

        if original_eta is None or recommended_eta is None:
            return None

        return round(original_eta - recommended_eta, 2)

    @property
    def distance_savings_meters(self) -> Optional[float]:

        if self.recommended_candidate is None:
            return None

        original_distance = (
            self.original_candidate.driver_distance_meters
        )

        recommended_distance = (
            self.recommended_candidate.driver_distance_meters
        )

        if (
            original_distance is None
            or recommended_distance is None
        ):
            return None

        return round(
            original_distance - recommended_distance, 2
        )

    @property
    def eta_savings_percentage(self) -> Optional[float]:

        savings = self.eta_savings_seconds
        original_eta = self.original_candidate.driver_eta_seconds

        if (
            savings is None
            or original_eta is None
            or original_eta <= 0
        ):
            return None

        return round(
            (savings / original_eta) * 100, 2
        )
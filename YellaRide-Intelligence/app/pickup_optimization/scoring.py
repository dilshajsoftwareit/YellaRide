from dataclasses import dataclass, field, replace
from math import isfinite
from typing import List, Optional, Tuple

from app.pickup_optimization.config import (
    PickupOptimizationConfig,
    DEFAULT_PICKUP_CONFIG,
)

from app.pickup_optimization.models import (
    PickupCandidate,
    PickupCandidateType,
    PickupOptimizationRequest,
    AccessibilityStatus,
)

from app.pickup_optimization.walking import (
    PickupWalkingResult,
)


@dataclass(frozen=True)
class PickupScoreBreakdown:

    eta_score: float
    distance_score: float
    walking_score: float
    accessibility_score: float

    final_score: float


@dataclass
class PickupScoringResult:

    original_candidate: PickupCandidate

    ranked_candidates: List[PickupCandidate] = field(
        default_factory=list
    )

    excluded_candidates: List[PickupCandidate] = field(
        default_factory=list
    )

    warnings: List[str] = field(
        default_factory=list
    )

    @property
    def best_candidate(
        self,
    ) -> Optional[PickupCandidate]:

        if not self.ranked_candidates:
            return None

        return self.ranked_candidates[0]

    @property
    def total_ranked(self) -> int:

        return len(self.ranked_candidates)


class PickupScoringEngine:

    def __init__(
        self,
        config: Optional[
            PickupOptimizationConfig
        ] = None,
    ):

        self.config = (
            config or DEFAULT_PICKUP_CONFIG
        )

    @staticmethod
    def is_valid_metric(value) -> bool:

        return (
            isinstance(value, (int, float))
            and not isinstance(value, bool)
            and isfinite(value)
            and value >= 0
        )

    @staticmethod
    def clamp(value: float) -> float:

        return max(0.0, min(1.0, value))

    @classmethod
    def normalize_inverse(
        cls,
        value: float,
        minimum: float,
        maximum: float,
    ) -> float:

        if maximum == minimum:
            return 1.0

        score = (
            (maximum - value)
            / (maximum - minimum)
        )

        return cls.clamp(score)

    @classmethod
    def calculate_walking_score(
        cls,
        distance: float,
        walking_limit: float,
    ) -> float:

        if walking_limit == 0:

            return 1.0 if distance == 0 else 0.0

        return cls.clamp(
            1.0 - distance / walking_limit
        )

    def validate_candidate(
        self,
        candidate: PickupCandidate,
        walking_limit: float,
        allow_alternative: bool = True,
    ) -> Tuple[bool, List[str]]:

        reasons = []

        is_original = (
            candidate.candidate_type
            == PickupCandidateType.ORIGINAL
        )

        if not is_original and not allow_alternative:

            reasons.append(
                "Alternative pickup disabled"
            )

        if (
            candidate.accessibility
            != AccessibilityStatus.ACCESSIBLE
        ):

            reasons.append(
                "Pickup accessibility unverified "
                "or restricted"
            )

        required_metrics = {
            "driver ETA": (
                candidate.driver_eta_seconds
            ),
            "driver distance": (
                candidate.driver_distance_meters
            ),
            "walking distance": (
                candidate.walking_distance_meters
            ),
            "walking duration": (
                candidate.walking_duration_seconds
            ),
            "accessibility score": (
                candidate.accessibility_score
            ),
        }

        for name, value in required_metrics.items():

            if not self.is_valid_metric(value):

                reasons.append(
                    f"Invalid or missing {name}"
                )

        if (
            self.is_valid_metric(
                candidate.accessibility_score
            )
            and candidate.accessibility_score > 1
        ):

            reasons.append(
                "Accessibility score outside range"
            )

        if (
            self.is_valid_metric(
                candidate.walking_distance_meters
            )
            and candidate.walking_distance_meters
            > walking_limit
        ):

            reasons.append(
                "Passenger walking limit exceeded"
            )

        if (
            candidate.metadata.get("routing_status")
            != "success"
        ):

            reasons.append(
                "Driving route not verified"
            )

        if (
            candidate.metadata.get("walking_status")
            != "success"
        ):

            reasons.append(
                "Walking route not verified"
            )

        if (
            candidate.metadata.get(
                "walking_distance_verified"
            )
            is not True
        ):

            reasons.append(
                "Walking distance not verified"
            )

        return not reasons, reasons

    def calculate_score(
        self,
        candidate: PickupCandidate,
        min_eta: float,
        max_eta: float,
        min_distance: float,
        max_distance: float,
        walking_limit: float,
    ) -> PickupScoreBreakdown:

        eta_score = self.normalize_inverse(
            candidate.driver_eta_seconds,
            min_eta,
            max_eta,
        )

        distance_score = self.normalize_inverse(
            candidate.driver_distance_meters,
            min_distance,
            max_distance,
        )

        walking_score = (
            self.calculate_walking_score(
                candidate.walking_distance_meters,
                walking_limit,
            )
        )

        accessibility_score = (
            candidate.accessibility_score
        )

        final_score = (
            eta_score * self.config.eta_weight
            + distance_score
            * self.config.distance_weight
            + walking_score
            * self.config.walking_weight
            + accessibility_score
            * self.config.accessibility_weight
        )

        return PickupScoreBreakdown(
            eta_score=round(eta_score, 6),
            distance_score=round(
                distance_score, 6
            ),
            walking_score=round(
                walking_score, 6
            ),
            accessibility_score=round(
                accessibility_score, 6
            ),
            final_score=round(
                self.clamp(final_score), 6
            ),
        )

    def score_candidates(
        self,
        request: PickupOptimizationRequest,
        walking_result: PickupWalkingResult,
    ) -> PickupScoringResult:

        walking_limit = min(
            request.max_walking_distance_meters,
            self.config.max_walking_distance_meters,
        )

        result = PickupScoringResult(
            original_candidate=(
                walking_result.original_candidate
            ),
            warnings=list(
                walking_result.warnings
            ),
        )

        eligible = []

        for candidate in (
            walking_result.eligible_candidates
        ):

            valid, reasons = (
                self.validate_candidate(
                    candidate,
                    walking_limit,
                    request.allow_alternative_pickup,
                )
            )

            if valid:

                eligible.append(candidate)

            else:

                metadata = dict(
                    candidate.metadata
                )

                metadata.update({
                    "scoring_status": "excluded",
                    "scoring_reasons": reasons,
                })

                result.excluded_candidates.append(
                    replace(
                        candidate,
                        optimization_score=None,
                        metadata=metadata,
                    )
                )

        if not eligible:

            result.warnings.append(
                "No eligible pickup candidates "
                "available for scoring"
            )

            return result

        eta_values = [
            candidate.driver_eta_seconds
            for candidate in eligible
        ]

        distance_values = [
            candidate.driver_distance_meters
            for candidate in eligible
        ]

        for candidate in eligible:

            breakdown = self.calculate_score(
                candidate=candidate,
                min_eta=min(eta_values),
                max_eta=max(eta_values),
                min_distance=min(distance_values),
                max_distance=max(distance_values),
                walking_limit=walking_limit,
            )

            metadata = dict(candidate.metadata)

            metadata.update({
                "scoring_status": "success",
                "score_breakdown": {
                    "eta_score": (
                        breakdown.eta_score
                    ),
                    "distance_score": (
                        breakdown.distance_score
                    ),
                    "walking_score": (
                        breakdown.walking_score
                    ),
                    "accessibility_score": (
                        breakdown.accessibility_score
                    ),
                    "final_score": (
                        breakdown.final_score
                    ),
                },
            })

            scored = replace(
                candidate,
                optimization_score=(
                    breakdown.final_score
                ),
                metadata=metadata,
            )

            result.ranked_candidates.append(
                scored
            )

        # Higher score is better.
        # Prefer less walking when scores are equal.
        result.ranked_candidates.sort(
            key=lambda candidate: (
                -candidate.optimization_score,
                candidate.walking_distance_meters,
                candidate.driver_eta_seconds,
                candidate.candidate_id,
            )
        )

        ranked = []

        for rank, candidate in enumerate(
            result.ranked_candidates,
            start=1,
        ):

            metadata = dict(candidate.metadata)

            metadata["optimization_rank"] = rank

            updated = replace(
                candidate,
                metadata=metadata,
            )

            ranked.append(updated)

            if (
                updated.candidate_id
                == result.original_candidate.candidate_id
            ):

                result.original_candidate = updated

        result.ranked_candidates = ranked

        return result
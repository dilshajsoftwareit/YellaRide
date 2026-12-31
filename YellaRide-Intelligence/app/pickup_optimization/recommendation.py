from dataclasses import dataclass
from time import perf_counter
from typing import Optional

from app.pickup_optimization.config import (
    PickupOptimizationConfig,
    DEFAULT_PICKUP_CONFIG,
)

from app.pickup_optimization.models import (
    PickupCandidate,
    PickupCandidateType,
    PickupOptimizationRequest,
    PickupOptimizationResponse,
    PickupOptimizationStatus,
    AccessibilityStatus,
)

from app.pickup_optimization.scoring import (
    PickupScoringResult,
    PickupScoringEngine,
)


@dataclass(frozen=True)
class PickupArrivalMetrics:

    driver_eta_seconds: float
    walking_duration_seconds: float
    effective_pickup_seconds: float
    driver_waiting_seconds: float
    passenger_waiting_seconds: float


class PickupRecommendationEngine:

    def __init__(
        self,
        config: Optional[
            PickupOptimizationConfig
        ] = None,
    ):

        self.config = (
            config or DEFAULT_PICKUP_CONFIG
        )

        self.scoring_engine = (
            PickupScoringEngine(self.config)
        )

    @staticmethod
    def calculate_arrival_metrics(
        candidate: PickupCandidate,
    ) -> PickupArrivalMetrics:

        driver_eta = candidate.driver_eta_seconds
        walking = candidate.walking_duration_seconds

        if not (
            PickupScoringEngine.is_valid_metric(
                driver_eta
            )
            and PickupScoringEngine.is_valid_metric(
                walking
            )
        ):

            raise ValueError(
                "Invalid arrival metrics"
            )

        return PickupArrivalMetrics(
            driver_eta_seconds=driver_eta,
            walking_duration_seconds=walking,
            effective_pickup_seconds=max(
                driver_eta,
                walking,
            ),
            driver_waiting_seconds=max(
                0.0,
                walking - driver_eta,
            ),
            passenger_waiting_seconds=max(
                0.0,
                driver_eta - walking,
            ),
        )

    def is_eligible(
        self,
        candidate: PickupCandidate,
        request: PickupOptimizationRequest,
    ) -> bool:

        walking_limit = min(
            request.max_walking_distance_meters,
            self.config.max_walking_distance_meters,
        )

        valid, _ = (
            self.scoring_engine.validate_candidate(
                candidate,
                walking_limit,
                request.allow_alternative_pickup,
            )
        )

        score = candidate.optimization_score

        return (
            valid
            and self.scoring_engine.is_valid_metric(
                score
            )
            and score <= 1.0
        )

    def compare_candidates(
        self,
        original: PickupCandidate,
        alternative: PickupCandidate,
    ) -> dict:

        original_metrics = (
            self.calculate_arrival_metrics(
                original
            )
        )

        alternative_metrics = (
            self.calculate_arrival_metrics(
                alternative
            )
        )

        return {
            "driver_eta_savings_seconds": (
                original_metrics.driver_eta_seconds
                - alternative_metrics.driver_eta_seconds
            ),
            "effective_pickup_savings_seconds": (
                original_metrics.effective_pickup_seconds
                - alternative_metrics.effective_pickup_seconds
            ),
            "driving_distance_savings_meters": (
                original.driver_distance_meters
                - alternative.driver_distance_meters
            ),
            "passenger_walking_distance_meters": (
                alternative.walking_distance_meters
            ),
            "passenger_walking_duration_seconds": (
                alternative.walking_duration_seconds
            ),
            "driver_waiting_seconds": (
                alternative_metrics.driver_waiting_seconds
            ),
            "passenger_waiting_seconds": (
                alternative_metrics.passenger_waiting_seconds
            ),
            "original_pickup_seconds": (
                original_metrics.effective_pickup_seconds
            ),
            "alternative_pickup_seconds": (
                alternative_metrics.effective_pickup_seconds
            ),
        }

    def recommend(
        self,
        request: PickupOptimizationRequest,
        scoring_result: PickupScoringResult,
    ) -> PickupOptimizationResponse:

        started = perf_counter()

        original = scoring_result.original_candidate

        warnings = list(scoring_result.warnings)

        alternatives = [
            candidate
            for candidate in
            scoring_result.ranked_candidates
            if (
                candidate.candidate_id
                != original.candidate_id
                and candidate.candidate_type
                != PickupCandidateType.ORIGINAL
                and self.is_eligible(
                    candidate,
                    request,
                )
            )
        ]

        rejected_reasons = {}

        def build_response(
            status,
            recommended,
            reason,
            comparison=None,
            confirmation=False,
        ):

            return PickupOptimizationResponse(
                original_candidate=original,
                recommended_candidate=recommended,
                alternative_candidates=alternatives,
                status=status,
                requires_passenger_confirmation=(
                    confirmation
                ),
                processing_time_ms=round(
                    (perf_counter() - started)
                    * 1000,
                    3,
                ),
                metadata={
                    "decision_reason": reason,
                    "comparison": comparison or {},
                    "warnings": warnings,
                    "rejected_reasons": (
                        rejected_reasons
                    ),
                    "minimum_eta_savings_seconds": (
                        self.config.min_eta_savings_seconds
                    ),
                    "confirmation_status": (
                        "pending"
                        if confirmation
                        else "not_required"
                    ),
                    "pickup_location_changed": False,
                    "physical_safety_verified": False,
                },
            )

        original_eligible = self.is_eligible(
            original,
            request,
        )

        # Do not recommend an unverified original
        # or claim optimization without a valid baseline.
        if not original_eligible:

            warnings.append(
                "Original pickup is not fully verified"
            )

            return build_response(
                status=(
                    PickupOptimizationStatus
                    .NO_VALID_CANDIDATE
                ),
                recommended=None,
                reason=(
                    "Original pickup requires verification"
                ),
            )

        if not request.allow_alternative_pickup:

            return build_response(
                status=(
                    PickupOptimizationStatus
                    .ORIGINAL_RETAINED
                ),
                recommended=original,
                reason=(
                    "Passenger disabled alternative pickup"
                ),
            )

        if not alternatives:

            return build_response(
                status=(
                    PickupOptimizationStatus
                    .ORIGINAL_RETAINED
                ),
                recommended=original,
                reason=(
                    "No eligible alternative pickup found"
                ),
            )

        for alternative in alternatives:

            reasons = []

            if (
                alternative.optimization_score
                <= original.optimization_score
            ):

                reasons.append(
                    "Alternative score does not "
                    "improve the original score"
                )

            original_source = original.metadata.get(
                "duration_source"
            )

            alternative_source = (
                alternative.metadata.get(
                    "duration_source"
                )
            )

            if (
                original_source is None
                or alternative_source is None
                or original_source != alternative_source
            ):

                reasons.append(
                    "ETA duration sources are not comparable"
                )

            comparison = self.compare_candidates(
                original,
                alternative,
            )

            if (
                comparison[
                    "driver_eta_savings_seconds"
                ]
                < self.config.min_eta_savings_seconds
            ):

                reasons.append(
                    "Insufficient driver ETA savings"
                )

            if (
                comparison[
                    "effective_pickup_savings_seconds"
                ]
                < self.config.min_eta_savings_seconds
            ):

                reasons.append(
                    "Insufficient effective pickup savings"
                )

            if (
                comparison[
                    "effective_pickup_savings_seconds"
                ] <= 0
            ):

                reasons.append(
                    "Alternative does not reduce pickup time"
                )

            if reasons:

                rejected_reasons[
                    alternative.candidate_id
                ] = reasons

                continue

            # Every alternative remains a proposal
            # until the passenger confirms it.
            return build_response(
                status=(
                    PickupOptimizationStatus.OPTIMIZED
                ),
                recommended=alternative,
                reason=(
                    "Alternative improves pickup "
                    "score and arrival time"
                ),
                comparison=comparison,
                confirmation=True,
            )

        return build_response(
            status=(
                PickupOptimizationStatus
                .ORIGINAL_RETAINED
            ),
            recommended=original,
            reason=(
                "Alternatives do not provide "
                "sufficient pickup improvement"
            ),
        )
    
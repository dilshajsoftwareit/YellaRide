from dataclasses import dataclass, field, replace
from typing import List, Optional, Protocol

from app.route_optimization.models import Coordinate

from app.pickup_optimization.models import (
    PickupCandidate,
    AccessibilityStatus,
)

from app.pickup_optimization.candidates import (
    PickupCandidateGenerationResult,
)

from app.pickup_optimization.exceptions import (
    PickupProviderError,
)


@dataclass(frozen=True)
class RoadAccessInformation:

    road_type: Optional[str] = None
    road_name: Optional[str] = None

    vehicle_access: Optional[bool] = None
    stopping_allowed: Optional[bool] = None

    is_private: Optional[bool] = None
    is_designated_pickup: bool = False

    source: str = "unknown"
    pedestrian_access: Optional[bool] = None
    verified_at: Optional[str] = None
    expires_at: Optional[str] = None


@dataclass(frozen=True)
class AccessibilityEvaluation:

    status: AccessibilityStatus
    score: Optional[float]

    reasons: tuple = ()

    @property
    def is_eligible(self) -> bool:

        return (
            self.status
            == AccessibilityStatus.ACCESSIBLE
        )


class RoadInformationProvider(Protocol):

    async def get_road_information(
        self,
        location: Coordinate,
    ) -> Optional[RoadAccessInformation]:
        ...


class UnknownRoadInformationProvider:

    async def get_road_information(
        self,
        location: Coordinate,
    ) -> Optional[RoadAccessInformation]:

        return None


@dataclass
class PickupAccessibilityResult:

    original_candidate: PickupCandidate

    eligible_candidates: List[PickupCandidate] = field(
        default_factory=list
    )

    restricted_candidates: List[PickupCandidate] = field(
        default_factory=list
    )

    unknown_candidates: List[PickupCandidate] = field(
        default_factory=list
    )

    warnings: List[str] = field(
        default_factory=list
    )

    @property
    def total_evaluated(self) -> int:

        return (
            len(self.eligible_candidates)
            + len(self.restricted_candidates)
            + len(self.unknown_candidates)
        )


class PickupAccessibilityEvaluator:

    RESTRICTED_ROAD_TYPES = {
        "motorway",
        "motorway_link",
        "trunk",
        "trunk_link",
        "footway",
        "cycleway",
        "pedestrian",
        "steps",
        "path",
        "bridleway",
        "construction",
    }

    ROAD_SCORES = {
        "residential": 0.90,
        "living_street": 0.85,
        "service": 0.80,
        "unclassified": 0.75,
        "tertiary": 0.70,
        "secondary": 0.60,
        "primary": 0.50,
    }

    def __init__(
        self,
        road_provider: Optional[
            RoadInformationProvider
        ] = None,
    ):

        self.road_provider = (
            road_provider
            if road_provider is not None
            else UnknownRoadInformationProvider()
        )

    def evaluate_road(
        self,
        information: Optional[
            RoadAccessInformation
        ],
    ) -> AccessibilityEvaluation:

        if information is None:

            return AccessibilityEvaluation(
                status=AccessibilityStatus.UNKNOWN,
                score=None,
                reasons=(
                    "Road information unavailable",
                ),
            )

        road_type = (
            information.road_type or ""
        ).strip().lower()

        restrictions = []

        if road_type in self.RESTRICTED_ROAD_TYPES:

            restrictions.append(
                f"Restricted road type: {road_type}"
            )

        if information.vehicle_access is False:

            restrictions.append(
                "Vehicle access prohibited"
            )

        if information.stopping_allowed is False:

            restrictions.append(
                "Stopping prohibited"
            )

        if information.is_private is True:

            restrictions.append(
                "Private road access"
            )

        if information.pedestrian_access is False:
            restrictions.append("Pedestrian access prohibited")

        if restrictions:

            return AccessibilityEvaluation(
                status=AccessibilityStatus.RESTRICTED,
                score=0.0,
                reasons=tuple(restrictions),
            )

        missing_information = []

        if road_type not in self.ROAD_SCORES:

            missing_information.append(
                "Road classification unverified"
            )

        if information.vehicle_access is not True:

            missing_information.append(
                "Vehicle access unverified"
            )

        if information.stopping_allowed is not True:

            missing_information.append(
                "Stopping permission unverified"
            )

        if information.is_private is not False:

            missing_information.append(
                "Public access unverified"
            )

        if missing_information:

            return AccessibilityEvaluation(
                status=AccessibilityStatus.UNKNOWN,
                score=None,
                reasons=tuple(
                    missing_information
                ),
            )

        score = self.ROAD_SCORES[road_type]

        if information.is_designated_pickup:

            score = 1.0

        return AccessibilityEvaluation(
            status=AccessibilityStatus.ACCESSIBLE,
            score=score,
            reasons=(
                "Required road access checks passed",
            ),
        )

    async def evaluate_candidate(
        self,
        candidate: PickupCandidate,
    ) -> PickupCandidate:

        provider_failed = False

        try:

            information = (
                await self.road_provider
                .get_road_information(
                    candidate.location
                )
            )

        except PickupProviderError:

            information = None
            provider_failed = True

        evaluation = self.evaluate_road(
            information
        )

        metadata = dict(candidate.metadata)

        metadata.update({
            "accessibility_evaluated": True,
            "accessibility_reasons": list(
                evaluation.reasons
            ),
            "road_information_source": (
                information.source
                if information is not None
                else "unknown"
            ),
            "accessibility_provider_failed": (
                provider_failed
            ),
            "physical_safety_verified": False,
        })

        if information is not None:

            metadata.update({
                "road_type": information.road_type,
                "pedestrian_access": information.pedestrian_access,
                "verified_at": information.verified_at,
                "expires_at": information.expires_at,
                "vehicle_access": (
                    information.vehicle_access
                ),
                "stopping_allowed": (
                    information.stopping_allowed
                ),
                "is_private": information.is_private,
                "is_designated_pickup": (
                    information.is_designated_pickup
                ),
            })

        return replace(
            candidate,
            accessibility=evaluation.status,
            accessibility_score=evaluation.score,
            metadata=metadata,
        )

    async def evaluate_candidates(
        self,
        generation_result:
            PickupCandidateGenerationResult,
    ) -> PickupAccessibilityResult:

        original = await self.evaluate_candidate(
            generation_result.original_candidate
        )

        result = PickupAccessibilityResult(
            original_candidate=original,
            warnings=list(
                generation_result.warnings
            ),
        )

        candidates = [original]

        for candidate in (
            generation_result.alternative_candidates
        ):

            evaluated = await self.evaluate_candidate(
                candidate
            )

            candidates.append(evaluated)

        for candidate in candidates:

            if (
                candidate.accessibility
                == AccessibilityStatus.ACCESSIBLE
            ):

                result.eligible_candidates.append(
                    candidate
                )

            elif (
                candidate.accessibility
                == AccessibilityStatus.RESTRICTED
            ):

                result.restricted_candidates.append(
                    candidate
                )

            else:

                result.unknown_candidates.append(
                    candidate
                )

            if candidate.metadata.get(
                "accessibility_provider_failed"
            ):

                result.warnings.append(
                    "Road information provider unavailable"
                )

        if not result.eligible_candidates:

          
            result.warnings.append(
                "No verified accessible pickup candidates"
            )

        result.warnings = list(
            dict.fromkeys(result.warnings)
        )

        return result
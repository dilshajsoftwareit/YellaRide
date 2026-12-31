from dataclasses import dataclass, field
from hashlib import sha256
from typing import List, Optional, Protocol

from app.route_optimization.models import Coordinate

from app.pickup_optimization.config import (
    PickupOptimizationConfig,
    DEFAULT_PICKUP_CONFIG,
)

from app.pickup_optimization.models import (
    PickupOptimizationRequest,
    PickupCandidate,
    PickupCandidateType,
    AccessibilityStatus,
)

from app.pickup_optimization.validation import (
    PickupLocationValidator,
    PickupValidationResult,
)

from app.pickup_optimization.road_snapping import (
    OSRMRoadSnappingProvider,
    SnappedRoadPoint,
)

from app.pickup_optimization.exceptions import (
    PickupProviderError,
)


class RoadSnappingProvider(Protocol):

    async def find_nearest_roads(
        self,
        location: Coordinate,
        number: Optional[int] = None,
        radius_meters: Optional[float] = None,
    ) -> List[SnappedRoadPoint]:
        ...


@dataclass
class PickupCandidateGenerationResult:

    original_candidate: PickupCandidate

    alternative_candidates: List[PickupCandidate]

    validation: PickupValidationResult

    warnings: List[str] = field(
        default_factory=list
    )

    provider_failed: bool = False

    @property
    def all_candidates(self) -> List[PickupCandidate]:

        return [
            self.original_candidate,
            *self.alternative_candidates,
        ]

    @property
    def total_candidates(self) -> int:

        return len(self.all_candidates)

    @property
    def has_alternatives(self) -> bool:

        return bool(self.alternative_candidates)


class PickupCandidateGenerator:

    MIN_CANDIDATE_SEPARATION_METERS = 5.0

    def __init__(
        self,
        config: Optional[
            PickupOptimizationConfig
        ] = None,
        road_provider: Optional[
            RoadSnappingProvider
        ] = None,
    ):

        self.config = (
            config or DEFAULT_PICKUP_CONFIG
        )

        self.validator = PickupLocationValidator(
            self.config
        )

        self.road_provider = (
            road_provider
            if road_provider is not None
            else OSRMRoadSnappingProvider(
                config=self.config
            )
        )

    @staticmethod
    def generate_candidate_id(
        location: Coordinate,
        candidate_type: PickupCandidateType,
    ) -> str:

        raw_value = (
            f"{candidate_type.value}:"
            f"{location.latitude:.7f}:"
            f"{location.longitude:.7f}"
        )

        identifier = sha256(
            raw_value.encode("utf-8")
        ).hexdigest()[:16]

        return f"pickup-{identifier}"

    def create_original_candidate(
        self,
        request: PickupOptimizationRequest,
    ) -> PickupCandidate:

        return PickupCandidate(
            candidate_id=self.generate_candidate_id(
                request.passenger_location,
                PickupCandidateType.ORIGINAL,
            ),
            location=request.passenger_location,
            candidate_type=PickupCandidateType.ORIGINAL,
            accessibility=AccessibilityStatus.UNKNOWN,
            walking_distance_meters=0.0,
            walking_duration_seconds=0.0,
            metadata={
                "source": "passenger_gps",
                "is_original": True,
            },
        )

    def create_road_candidate(
        self,
        road_point: SnappedRoadPoint,
        candidate_type: PickupCandidateType,
        direct_distance: float,
    ) -> PickupCandidate:

        return PickupCandidate(
            candidate_id=self.generate_candidate_id(
                road_point.location,
                candidate_type,
            ),
            location=road_point.location,
            candidate_type=candidate_type,
            accessibility=AccessibilityStatus.UNKNOWN,
            provider=road_point.provider,
            metadata={
                "source": "road_snapping",
                "road_name": road_point.road_name,
                "snap_distance_meters": (
                    road_point.distance_meters
                ),
                "direct_distance_meters": direct_distance,
                "is_original": False,
                "walking_distance_verified": False,
            },
        )

    def is_duplicate(
        self,
        location: Coordinate,
        candidates: List[PickupCandidate],
    ) -> bool:

        for candidate in candidates:

            distance = (
                self.validator.calculate_direct_distance(
                    location,
                    candidate.location,
                )
            )

            if (
                distance
                < self.MIN_CANDIDATE_SEPARATION_METERS
            ):

                return True

        return False

    async def generate(
        self,
        request: PickupOptimizationRequest,
        validation: Optional[PickupValidationResult] = None,
    ) -> PickupCandidateGenerationResult:

        validation = validation or self.validator.validate(request)

        original = self.create_original_candidate(
            request
        )

        result = PickupCandidateGenerationResult(
            original_candidate=original,
            alternative_candidates=[],
            validation=validation,
            warnings=list(validation.warnings),
        )

        if not validation.optimization_allowed:

            return result

        # The configured candidate limit includes
        # the original passenger pickup location.
        alternative_limit = (
            self.config.max_candidates - 1
        )

        if alternative_limit <= 0:

            return result

        search_radius = min(
            self.config.search_radius_meters,
            validation.effective_walking_limit_meters,
        )

        if search_radius <= 0:

            return result

        try:

            road_points = (
                await self.road_provider.find_nearest_roads(
                    location=request.passenger_location,
                    number=self.config.max_candidates,
                    radius_meters=search_radius,
                )
            )

        except PickupProviderError:

            result.provider_failed = True

            result.warnings.append(
                "Road provider unavailable; "
                "original pickup retained"
            )

            return result

        road_points = sorted(
            road_points,
            key=lambda point: point.distance_meters,
        )

        for road_point in road_points:

            if (
                len(result.alternative_candidates)
                >= alternative_limit
            ):

                break

            if (
                road_point.distance_meters
                > search_radius
            ):

                continue

            direct_distance = (
                self.validator.calculate_direct_distance(
                    request.passenger_location,
                    road_point.location,
                )
            )

            if direct_distance > search_radius:

                continue

            if self.is_duplicate(
                road_point.location,
                result.all_candidates,
            ):

                continue

            candidate_type = (
                PickupCandidateType.ROAD_SNAPPED
                if not result.alternative_candidates
                else PickupCandidateType.NEARBY_ROAD
            )

            candidate = self.create_road_candidate(
                road_point=road_point,
                candidate_type=candidate_type,
                direct_distance=direct_distance,
            )

            result.alternative_candidates.append(
                candidate
            )

        if not result.has_alternatives:

            result.warnings.append(
                "No alternative pickup candidates "
                "found within permitted radius"
            )

        return result
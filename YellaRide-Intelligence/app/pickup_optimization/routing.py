import asyncio

from dataclasses import dataclass, field, replace
from typing import List, Protocol

from .validation import PickupLocationValidator
from app.route_optimization.models import (
    Coordinate,
    RouteOptimizationRequest,
    RouteOptimizationResponse,
    RoutePreference,
)

from app.route_optimization.exceptions import (
    RouteOptimizationError, RouteTimeoutError,
)

from app.pickup_optimization.models import (
    PickupCandidate,
    PickupOptimizationRequest,
    AccessibilityStatus,
)

from app.pickup_optimization.accessibility import (
    PickupAccessibilityResult,
)


class PickupRouteProvider(Protocol):

    async def optimize(
        self,
        request: RouteOptimizationRequest,
    ) -> RouteOptimizationResponse:
        ...


@dataclass
class PickupRoutingResult:

    original_candidate: PickupCandidate

    routed_candidates: List[PickupCandidate] = field(
        default_factory=list
    )

    failed_candidates: List[PickupCandidate] = field(
        default_factory=list
    )

    excluded_candidates: List[PickupCandidate] = field(
        default_factory=list
    )

    warnings: List[str] = field(
        default_factory=list
    )

    duration_source: str = "unavailable"

    @property
    def total_routed(self) -> int:

        return len(self.routed_candidates)

    @property
    def total_failed(self) -> int:

        return len(self.failed_candidates)

    @property
    def baseline_available(self) -> bool:

        return (
            self.original_candidate.driver_eta_seconds
            is not None
        )


class PickupRoutingEngine:

    def __init__(
        self,
        route_service: PickupRouteProvider,
        timeout_seconds: float = 45.0,
        concurrency: int = 3,
        alternatives: int = 3,
        endpoint_tolerance: float = 25,
    ):

        if timeout_seconds <= 0:
            raise ValueError("Invalid routing timeout")

        self.slots = asyncio.Semaphore(concurrency)
        self.alternatives = alternatives
        self.endpoint_tolerance = endpoint_tolerance
        self.route_service = route_service
        self.timeout_seconds = timeout_seconds

    async def route_candidate(
        self,
        driver_location: Coordinate,
        candidate: PickupCandidate,
    ) -> PickupCandidate:

        request = RouteOptimizationRequest(
            origin=driver_location,
            destination=candidate.location,
            preference=RoutePreference.FASTEST,
            alternatives=self.alternatives,
        )

        metadata = dict(candidate.metadata)

        try:

            async with self.slots:
                response = await asyncio.wait_for(
                    self.route_service.optimize(request),
                    timeout=self.timeout_seconds,
                )

            route = response.selected_route

            if (len(set(route.geometry)) < 2 or route.duration_seconds <= 0
                    or route.distance_meters <= 0 or route.effective_duration <= 0
                    or any(not isinstance(p, Coordinate) for p in route.geometry)):
                raise RouteOptimizationError("Unusable driver route")
            if candidate.is_accessible and PickupLocationValidator.calculate_direct_distance(
                route.geometry[-1], candidate.location
            ) > self.endpoint_tolerance:
                raise RouteOptimizationError("Route misses verified pickup")
            metadata.update({
                "routing_status": "success",
                "driving_cache": response.metadata.get("cache_status", "bypass"),
                "provider_status": response.metadata.get("provider_status", {}),
                "route_id": route.route_id,
                "routing_provider": route.provider,
                "provider_duration_seconds": (
                    route.duration_seconds
                ),
                "predicted_eta_seconds": (
                    route.eta_seconds
                ),
                "duration_source": (
                    response.metadata.get(
                        "duration_source",
                        "eta_provider",
                    )
                    if route.eta_seconds is not None
                    else "provider_duration"
                ),
                "traffic_aware": route.traffic_aware,
            })

            return replace(
                candidate,
                driver_distance_meters=(
                    route.distance_meters
                ),
                driver_eta_seconds=(
                    route.effective_duration
                ),
                geometry=list(route.geometry),
                provider=route.provider,
                metadata=metadata,
            )

        except (
            RouteOptimizationError,
            ValueError, OSError, AttributeError, TypeError, RuntimeError,
            asyncio.TimeoutError,
        ) as exc:

            metadata.update({
                "routing_status": "failed",
                "routing_error": (
                    "TimeoutError" if isinstance(exc, (asyncio.TimeoutError, RouteTimeoutError))
                    else "RouteUnavailable"
                ),
            })

            return replace(
                candidate,
                driver_distance_meters=None,
                driver_eta_seconds=None,
                geometry=[],
                metadata=metadata,
            )

    async def route_candidates(
        self,
        request: PickupOptimizationRequest,
        accessibility_result: PickupAccessibilityResult,
    ) -> PickupRoutingResult:

        original = (
            accessibility_result.original_candidate
        )

        result = PickupRoutingResult(
            original_candidate=original,
            warnings=list(
                accessibility_result.warnings
            ),
        )

        candidates = []

        # The original location is retained as a
        # comparison baseline unless restricted.
        if (
            original.accessibility
            != AccessibilityStatus.RESTRICTED
        ):

            candidates.append(original)

        else:

            result.warnings.append(
                "Original pickup is restricted"
            )

        # Only accessible alternatives are routed.
        for candidate in (
            accessibility_result.eligible_candidates
        ):

            if (
                candidate.candidate_id
                == original.candidate_id
            ):

                continue

            if (
                candidate.accessibility
                != AccessibilityStatus.ACCESSIBLE
            ):

                continue

            candidates.append(candidate)

        result.excluded_candidates = [
            *accessibility_result.restricted_candidates,
            *[
                candidate
                for candidate in
                accessibility_result.unknown_candidates
                if candidate.candidate_id
                != original.candidate_id
            ],
        ]

        batch = await asyncio.gather(*(
            self.route_candidate(request.driver_location, candidate)
            for candidate in candidates
        ))
        for routed in batch:

            if (
                routed.candidate_id
                == original.candidate_id
            ):

                result.original_candidate = routed

            if (
                routed.metadata.get("routing_status")
                == "success"
            ):

                result.routed_candidates.append(
                    routed
                )

            else:

                result.failed_candidates.append(
                    routed
                )

        self.normalize_duration_source(result)

        if result.failed_candidates:

            result.warnings.append(
                "One or more pickup routes failed"
            )

        if not result.baseline_available:

            result.warnings.append(
                "Original pickup ETA unavailable"
            )

        return result

    @staticmethod
    def normalize_duration_source(
        result: PickupRoutingResult,
    ) -> None:

        if not result.routed_candidates:

            return

        use_provider_duration = any(
            candidate.metadata.get(
                "predicted_eta_seconds"
            ) is None
            for candidate in result.routed_candidates
        )

        sources = {c.metadata.get("duration_source") for c in result.routed_candidates}
        if len(sources) > 1:
            use_provider_duration = True
            result.warnings.append("Mixed ETA sources normalized to provider duration")
        if not use_provider_duration:

            result.duration_source = next(iter(sources)) or "eta_provider"
            return

        result.duration_source = "provider_duration"

        normalized = []

        for candidate in result.routed_candidates:

            metadata = dict(candidate.metadata)

            metadata["duration_source"] = (
                "provider_duration"
            )

            updated = replace(
                candidate,
                driver_eta_seconds=metadata[
                    "provider_duration_seconds"
                ],
                metadata=metadata,
            )

            normalized.append(updated)

            if (
                updated.candidate_id
                == result.original_candidate.candidate_id
            ):

                result.original_candidate = updated

        result.routed_candidates = normalized
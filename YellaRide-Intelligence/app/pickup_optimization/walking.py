import asyncio

from dataclasses import dataclass, field, replace
from math import isfinite
from typing import List, Optional, Protocol

import httpx

from app.route_optimization.models import Coordinate

from app.pickup_optimization.config import (
    PickupOptimizationConfig,
    DEFAULT_PICKUP_CONFIG,
)

from app.pickup_optimization.models import (
    PickupCandidate,
    PickupOptimizationRequest,
    PickupCandidateType,
)

from app.pickup_optimization.routing import (
    PickupRoutingResult,
)

from app.pickup_optimization.exceptions import (
    PickupProviderError,
    PickupTimeoutError,
)

from app.pickup_optimization.validation import (
    PickupLocationValidator,
)


@dataclass(frozen=True)
class WalkingRoute:

    distance_meters: float
    duration_seconds: float

    geometry: List[Coordinate] = field(
        default_factory=list
    )

    provider: str = "ors"

    def __post_init__(self):

        for value in (
            self.distance_meters,
            self.duration_seconds,
        ):

            if (
                isinstance(value, bool)
                or not isinstance(value, (int, float))
                or not isfinite(value)
                or value < 0
            ):

                raise ValueError(
                    "Invalid walking route metric"
                )


def validate_path(route, origin, destination, tolerance):
    distance = PickupLocationValidator.calculate_direct_distance
    if (not isinstance(route, WalkingRoute) or len(set(route.geometry)) < 2
            or route.distance_meters <= 0 or route.duration_seconds <= 0
            or distance(origin, route.geometry[0]) > tolerance
            or distance(destination, route.geometry[-1]) > tolerance
            or route.distance_meters + 2 < distance(route.geometry[0], route.geometry[-1])):
        raise PickupProviderError("Pedestrian route endpoints or distance invalid")
    for point in route.geometry:
        PickupLocationValidator.validate_coordinate(point)
    return route


class WalkingRouteProvider(Protocol):

    async def get_walking_route(
        self,
        origin: Coordinate,
        destination: Coordinate,
    ) -> WalkingRoute:
        ...


class ORSWalkingProvider:

    def __init__(
        self,
        api_key: str,
        base_url: str = (
            "https://api.openrouteservice.org"
        ),
        timeout_seconds: float = 10.0,
        client: Optional[httpx.AsyncClient] = None,
    ):

        self.api_key = api_key
        self.base_url = base_url.rstrip("/")
        self.timeout_seconds = timeout_seconds
        self.client = client

    async def get_walking_route(
        self,
        origin: Coordinate,
        destination: Coordinate,
    ) -> WalkingRoute:

        PickupLocationValidator.validate_coordinate(
            origin
        )

        PickupLocationValidator.validate_coordinate(
            destination
        )

        if not self.api_key:

            raise PickupProviderError(
                "ORS API key is unavailable"
            )

        url = (
            f"{self.base_url}"
            "/v2/directions/foot-walking/geojson"
        )

        headers = {
            "Authorization": self.api_key,
            "Content-Type": "application/json",
        }

        payload = {
            "coordinates": [
                [
                    origin.longitude,
                    origin.latitude,
                ],
                [
                    destination.longitude,
                    destination.latitude,
                ],
            ]
        }

        try:

            if self.client is not None:

                response = await self.client.post(
                    url,
                    headers=headers,
                    json=payload,
                    timeout=self.timeout_seconds,
                )

            else:

                async with httpx.AsyncClient(
                    timeout=self.timeout_seconds
                ) as client:

                    response = await client.post(
                        url,
                        headers=headers,
                        json=payload,
                    )

            response.raise_for_status()

            return self.parse_response(response.json())

        except httpx.TimeoutException as exc:

            raise PickupTimeoutError(
                "Walking route request timed out"
            ) from exc

        except (
            httpx.HTTPError,
            ValueError,
        ) as exc:

            raise PickupProviderError(
                "Walking route request failed"
            ) from exc

    @staticmethod
    def parse_response(data: dict) -> WalkingRoute:

        try:

            feature = data["features"][0]

            summary = feature[
                "properties"
            ]["summary"]

            if feature["geometry"].get("type", "LineString") != "LineString":
                raise ValueError("Invalid walking geometry")
            coordinates = feature[
                "geometry"
            ]["coordinates"]

            if not isinstance(coordinates, list) or any(
                not isinstance(p, (tuple, list)) or len(p) < 2 for p in coordinates
            ):
                raise ValueError("Malformed walking points")
            geometry = [
                Coordinate(
                    latitude=point[1],
                    longitude=point[0],
                )
                for point in coordinates
            ]

            if len(set(geometry)) < 2:

                raise ValueError(
                    "Incomplete walking geometry"
                )

            for point in geometry:

                PickupLocationValidator.validate_coordinate(
                    point
                )

            return WalkingRoute(
                distance_meters=summary["distance"],
                duration_seconds=summary["duration"],
                geometry=geometry,
                provider="ors",
            )

        except (
            AttributeError,
            OverflowError,
            KeyError,
            IndexError,
            TypeError,
            ValueError,
        ) as exc:

            raise PickupProviderError(
                "Invalid pedestrian route response"
            ) from exc


@dataclass
class PickupWalkingResult:

    original_candidate: PickupCandidate

    eligible_candidates: List[PickupCandidate] = field(
        default_factory=list
    )

    rejected_candidates: List[PickupCandidate] = field(
        default_factory=list
    )

    failed_candidates: List[PickupCandidate] = field(
        default_factory=list
    )

    warnings: List[str] = field(
        default_factory=list
    )

    @property
    def total_eligible(self) -> int:

        return len(self.eligible_candidates)


class PickupWalkingEngine:

    def __init__(
        self,
        walking_provider: WalkingRouteProvider,
        config: Optional[
            PickupOptimizationConfig
        ] = None,
    ):

        self.walking_provider = walking_provider

        self.config = (
            config or DEFAULT_PICKUP_CONFIG
        )

    async def evaluate_candidate(
        self,
        passenger_location: Coordinate,
        candidate: PickupCandidate,
        walking_limit_meters: float,
    ) -> PickupCandidate:

        metadata = dict(candidate.metadata)

        # No passenger relocation is required
        # for the original pickup.
        if (
            candidate.candidate_type
            == PickupCandidateType.ORIGINAL
        ):

            metadata.update({
                "walking_status": "success",
                "walking_distance_verified": True,
                "walking_geometry": [],
                "walking_provider": "not_required",
            })

            return replace(
                candidate,
                walking_distance_meters=0.0,
                walking_duration_seconds=0.0,
                metadata=metadata,
            )

        try:

            route = await asyncio.wait_for(
                self.walking_provider.get_walking_route(
                    origin=passenger_location,
                    destination=candidate.location,
                ),
                timeout=self.config.request_timeout_seconds + 1.1,
            )

            validate_path(route, passenger_location, candidate.location,
                          self.config.endpoint_tolerance_meters)
            within_limit = (
                route.distance_meters
                <= walking_limit_meters
            )

            metadata.update({
                "walking_status": (
                    "success"
                    if within_limit
                    else "limit_exceeded"
                ),
                "walking_distance_verified": True,
                "walking_provider": route.provider,
                "walking_limit_meters": (
                    walking_limit_meters
                ),
                "walking_geometry": [
                    [
                        point.longitude,
                        point.latitude,
                    ]
                    for point in route.geometry
                ],
                "pedestrian_safety_verified": False,
            })

            return replace(
                candidate,
                walking_distance_meters=(
                    route.distance_meters
                ),
                walking_duration_seconds=(
                    route.duration_seconds
                ),
                metadata=metadata,
            )

        except (
            PickupProviderError,
            ValueError, TypeError, AttributeError,
            asyncio.TimeoutError,
        ) as exc:

            metadata.update({
                "walking_status": "failed",
                "walking_distance_verified": False,
                "walking_error": type(exc).__name__,
                "walking_geometry": [],
            })

            return replace(
                candidate,
                walking_distance_meters=None,
                walking_duration_seconds=None,
                metadata=metadata,
            )

    async def evaluate_candidates(
        self,
        request: PickupOptimizationRequest,
        routing_result: PickupRoutingResult,
    ) -> PickupWalkingResult:

        walking_limit = min(
            request.max_walking_distance_meters,
            self.config.max_walking_distance_meters,
        )

        result = PickupWalkingResult(
            original_candidate=(
                routing_result.original_candidate
            ),
            warnings=list(
                routing_result.warnings
            ),
        )

        batch = await asyncio.gather(*(
            self.evaluate_candidate(request.passenger_location, candidate, walking_limit)
            for candidate in routing_result.routed_candidates
        ))
        for evaluated in batch:

            if (
                evaluated.candidate_id
                == result.original_candidate.candidate_id
            ):

                result.original_candidate = evaluated

            status = evaluated.metadata.get(
                "walking_status"
            )

            if status == "success":

                result.eligible_candidates.append(
                    evaluated
                )

            elif status == "limit_exceeded":

                result.rejected_candidates.append(
                    evaluated
                )

            else:

                result.failed_candidates.append(
                    evaluated
                )

        if result.rejected_candidates:

            result.warnings.append(
                "Pickup candidates exceeded "
                "the passenger walking limit"
            )

        if result.failed_candidates:

            result.warnings.append(
                "One or more walking routes unavailable"
            )

        return result
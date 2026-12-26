
import logging
import math

from dataclasses import dataclass
from typing import Awaitable, Callable, Optional

from app.schemas.eta import (
    ETACoordinate,
    DistanceRequest,
    DistanceResponse,
    DistanceType,
    ETAProvider,
)


logger = logging.getLogger(__name__)


# ==========================================================
# Constants
# ==========================================================

EARTH_RADIUS_METERS = 6_371_000.0
METERS_PER_KILOMETER = 1000.0
DEFAULT_ROAD_DISTANCE_FACTOR = 1.3


# ==========================================================
# Exceptions
# ==========================================================

class DistanceEngineError(Exception):
    """Base exception for distance calculation errors."""


class RoutingUnavailableError(DistanceEngineError):
    """Raised when road routing is unavailable."""


# ==========================================================
# Road Distance Result
# ==========================================================

@dataclass(frozen=True)
class RoadDistanceResult:
    distance_meters: float
    provider: ETAProvider
    cached: bool = False
    is_estimated: bool = False


RoadDistanceResolver = Callable[
    [DistanceRequest],
    Awaitable[RoadDistanceResult],
]


# ==========================================================
# Unit Conversion Utilities
# ==========================================================

def meters_to_kilometers(meters: float) -> float:
    if not math.isfinite(meters) or meters < 0:
        raise ValueError(
            "Distance must be finite and non-negative"
        )

    return meters / METERS_PER_KILOMETER


def kilometers_to_meters(kilometers: float) -> float:
    if not math.isfinite(kilometers) or kilometers < 0:
        raise ValueError(
            "Distance must be finite and non-negative"
        )

    meters = kilometers * METERS_PER_KILOMETER

    if not math.isfinite(meters):
        raise ValueError("Converted distance is too large")

    return meters


# ==========================================================
# Haversine Distance
# ==========================================================

def calculate_haversine_distance(
    origin: ETACoordinate,
    destination: ETACoordinate,
) -> float:

    if origin == destination:
        return 0.0

    lat1 = math.radians(origin.latitude)
    lon1 = math.radians(origin.longitude)

    lat2 = math.radians(destination.latitude)
    lon2 = math.radians(destination.longitude)

    delta_lat = lat2 - lat1
    delta_lon = lon2 - lon1

    a = (
        math.sin(delta_lat / 2) ** 2
        + math.cos(lat1)
        * math.cos(lat2)
        * math.sin(delta_lon / 2) ** 2
    )

    # Protect against floating-point rounding errors.
    a = max(0.0, min(1.0, a))

    c = 2 * math.atan2(
        math.sqrt(a),
        math.sqrt(1 - a),
    )

    return EARTH_RADIUS_METERS * c


# ==========================================================
# Estimated Road Distance
# ==========================================================

def estimate_road_distance(
    aerial_distance_meters: float,
    factor: float = DEFAULT_ROAD_DISTANCE_FACTOR,
) -> float:

    if (
        not math.isfinite(aerial_distance_meters)
        or aerial_distance_meters < 0
    ):
        raise ValueError("Invalid aerial distance")

    if not math.isfinite(factor) or factor < 1:
        raise ValueError(
            "Road distance factor must be finite "
            "and at least 1"
        )

    result = aerial_distance_meters * factor

    if not math.isfinite(result):
        raise ValueError("Estimated distance is too large")

    return result


# ==========================================================
# Distance Calculation Engine
# ==========================================================

class DistanceEngine:

    def __init__(
        self,
        road_resolver: Optional[RoadDistanceResolver] = None,
        road_distance_factor: float = (
            DEFAULT_ROAD_DISTANCE_FACTOR
        ),
        allow_fallback: bool = True,
    ):

        if (
            not math.isfinite(road_distance_factor)
            or road_distance_factor < 1
        ):
            raise ValueError("Invalid road distance factor")

        self.road_resolver = road_resolver
        self.road_distance_factor = road_distance_factor
        self.allow_fallback = allow_fallback

    # ------------------------------------------------------
    # Aerial Distance
    # ------------------------------------------------------

    def calculate_aerial_distance(
        self,
        request: DistanceRequest,
    ) -> DistanceResponse:

        distance = calculate_haversine_distance(
            request.origin,
            request.destination,
        )

        return self._build_response(
            request=request,
            distance_meters=distance,
            distance_type=DistanceType.AERIAL,
        )

    # ------------------------------------------------------
    # Road Distance
    # ------------------------------------------------------

    async def calculate_road_distance(
        self,
        request: DistanceRequest,
    ) -> DistanceResponse:

        if request.origin == request.destination:
            return self._build_response(
                request=request,
                distance_meters=0.0,
                distance_type=DistanceType.ROAD,
            )

        if self.road_resolver is not None:

            try:
                result = await self.road_resolver(request)

                if (
                    not math.isfinite(result.distance_meters)
                    or result.distance_meters < 0
                ):
                    raise RoutingUnavailableError(
                        "Invalid distance from routing provider"
                    )

                return self._build_response(
                    request=request,
                    distance_meters=result.distance_meters,
                    distance_type=DistanceType.ROAD,
                    provider=result.provider,
                    cached=result.cached,
                    is_estimated=(
                        result.is_estimated
                        or result.provider == ETAProvider.FALLBACK
                    ),
                )

            except RoutingUnavailableError as exc:
                logger.warning(
                    "Road routing unavailable: %s",
                    exc,
                )

                if not self.allow_fallback:
                    raise

        elif not self.allow_fallback:
            raise RoutingUnavailableError(
                "Road distance resolver is not configured"
            )

        return self._calculate_fallback_distance(request)

    # ------------------------------------------------------
    # Fallback Distance
    # ------------------------------------------------------

    def _calculate_fallback_distance(
        self,
        request: DistanceRequest,
    ) -> DistanceResponse:

        aerial_distance = calculate_haversine_distance(
            request.origin,
            request.destination,
        )

        road_distance = estimate_road_distance(
            aerial_distance,
            self.road_distance_factor,
        )

        logger.warning(
            "Using estimated road distance fallback"
        )

        return self._build_response(
            request=request,
            distance_meters=road_distance,
            distance_type=DistanceType.ROAD,
            provider=ETAProvider.FALLBACK,
            is_estimated=True,
        )

    # ------------------------------------------------------
    # Main Entry Point
    # ------------------------------------------------------

    async def calculate(
        self,
        request: DistanceRequest,
    ) -> DistanceResponse:

        if request.distance_type == DistanceType.AERIAL:
            return self.calculate_aerial_distance(request)

        return await self.calculate_road_distance(request)

    # ------------------------------------------------------
    # Response Builder
    # ------------------------------------------------------

    @staticmethod
    def _build_response(
        request: DistanceRequest,
        distance_meters: float,
        distance_type: DistanceType,
        provider: Optional[ETAProvider] = None,
        cached: bool = False,
        is_estimated: bool = False,
    ) -> DistanceResponse:

        return DistanceResponse(
            origin=request.origin,
            destination=request.destination,
            distance_meters=distance_meters,
            distance_km=meters_to_kilometers(
                distance_meters
            ),
            distance_type=distance_type,
            provider=provider,
            cached=cached,
            is_estimated=is_estimated,
        )

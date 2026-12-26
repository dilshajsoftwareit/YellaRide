
import logging
import math

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Awaitable, Callable, Optional

from httpx import request
from app.services.vehicle_eta import VehicleETAService
from app.services.traffic_eta import TrafficETAService

from app.services.eta_correction import ETACorrectionService

from app.schemas.eta import (
    ETARequest,
    ETAResponse,
    ETAProvider,
    DistanceRequest,
    DistanceType,
    TrafficLevel,
)

from app.services.distance_engine import (
    DistanceEngine,
    RoutingUnavailableError,
    meters_to_kilometers,
)



logger = logging.getLogger(__name__)


# ==========================================================
# Constants
# ==========================================================

DEFAULT_FALLBACK_SPEED_KMH = 30.0
SECONDS_PER_MINUTE = 60.0


# ==========================================================
# Exceptions
# ==========================================================

class ETAEngineError(Exception):
    """Base exception for ETA calculation errors."""


class ETAUnavailableError(ETAEngineError):
    """Raised when ETA cannot be calculated."""


# ==========================================================
# Routing Result
# ==========================================================

@dataclass(frozen=True)
class RouteETAResult:

    distance_meters: float
    duration_seconds: float
    provider: ETAProvider

    cached: bool = False
    is_estimated: bool = False

    traffic_already_included: bool = False


RouteETAResolver = Callable[
    [ETARequest],
    Awaitable[RouteETAResult],
]


# ==========================================================
# Duration Conversion
# ==========================================================

def seconds_to_minutes(seconds: float) -> float:

    if not math.isfinite(seconds) or seconds < 0:
        raise ValueError(
            "Duration must be finite and non-negative"
        )

    return seconds / SECONDS_PER_MINUTE


def minutes_to_seconds(minutes: float) -> float:

    if not math.isfinite(minutes) or minutes < 0:
        raise ValueError(
            "Duration must be finite and non-negative"
        )

    seconds = minutes * SECONDS_PER_MINUTE

    if not math.isfinite(seconds):
        raise ValueError("Converted duration is too large")

    return seconds


# ==========================================================
# Speed-Based Duration
# ==========================================================

def calculate_duration_seconds(
    distance_meters: float,
    speed_kmh: float,
) -> float:

    if (
        not math.isfinite(distance_meters)
        or distance_meters < 0
    ):
        raise ValueError(
            "Distance must be finite and non-negative"
        )

    if not math.isfinite(speed_kmh) or speed_kmh <= 0:
        raise ValueError(
            "Speed must be finite and greater than zero"
        )

    speed_mps = speed_kmh / 3.6

    if speed_mps == 0:
        raise ValueError("Speed is too small")

    duration = distance_meters / speed_mps

    if not math.isfinite(duration):
        raise ValueError("Calculated duration is too large")

    return duration


# ==========================================================
# Arrival Time Calculation
# ==========================================================

def calculate_arrival_time(
    departure_time: datetime,
    duration_seconds: float,
) -> datetime:

    if (
        not math.isfinite(duration_seconds)
        or duration_seconds < 0
    ):
        raise ValueError("Invalid travel duration")

    if (
        departure_time.tzinfo is None
        or departure_time.utcoffset() is None
    ):
        raise ValueError(
            "Departure time must include timezone information"
        )

    departure_utc = departure_time.astimezone(
        timezone.utc
    )

    try:
        return departure_utc + timedelta(
            seconds=duration_seconds
        )

    except OverflowError as exc:
        raise ValueError(
            "Arrival timestamp exceeds supported range"
        ) from exc


# ==========================================================
# Base ETA Engine
# ==========================================================

class ETAEngine:

    def __init__(
        self,
        distance_engine: Optional[DistanceEngine] = None,
        route_resolver: Optional[RouteETAResolver] = None,
        fallback_speed_kmh: Optional[float] = None,
        allow_fallback: bool = True,
        vehicle_eta_service: Optional[
            VehicleETAService
        ] = None,
        traffic_eta_service: Optional[
            TrafficETAService
        ] = None,
        correction_service: Optional[
            ETACorrectionService
        ] = None,
    ):

        if fallback_speed_kmh is not None:

            if (
                not math.isfinite(fallback_speed_kmh)
                or fallback_speed_kmh <= 0
            ):
                raise ValueError("Invalid fallback speed")

        self.distance_engine = (
            distance_engine
            if distance_engine is not None
            else DistanceEngine()
        )

        self.route_resolver = route_resolver

        self.fallback_speed_kmh = fallback_speed_kmh

        self.allow_fallback = allow_fallback

        self.vehicle_eta_service = (
            vehicle_eta_service
            if vehicle_eta_service is not None
            else VehicleETAService()
        )

        self.traffic_eta_service = (
            traffic_eta_service
            if traffic_eta_service is not None
            else TrafficETAService()
        )

        self.correction_service = (
            correction_service
            if correction_service is not None
            else ETACorrectionService()
        )


    # ------------------------------------------------------
    # Main ETA Calculation
    # ------------------------------------------------------

    async def calculate(
        self,
        request: ETARequest,
    ) -> ETAResponse:

        departure_time = (
            request.departure_time
            if request.departure_time is not None
            else datetime.now(timezone.utc)
        )

        if (
            departure_time.tzinfo is None
            or departure_time.utcoffset() is None
        ):
            raise ValueError(
                "Departure time must include timezone information"
            )

    # Continue with the existing calculation logic.


        # No provider call for identical locations.
        if request.origin == request.destination:

            return self._build_response(
                request=request,
                distance_meters=0.0,
                duration_seconds=0.0,
                departure_time=departure_time,
                provider=ETAProvider.FALLBACK,
                is_estimated=False,
            )

        # Prefer routing-provider distance and duration.
        if self.route_resolver is not None:

            try:
                result = await self.route_resolver(
                    request
                )

                self._validate_route_result(result)

                if (
                    result.provider == ETAProvider.FALLBACK
                    and not self.allow_fallback
                ):
                    raise RoutingUnavailableError(
                        "Provider fallback is disabled"
                    )

                return self._build_response(
                    request=request,
                    distance_meters=result.distance_meters,
                    duration_seconds=result.duration_seconds,
                    departure_time=departure_time,
                    provider=result.provider,
                    cached=result.cached,
                    is_estimated=(
                        result.is_estimated
                        or result.provider == ETAProvider.FALLBACK
                    ),
                    traffic_already_included=(
                        result.traffic_already_included
                    ),
                )

            except RoutingUnavailableError as exc:

                logger.warning(
                    "Route ETA unavailable: %s",
                    exc,
                )

                if not self.allow_fallback:
                    raise ETAUnavailableError(
                        "Routing provider unavailable"
                    ) from exc

        elif not self.allow_fallback:

            raise ETAUnavailableError(
                "Route ETA resolver is not configured"
            )

        # Distance-based estimation.
        return await self._calculate_fallback_eta(
            request=request,
            departure_time=departure_time,
        )
    
    # ------------------------------------------------------
    # Vehicle speed resolver
    # ------------------------------------------------------

    def _resolve_fallback_speed(
        self,
        request: ETARequest,
    ) -> float:

        # Explicit speed configuration takes priority.
        if self.fallback_speed_kmh is not None:
            return self.fallback_speed_kmh

        # Otherwise use the selected vehicle profile.
        return self.vehicle_eta_service.get_average_speed(
            request.vehicle_type
        )

    # ------------------------------------------------------
    # Fallback ETA
    # ------------------------------------------------------

    async def _calculate_fallback_eta(
        self,
        request: ETARequest,
        departure_time: datetime,
    ) -> ETAResponse:

        distance_request = DistanceRequest(
            origin=request.origin,
            destination=request.destination,
            distance_type=DistanceType.ROAD,
            vehicle_type=request.vehicle_type,
        )

        try:

            distance_result = (
                await self.distance_engine.calculate(
                    distance_request
                )
            )

        except RoutingUnavailableError as exc:

            raise ETAUnavailableError(
                "Distance unavailable for fallback ETA"
            ) from exc

        fallback_speed = self._resolve_fallback_speed(
            request
        )

        duration_seconds = calculate_duration_seconds(
            distance_meters=(
                distance_result.distance_meters
            ),
            speed_kmh=fallback_speed,
        )

        logger.warning(
            "Using vehicle-specific fallback ETA: "
            "vehicle=%s speed_kmh=%.2f",
            request.vehicle_type.value,
            fallback_speed,
        )

        return self._build_response(
            request=request,
            distance_meters=(
                distance_result.distance_meters
            ),
            duration_seconds=duration_seconds,
            departure_time=departure_time,
            provider=ETAProvider.FALLBACK,
            cached=False,
            is_estimated=True,
        )

    # ------------------------------------------------------
    # Provider Result Validation
    # ------------------------------------------------------

    @staticmethod
    def _validate_route_result(
        result: RouteETAResult,
    ) -> None:

        if (
            not math.isfinite(result.distance_meters)
            or result.distance_meters < 0
        ):
            raise RoutingUnavailableError(
                "Invalid provider distance"
            )

        if (
            not math.isfinite(result.duration_seconds)
            or result.duration_seconds < 0
        ):
            raise RoutingUnavailableError(
                "Invalid provider duration"
            )

        if (
            result.distance_meters > 0
            and result.duration_seconds == 0
        ):
            raise RoutingUnavailableError(
                "Positive distance cannot have zero duration"
            )

    # ------------------------------------------------------
    # Response Builder
    # ------------------------------------------------------

    
    
    def _build_response(
        self,
        request: ETARequest,
        distance_meters: float,
        duration_seconds: float,
        departure_time: datetime,
        provider: ETAProvider,
        cached: bool = False,
        is_estimated: bool = False,
        traffic_already_included: bool = False,
    ) -> ETAResponse:

        # Step 99: Apply traffic adjustment.
        traffic_result = (
            self.traffic_eta_service.adjust_duration(
                base_duration_seconds=duration_seconds,
                traffic_level=request.traffic_level,
                traffic_already_included=(
                    traffic_already_included
                ),
            )
        )

        traffic_adjusted_duration = (
            traffic_result.adjusted_duration_seconds
        )

        # Step 100: Apply ETA correction.
        correction_result = (
            self.correction_service.correct_duration(
                duration_seconds=traffic_adjusted_duration,
                vehicle_type=request.vehicle_type,
            )
        )

        final_duration = (
            correction_result.corrected_duration_seconds
        )

        # Calculate arrival using the final duration.
        arrival_time = calculate_arrival_time(
            departure_time=departure_time,
            duration_seconds=final_duration,
        )

        logger.debug(
            "ETA calculation: "
            "vehicle=%s base=%.2f "
            "traffic_adjusted=%.2f "
            "traffic_factor=%.2f "
            "correction_factor=%.2f "
            "final=%.2f",
            request.vehicle_type.value,
            duration_seconds,
            traffic_adjusted_duration,
            traffic_result.traffic_factor,
            correction_result.correction_factor,
            final_duration,
        )

        return ETAResponse(
            distance_meters=distance_meters,
            distance_km=meters_to_kilometers(
                distance_meters
            ),
            base_duration_seconds=duration_seconds,
            traffic_adjusted_duration_seconds=(
                traffic_adjusted_duration
            ),
            duration_seconds=final_duration,
            duration_minutes=seconds_to_minutes(
                final_duration
            ),
            vehicle_type=request.vehicle_type,
            traffic_level=traffic_result.traffic_level,
            traffic_factor=traffic_result.traffic_factor,
            correction_factor=(
                correction_result.correction_factor
            ),
            correction_seconds=(
                correction_result.correction_seconds
            ),
            correction_applied=(
                correction_result.correction_applied
            ),
            provider=provider,
            cached=cached,
            is_estimated=(
                is_estimated
                or traffic_result.delay_seconds > 0
                or correction_result.correction_applied
            ),
            estimated_arrival_time=arrival_time,
        )

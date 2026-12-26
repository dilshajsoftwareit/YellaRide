
import logging

from datetime import datetime, timezone
from typing import Optional

from app.schemas.eta import ETARequest

from app.schemas.multi_stop import (
    MultiStopETARequest,
    MultiStopETALeg,
    MultiStopETAResponse,
)

from app.services.eta_engine import (
    ETAEngine,
    ETAEngineError,
    calculate_arrival_time,
    seconds_to_minutes,
)

from app.services.distance_engine import (
    meters_to_kilometers,
)


logger = logging.getLogger(__name__)


# ==========================================================
# Multi-Stop ETA Exception
# ==========================================================

class MultiStopETAError(ETAEngineError):

    """Raised when a multi-stop journey cannot be calculated."""


# ==========================================================
# Multi-Stop ETA Engine
# ==========================================================

class MultiStopETAEngine:

    def __init__(
        self,
        eta_engine: Optional[ETAEngine] = None,
    ):

        self.eta_engine = (
            eta_engine
            if eta_engine is not None
            else ETAEngine()
        )

    # ------------------------------------------------------
    # Calculate Multi-Stop ETA
    # ------------------------------------------------------

    async def calculate(
        self,
        request: MultiStopETARequest,
    ) -> MultiStopETAResponse:

        waypoints = request.waypoints

        total_legs = len(waypoints) - 1

        total_stops = len(waypoints) - 2

        # Resolve journey departure time.
        departure_time = (
            request.departure_time
            if request.departure_time is not None
            else datetime.now(timezone.utc)
        )

        departure_time = departure_time.astimezone(
            timezone.utc
        )

        current_departure_time = departure_time

        # Initialize journey totals.
        total_distance_meters = 0.0

        total_travel_duration_seconds = 0.0

        total_stop_duration_seconds = 0.0

        legs: list[MultiStopETALeg] = []

        # --------------------------------------------------
        # Calculate each journey leg
        # --------------------------------------------------

        for leg_index in range(total_legs):

            origin = waypoints[leg_index]

            destination = waypoints[leg_index + 1]

            eta_request = ETARequest(
                origin=origin,
                destination=destination,
                vehicle_type=request.vehicle_type,
                traffic_level=request.traffic_level,
                departure_time=current_departure_time,
            )

            try:

                eta_result = await self.eta_engine.calculate(
                    eta_request
                )

            except ETAEngineError as exc:

                logger.warning(
                    "Multi-stop ETA failed at leg %s",
                    leg_index,
                )

                raise MultiStopETAError(
                    f"Unable to calculate ETA for leg "
                    f"{leg_index}"
                ) from exc

            # Update cumulative distance.
            total_distance_meters += (
                eta_result.distance_meters
            )

            # Update cumulative travel duration.
            total_travel_duration_seconds += (
                eta_result.duration_seconds
            )

            # Calculate arrival at current destination.
            cumulative_duration_seconds = (
                total_travel_duration_seconds
                + total_stop_duration_seconds
            )

            arrival_time = calculate_arrival_time(
                departure_time=departure_time,
                duration_seconds=(
                    cumulative_duration_seconds
                ),
            )

            # Waiting time applies only to intermediate stops.
            is_final_leg = (
                leg_index == total_legs - 1
            )

            stop_duration_seconds = (
                0.0
                if is_final_leg
                else request.stop_duration_seconds
            )

            # Build individual leg response.
            leg = MultiStopETALeg(
                leg_index=leg_index,
                origin=origin,
                destination=destination,
                distance_meters=(
                    eta_result.distance_meters
                ),
                duration_seconds=(
                    eta_result.duration_seconds
                ),
                provider=eta_result.provider,
                is_estimated=eta_result.is_estimated,
                cached=eta_result.cached,
                stop_duration_seconds=(
                    stop_duration_seconds
                ),
                cumulative_distance_meters=(
                    total_distance_meters
                ),
                cumulative_duration_seconds=(
                    cumulative_duration_seconds
                ),
                departure_time=current_departure_time,
                estimated_arrival_time=arrival_time,
            )

            legs.append(leg)

            # Add intermediate stop waiting time.
            total_stop_duration_seconds += (
                stop_duration_seconds
            )

            # Calculate departure time for the next leg.
            current_departure_time = calculate_arrival_time(
                departure_time=departure_time,
                duration_seconds=(
                    total_travel_duration_seconds
                    + total_stop_duration_seconds
                ),
            )

            logger.debug(
                "Multi-stop leg=%s "
                "distance=%.2f "
                "duration=%.2f "
                "stop_duration=%.2f "
                "provider=%s",
                leg_index,
                eta_result.distance_meters,
                eta_result.duration_seconds,
                stop_duration_seconds,
                eta_result.provider.value,
            )

        # --------------------------------------------------
        # Calculate final journey totals
        # --------------------------------------------------

        total_duration_seconds = (
            total_travel_duration_seconds
            + total_stop_duration_seconds
        )

        estimated_arrival_time = calculate_arrival_time(
            departure_time=departure_time,
            duration_seconds=total_duration_seconds,
        )

        # --------------------------------------------------
        # Build final response
        # --------------------------------------------------

        response = MultiStopETAResponse(
            total_distance_meters=(
                total_distance_meters
            ),
            total_distance_km=meters_to_kilometers(
                total_distance_meters
            ),
            total_duration_seconds=(
                total_duration_seconds
            ),
            total_duration_minutes=seconds_to_minutes(
                total_duration_seconds
            ),
            total_travel_duration_seconds=(
                total_travel_duration_seconds
            ),
            total_stop_duration_seconds=(
                total_stop_duration_seconds
            ),
            total_stops=total_stops,
            total_legs=total_legs,
            legs=legs,
            departure_time=departure_time,
            estimated_arrival_time=(
                estimated_arrival_time
            ),
            is_estimated=any(
                leg.is_estimated for leg in legs
            ),
            cached=all(
                leg.cached for leg in legs
            ),
        )

        logger.info(
            "Multi-stop ETA calculated: "
            "legs=%s stops=%s "
            "distance_km=%.2f "
            "duration_minutes=%.2f "
            "estimated=%s",
            response.total_legs,
            response.total_stops,
            response.total_distance_km,
            response.total_duration_minutes,
            response.is_estimated,
        )

        return response

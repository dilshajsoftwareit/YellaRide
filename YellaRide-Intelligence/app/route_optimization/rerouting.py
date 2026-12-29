import logging

from typing import Optional

from .rerouting_config import (
    DEFAULT_REROUTING_CONFIG,
    ReroutingConfig,
)
from .rerouting_models import (
    ReroutingRequest,
    ReroutingDecision,
    ReroutingReason,
)
from .route_geometry import distance_to_route


logger = logging.getLogger(__name__)


class ReroutingEngine:

    def __init__(
        self,
        config: Optional[ReroutingConfig] = None,
    ):

        self.config = (
            config or DEFAULT_REROUTING_CONFIG
        )

    def evaluate(
        self,
        request: ReroutingRequest,
    ) -> ReroutingDecision:

        if (
            request.gps_accuracy_meters is not None
            and request.gps_accuracy_meters
            > self.config.max_gps_accuracy_meters
        ):
            return ReroutingDecision(
                should_reroute=False,
                reason=ReroutingReason.POOR_GPS_ACCURACY,
            )

        if (
            request.seconds_since_last_reroute
            is not None
            and request.seconds_since_last_reroute
            < self.config.cooldown_seconds
        ):
            return ReroutingDecision(
                should_reroute=False,
                reason=ReroutingReason.COOLDOWN_ACTIVE,
            )

        if len(request.active_route.geometry) < 2:

            return ReroutingDecision(
                should_reroute=False,
                reason=ReroutingReason.INVALID_GEOMETRY,
            )

        deviation = distance_to_route(
            request.current_location,
            request.active_route.geometry,
        )

        eta_increase_seconds = 0.0
        eta_increase_percent = 0.0

        if (
            request.previous_eta_seconds is not None
            and request.previous_eta_seconds > 0
            and request.current_eta_seconds is not None
        ):

            eta_increase_seconds = max(
                0.0,
                request.current_eta_seconds
                - request.previous_eta_seconds,
            )

            eta_increase_percent = (
                eta_increase_seconds
                / request.previous_eta_seconds
            ) * 100

        reason = ReroutingReason.NONE

        if (
            deviation
            >= self.config.deviation_threshold_meters
        ):

            reason = ReroutingReason.ROUTE_DEVIATION

        elif (
            eta_increase_percent
            >= self.config.eta_increase_threshold_percent
            and eta_increase_seconds
            >= self.config.eta_increase_threshold_seconds
        ):

            reason = ReroutingReason.ETA_INCREASE

        should_reroute = (
            reason != ReroutingReason.NONE
        )

        logger.info(
            "Rerouting evaluation: route=%s "
            "decision=%s reason=%s deviation=%.2f",
            request.active_route.route_id,
            should_reroute,
            reason.value,
            deviation,
        )

        return ReroutingDecision(
            should_reroute=should_reroute,
            reason=reason,
            deviation_meters=round(deviation, 2),
            eta_increase_seconds=round(
                eta_increase_seconds, 2
            ),
            eta_increase_percent=round(
                eta_increase_percent, 2
            ),
        )
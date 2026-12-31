
import logging

from typing import Optional

from app.schemas.eta import ETARequest

from app.schemas.destination_eta import (
    DestinationETARequest,
    DestinationETAResponse,
)

from app.services.eta_engine import ETAEngine


logger = logging.getLogger(__name__)


# ==========================================================
# Destination ETA Engine
# ==========================================================

class DestinationETAEngine:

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
    # Calculate Destination ETA
    # ------------------------------------------------------

    async def calculate(
        self,
        request: DestinationETARequest,
    ) -> DestinationETAResponse:

        # Convert destination request into standard ETA request.
        eta_request = ETARequest(
            origin=request.origin,
            destination=request.destination,
            vehicle_type=request.vehicle_type,
            traffic_level=request.traffic_level,
            departure_time=request.departure_time,
        )

        # Reuse the existing ETA calculation pipeline.
        eta_result = await self.eta_engine.calculate(
            eta_request
        )

        # Preserve existing ETA response metadata.
        response_data = eta_result.model_dump()

        response_data.update(
            {
                "trip_id": request.trip_id,
                "origin": request.origin,
                "destination": request.destination,
                "journey_stage": request.journey_stage,
            }
        )

        response = DestinationETAResponse(
            **response_data
        )

        logger.debug(
            "Destination ETA calculated: "
            "stage=%s vehicle=%s "
            "distance_km=%.2f "
            "duration_seconds=%.2f "
            "provider=%s estimated=%s",
            response.journey_stage.value,
            response.vehicle_type.value,
            response.distance_km,
            response.duration_seconds,
            response.provider.value,
            response.is_estimated,
        )

        return response

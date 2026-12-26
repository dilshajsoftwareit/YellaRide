
import logging
import math

from typing import Optional

from app.services.routing_limiter import (
    get_provider_semaphore,
)

from app.core.exceptions import (
    ProviderError,
    RouteNotFoundError,
)

from app.schemas.route import (
    Location,
    RouteRequest,
    RouteResponse,
)

from app.schemas.eta import (
    ETACoordinate,
    ETARequest,
    DistanceRequest,
    ETAProvider,
)

from app.services.routing_service import (
    RoutingService,
    routing_service,
)

from app.services.distance_engine import (
    RoadDistanceResult,
    RoutingUnavailableError,
    kilometers_to_meters,
)

from app.services.eta_engine import (
    RouteETAResult,
    minutes_to_seconds,
)


logger = logging.getLogger(__name__)


# ==========================================================
# Production Routing Adapter
# ==========================================================

class ProductionRoutingAdapter:

    def __init__(
        self,
        service: Optional[RoutingService] = None,
    ):

        self.routing_service = (
            service
            if service is not None
            else routing_service
        )


    # ------------------------------------------------------
    # Convert ETA Coordinates to Routing Request
    # ------------------------------------------------------

    def build_route_request(
        self,
        origin: ETACoordinate,
        destination: ETACoordinate,
    ) -> RouteRequest:

        return RouteRequest(
            pickup=Location(
                latitude=origin.latitude,
                longitude=origin.longitude,
            ),
            destination=Location(
                latitude=destination.latitude,
                longitude=destination.longitude,
            ),
        )


    # ------------------------------------------------------
    # Validate Provider Response
    # ------------------------------------------------------

    def validate_response(
        self,
        response: RouteResponse,
    ) -> ETAProvider:

        try:

            provider = ETAProvider(
                response.provider.lower()
            )

        except ValueError as exc:

            raise RoutingUnavailableError(
                "Unsupported routing provider"
            ) from exc

        if provider not in (
            ETAProvider.OSRM,
            ETAProvider.ORS,
        ):

            raise RoutingUnavailableError(
                "Invalid road routing provider"
            )

        if (
            not math.isfinite(response.distance_km)
            or response.distance_km < 0
        ):

            raise RoutingUnavailableError(
                "Invalid provider distance"
            )

        if (
            not math.isfinite(response.eta_minutes)
            or response.eta_minutes < 0
        ):

            raise RoutingUnavailableError(
                "Invalid provider duration"
            )

        return provider


    # ------------------------------------------------------
    # Fetch Actual Road Route
    # ------------------------------------------------------

    async def fetch_route(
        self,
        origin: ETACoordinate,
        destination: ETACoordinate,
    ) -> RouteResponse:

        request = self.build_route_request(
            origin,
            destination,
        )

        try:

            async with get_provider_semaphore():

                response = (
                    await self.routing_service.calculate_route(
                        request
                    )
                )

        except RouteNotFoundError as exc:

            logger.warning(
                "No road route found"
            )

            raise RoutingUnavailableError(
                "No road route found"
            ) from exc

        except ProviderError as exc:

            logger.warning(
                "Routing providers unavailable"
            )

            raise RoutingUnavailableError(
                "Routing providers unavailable"
            ) from exc

        self.validate_response(response)

        logger.info(
            "Road route received: provider=%s "
            "distance_km=%.2f duration_minutes=%.2f",
            response.provider,
            response.distance_km,
            response.eta_minutes,
        )

        return response


    # ------------------------------------------------------
    # ETA Route Resolver
    # ------------------------------------------------------

    async def resolve_eta(
        self,
        request: ETARequest,
    ) -> RouteETAResult:

        response = await self.fetch_route(
            request.origin,
            request.destination,
        )

        provider = self.validate_response(
            response
        )

        return RouteETAResult(
            distance_meters=kilometers_to_meters(
                response.distance_km
            ),
            duration_seconds=minutes_to_seconds(
                response.eta_minutes
            ),
            provider=provider,
            cached=False,
            is_estimated=False,
            traffic_already_included=(
                response.traffic_aware
            ),
        )


    # ------------------------------------------------------
    # Road Distance Resolver
    # ------------------------------------------------------

    async def resolve_distance(
        self,
        request: DistanceRequest,
    ) -> RoadDistanceResult:

        response = await self.fetch_route(
            request.origin,
            request.destination,
        )

        provider = self.validate_response(
            response
        )

        return RoadDistanceResult(
            distance_meters=kilometers_to_meters(
                response.distance_km
            ),
            provider=provider,
            cached=False,
            is_estimated=False,
        )

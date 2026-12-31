from typing import Optional

from app.services.routing_service import RoutingService

from app.services.production_routing import (
    ProductionRoutingAdapter,
)

from app.services.distance_engine import DistanceEngine
from app.services.eta_engine import ETAEngine


# ==========================================================
# Production Distance Engine
# ==========================================================

def create_production_distance_engine(
    allow_fallback: bool = False,
    routing_service_instance: Optional[
        RoutingService
    ] = None,
) -> DistanceEngine:

    adapter = ProductionRoutingAdapter(
        service=routing_service_instance,
    )

    return DistanceEngine(
        road_resolver=adapter.resolve_distance,
        allow_fallback=allow_fallback,
    )


# ==========================================================
# Production ETA Engine
# ==========================================================

def create_production_eta_engine(
    allow_fallback: bool = False,
    routing_service_instance: Optional[
        RoutingService
    ] = None,
) -> ETAEngine:

    adapter = ProductionRoutingAdapter(
        service=routing_service_instance,
    )

    # ETAEngine already attempts production routing.
    #
    # The internal DistanceEngine must not repeat
    # the same routing operation after failure.

    distance_engine = DistanceEngine(
        allow_fallback=allow_fallback,
    )

    return ETAEngine(
        distance_engine=distance_engine,
        route_resolver=adapter.resolve_eta,
        allow_fallback=allow_fallback,
    )

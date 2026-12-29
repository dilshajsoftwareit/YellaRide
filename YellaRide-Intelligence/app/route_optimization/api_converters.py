from dataclasses import asdict

from .models import (
    Coordinate,
    RouteCandidate,
    RouteOptimizationRequest,
    RouteOptimizationResponse,
)

from .api_schemas import (
    CoordinateSchema,
    RouteSchema,
    OptimizationRequestSchema,
    OptimizationResponseSchema,
    ReroutingRequestSchema,
)

from .rerouting_models import ReroutingRequest


def to_coordinate(
    data: CoordinateSchema,
) -> Coordinate:

    return Coordinate(
        latitude=data.latitude,
        longitude=data.longitude,
    )


def to_optimization_request(
    data: OptimizationRequestSchema,
) -> RouteOptimizationRequest:

    return RouteOptimizationRequest(
        origin=to_coordinate(data.origin),
        destination=to_coordinate(data.destination),
        preference=data.preference,
        alternatives=data.alternatives,
        traffic_level=data.traffic_level.value,
    )


def to_route_candidate(
    data: RouteSchema,
) -> RouteCandidate:

    return RouteCandidate(
        route_id=data.route_id,
        provider=data.provider,
        distance_meters=data.distance_meters,
        duration_seconds=data.duration_seconds,
        eta_seconds=data.eta_seconds,
        score=data.score,
        geometry=[
            to_coordinate(point)
            for point in data.geometry
        ],
    )


def to_route_schema(
    route: RouteCandidate,
) -> RouteSchema:

    return RouteSchema.model_validate(
        asdict(route)
    )


def to_optimization_response(
    result: RouteOptimizationResponse,
) -> OptimizationResponseSchema:

    return OptimizationResponseSchema(
        selected_route=to_route_schema(
            result.selected_route
        ),
        alternative_routes=[
            to_route_schema(route)
            for route in result.alternative_routes
        ],
        preference=result.preference,
        total_routes=result.total_routes,
        **result.metadata,
        processing_time_ms=result.processing_time_ms,
    )


def to_rerouting_request(
    data: ReroutingRequestSchema,
) -> ReroutingRequest:

    return ReroutingRequest(
        current_location=to_coordinate(
            data.current_location
        ),
        active_route=to_route_candidate(
            data.active_route
        ),
        previous_eta_seconds=(
            data.previous_eta_seconds
        ),
        current_eta_seconds=(
            data.current_eta_seconds
        ),
        seconds_since_last_reroute=(
            data.seconds_since_last_reroute
        ),
        gps_accuracy_meters=(
            data.gps_accuracy_meters
        ),
    )
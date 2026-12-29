import logging

from dataclasses import asdict

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Request,
)
from .api_schemas import (
    OptimizationRequestSchema,
    OptimizationResponseSchema,
    AlternativesResponseSchema,
    ReroutingRequestSchema,
    ReroutingResponseSchema,
)

from .api_converters import (
    to_optimization_request,
    to_optimization_response,
    to_route_schema,
    to_rerouting_request,
)

from .api_dependencies import (
    get_optimization_service,
    get_cache_statistics,
)

from .service import RouteOptimizationService

from .rerouting import ReroutingEngine

from .exceptions import (
    RouteNotFoundError,
    RouteProviderError,
    RouteTimeoutError,
    RouteOptimizationError,
)


logger = logging.getLogger(__name__)


router = APIRouter(
    prefix="/api/v1/routes",
    tags=["Route Optimization"],
)


async def execute_optimization(
    payload,
    service,
):

    try:

        request = to_optimization_request(
            payload
        )

        return await service.optimize(
            request
        )

    except RouteNotFoundError as exc:

        raise HTTPException(
            status_code=404,
            detail="No suitable route found",
        ) from exc

    except RouteTimeoutError as exc:

        raise HTTPException(
            status_code=504,
            detail="Routing provider timed out",
        ) from exc

    except RouteProviderError as exc:

        raise HTTPException(
            status_code=503,
            detail="Routing providers unavailable",
        ) from exc

    except ValueError as exc:

        raise HTTPException(
            status_code=422,
            detail="Invalid route request",
        ) from exc

    except RouteOptimizationError as exc:

        logger.exception(
            "Route optimization failed"
        )

        raise HTTPException(
            status_code=500,
            detail="Route optimization failed",
        ) from exc


@router.post(
    "/optimize",
    response_model=OptimizationResponseSchema,
)
async def optimize_route(
    payload: OptimizationRequestSchema,
    service: RouteOptimizationService = Depends(
        get_optimization_service
    ),
):

    result = await execute_optimization(
        payload,
        service,
    )

    return to_optimization_response(
        result
    )


@router.post(
    "/alternatives",
    response_model=AlternativesResponseSchema,
)
async def alternative_routes(
    payload: OptimizationRequestSchema,
    service: RouteOptimizationService = Depends(
        get_optimization_service
    ),
):

    result = await execute_optimization(
        payload,
        service,
    )

    routes = [
        result.selected_route,
        *result.alternative_routes,
    ]

    return AlternativesResponseSchema(
        routes=[
            to_route_schema(route)
            for route in routes
        ],
        total_routes=len(routes),
        **result.metadata,
        preference=result.preference,
    )


@router.post(
    "/reroute/evaluate",
    response_model=ReroutingResponseSchema,
)
async def evaluate_rerouting(
    payload: ReroutingRequestSchema,
    http_request: Request,
):

    engine = ReroutingEngine()

    request = to_rerouting_request(
        payload
    )

    decision = engine.evaluate(
        request
    )

    service = getattr(http_request.app.state, "route_optimization_service", None)
    if hasattr(service, "metrics"):
        service.metrics.record_rerouting(decision)

    return ReroutingResponseSchema(
        **asdict(decision)
    )


@router.get("/cache/stats")
async def cache_statistics(
    request: Request,
):

    return get_cache_statistics(
        request
    )


@router.get("/health")
async def optimization_health(
    request: Request,
):

    service = getattr(
        request.app.state,
        "route_optimization_service",
        None,
    )

    if service is None:

        raise HTTPException(
            status_code=503,
            detail="Optimization service unavailable",
        )

    return {
        "module": "M05",
        "service": "route_optimization",
        "status": "initialized",
        "provider": (
            service.route_engine.provider.name
        ),
        "eta_integration_enabled": (
            service.config.enable_eta_integration
        ),
        "eta_provider_configured": (
            service.eta_engine.provider is not None
        ),
    }

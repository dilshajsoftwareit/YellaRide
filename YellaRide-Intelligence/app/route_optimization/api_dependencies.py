from fastapi import HTTPException, Request

from .service import RouteOptimizationService


def get_optimization_service(
    request: Request,
) -> RouteOptimizationService:

    service = getattr(
        request.app.state,
        "route_optimization_service",
        None,
    )

    if service is None:

        raise HTTPException(
            status_code=503,
            detail=(
                "Route optimization service "
                "is not initialized"
            ),
        )

    return service


def get_cache_statistics(
    request: Request,
) -> dict:

    service = get_optimization_service(
        request
    )

    provider = service.route_engine.provider

    cache = getattr(
        provider,
        "cache",
        None,
    )

    if cache is None:

        return {
            "cache_enabled": False,
        }

    return {
        "cache_enabled": True,
        "cache_type": type(cache).__name__,
        "statistics": cache.stats(),
    }

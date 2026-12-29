from fastapi import (
    APIRouter,
    HTTPException,
    Request,
)

from .infrastructure import (
    collect_infrastructure_metrics,
)


router = APIRouter(
    prefix="/api/v1/routes/monitoring",
    tags=["Route Optimization Monitoring"],
)


def get_monitored_service(request):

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

    if not hasattr(service, "metrics"):

        raise HTTPException(
            status_code=503,
            detail="Monitoring is not initialized",
        )

    return service


@router.get("/metrics")
async def monitoring_metrics(
    request: Request,
):

    service = get_monitored_service(
        request
    )

    return {
        "module": "M05",
        "service": "route_optimization",
        "metrics": service.metrics.snapshot(),
    }


@router.get("/infrastructure")
async def infrastructure_metrics(
    request: Request,
):

    service = get_monitored_service(
        request
    )

    return collect_infrastructure_metrics(
        service
    )


@router.get("/summary")
async def monitoring_summary(
    request: Request,
):

    service = get_monitored_service(
        request
    )

    return {
        "module": "M05",
        "status": "initialized",

        "optimization": (
            service.metrics.snapshot()
        ),

        "infrastructure": (
            collect_infrastructure_metrics(
                service
            )
        ),
    }

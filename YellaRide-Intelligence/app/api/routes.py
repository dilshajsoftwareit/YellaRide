from fastapi import APIRouter, HTTPException

from app.schemas.route import (
    RouteRequest,
    RouteResponse
)

from app.services.routing_service import (
    routing_service
)

from app.core.exceptions import (
    RouteNotFoundError,
    ProviderUnavailableError
)


router = APIRouter(
    prefix="/api/v1/routes",
    tags=["Routing"]
)


@router.post(
    "/calculate",
    response_model=RouteResponse
)
async def calculate_route(request: RouteRequest):

    try:

        return await routing_service.calculate_route(
            request
        )

    except RouteNotFoundError:

        raise HTTPException(
            status_code=404,
            detail="No road route found"
        )

    except ProviderUnavailableError:

        raise HTTPException(
            status_code=503,
            detail="Routing service unavailable"
        )

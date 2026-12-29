import logging

from pathlib import Path

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
)

from fastapi.responses import FileResponse

from .api_dependencies import (
    get_optimization_service,
)

from .api_router import execute_optimization

from .api_schemas import (
    OptimizationRequestSchema,
)

from .geojson import optimization_to_geojson

from .service import RouteOptimizationService


logger = logging.getLogger(__name__)


router = APIRouter(
    prefix="/api/v1/routes",
    tags=["Route Visualization"],
)


VISUALIZATION_PATH = (
    Path(__file__).resolve().parent
    / "visualization"
    / "index.html"
)


@router.post("/geojson")
async def generate_geojson(
    payload: OptimizationRequestSchema,
    service: RouteOptimizationService = Depends(
        get_optimization_service
    ),
):

    result = await execute_optimization(
        payload,
        service,
    )

    try:

        return optimization_to_geojson(
            result
        )

    except ValueError as exc:

        logger.warning(
            "Route geometry unavailable"
        )

        raise HTTPException(
            status_code=502,
            detail="Valid route geometry unavailable",
        ) from exc


@router.get(
    "/visualization",
    include_in_schema=False,
)
async def visualization_dashboard():

    if not VISUALIZATION_PATH.is_file():

        raise HTTPException(
            status_code=404,
            detail="Visualization page unavailable",
        )

    return FileResponse(
        VISUALIZATION_PATH,
        media_type="text/html",
    )
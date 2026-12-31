
import asyncio

from datetime import datetime
from typing import Awaitable, TypeVar

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
)

from app.schemas.eta import (
    DistanceRequest,
    DistanceResponse,
    ETARequest,
    ETAResponse,
)

from app.schemas.pickup_eta import (
    PickupETARequest,
    PickupETAResponse,
)

from app.schemas.destination_eta import (
    DestinationETARequest,
    DestinationETAResponse,
)

from app.schemas.distance_matrix import (
    DistanceMatrixRequest,
    DistanceMatrixResponse,
)

from app.schemas.multi_stop import (
    MultiStopETARequest,
    MultiStopETAResponse,
)

from app.services.distance_engine import (
    DistanceEngine,
    RoutingUnavailableError,
)

from app.services.eta_engine import (
    ETAEngine,
    ETAEngineError,
)

from app.services.eta_factory import (
    create_production_distance_engine,
    create_production_eta_engine,
)

from app.services.pickup_eta import PickupETAEngine

from app.services.destination_eta import (
    DestinationETAEngine,
)

from app.services.distance_matrix import (
    DistanceMatrixEngine,
)

from app.services.multi_stop_eta import (
    MultiStopETAEngine,
)
from app.core.eta_monitoring import (
    observe_calculation,
)

# ==========================================================
# API Router Configuration
# ==========================================================

router = APIRouter(
    prefix="/api/v1/eta",
    tags=["ETA Intelligence"],
    responses={
        503: {
            "description": "Routing unavailable"
        },
        504: {
            "description": "Calculation timed out"
        },
    },
)


REQUEST_TIMEOUT_SECONDS = 60.0

MATRIX_PAIR_TIMEOUT_SECONDS = 45.0

MAX_API_MATRIX_PAIRS = 25

MATRIX_CONCURRENCY = 4


ResponseT = TypeVar("ResponseT")


# ==========================================================
# Dependency Injection
# ==========================================================

async def get_eta_engine(
    allow_estimated_fallback: bool = Query(
        False,
        description=(
            "Allow approximate distance/speed ETA "
            "when road routing fails"
        ),
    ),
) -> ETAEngine:

    return create_production_eta_engine(
        allow_fallback=allow_estimated_fallback
    )


async def get_distance_engine(
    allow_estimated_fallback: bool = Query(
        False,
        description=(
            "Allow estimated road distance "
            "when routing fails"
        ),
    ),
) -> DistanceEngine:

    return create_production_distance_engine(
        allow_fallback=allow_estimated_fallback
    )


# ==========================================================
# Departure Time Validation
# ==========================================================

def validate_departure_time(
    value: datetime | None,
) -> None:

    if (
        value is not None
        and value.utcoffset() is None
    ):

        raise HTTPException(
            status_code=422,
            detail=(
                "Departure time must include a timezone"
            ),
        )


# ==========================================================
# Common Calculation and Error Handling
# ==========================================================

async def run_calculation(
    calculation: Awaitable[ResponseT],
) -> ResponseT:

    try:

        result = await asyncio.wait_for(
            calculation,
            timeout=REQUEST_TIMEOUT_SECONDS,
        )

        observe_calculation(result)

        return result

    except asyncio.TimeoutError as exc:

        raise HTTPException(
            status_code=504,
            detail="ETA calculation timed out",
        ) from exc

    except (
        ETAEngineError,
        RoutingUnavailableError,
    ) as exc:

        raise HTTPException(
            status_code=503,
            detail="Routing or ETA service unavailable",
        ) from exc


# ==========================================================
# 1. Distance API
# ==========================================================

@router.post(
    "/distance",
    response_model=DistanceResponse,
)
async def calculate_distance(
    request: DistanceRequest,
    engine: DistanceEngine = Depends(
        get_distance_engine
    ),
):

    return await run_calculation(
        engine.calculate(request)
    )


# ==========================================================
# 2. General ETA API
# ==========================================================

@router.post(
    "/calculate",
    response_model=ETAResponse,
)
async def calculate_eta(
    request: ETARequest,
    engine: ETAEngine = Depends(
        get_eta_engine
    ),
):

    validate_departure_time(
        request.departure_time
    )

    return await run_calculation(
        engine.calculate(request)
    )


# ==========================================================
# 3. Pickup ETA API
# ==========================================================

@router.post(
    "/pickup",
    response_model=PickupETAResponse,
)
async def calculate_pickup_eta(
    request: PickupETARequest,
    engine: ETAEngine = Depends(
        get_eta_engine
    ),
):

    validate_departure_time(
        request.departure_time
    )

    service = PickupETAEngine(
        eta_engine=engine
    )

    return await run_calculation(
        service.calculate(request)
    )


# ==========================================================
# 4. Destination ETA API
# ==========================================================

@router.post(
    "/destination",
    response_model=DestinationETAResponse,
)
async def calculate_destination_eta(
    request: DestinationETARequest,
    engine: ETAEngine = Depends(
        get_eta_engine
    ),
):

    validate_departure_time(
        request.departure_time
    )

    service = DestinationETAEngine(
        eta_engine=engine
    )

    return await run_calculation(
        service.calculate(request)
    )


# ==========================================================
# 5. Distance Matrix API
# ==========================================================

@router.post(
    "/matrix",
    response_model=DistanceMatrixResponse,
)
async def calculate_distance_matrix(
    request: DistanceMatrixRequest,
    engine: ETAEngine = Depends(
        get_eta_engine
    ),
):

    if request.total_pairs > MAX_API_MATRIX_PAIRS:

        raise HTTPException(
            status_code=422,
            detail=(
                f"API matrix cannot exceed "
                f"{MAX_API_MATRIX_PAIRS} pairs"
            ),
        )

    service = DistanceMatrixEngine(
        eta_engine=engine,
        max_concurrency=MATRIX_CONCURRENCY,
        pair_timeout_seconds=(
            MATRIX_PAIR_TIMEOUT_SECONDS
        ),
    )

    return await run_calculation(
        service.calculate(request)
    )


# ==========================================================
# 6. Multi-Stop ETA API
# ==========================================================

@router.post(
    "/multi-stop",
    response_model=MultiStopETAResponse,
)
async def calculate_multi_stop_eta(
    request: MultiStopETARequest,
    engine: ETAEngine = Depends(
        get_eta_engine
    ),
):

    service = MultiStopETAEngine(
        eta_engine=engine
    )

    return await run_calculation(
        service.calculate(request)
    )

import os
import secrets

from fastapi import (
    APIRouter,
    Header,
    HTTPException,
    Response,
)

from app.core import eta_monitoring


# ==========================================================
# Internal Metrics Router
# ==========================================================

router = APIRouter()


# ==========================================================
# Protected ETA Metrics Endpoint
# ==========================================================

@router.get(
    "/internal/eta/metrics",
    include_in_schema=False,
)
def get_eta_metrics(

    response: Response,

    x_metrics_token: str | None = Header(
        default=None
    ),

):

    expected = os.getenv(
        "ETA_METRICS_TOKEN",
        "",
    )

    # Disable the endpoint when a valid
    # monitoring token is not configured.

    if len(expected) < 32:

        raise HTTPException(
            status_code=503,
            detail="Metrics disabled",
        )

    # Validate the supplied monitoring token.

    if (

        x_metrics_token is None

        or not secrets.compare_digest(

            x_metrics_token.encode(
                "utf-8"
            ),

            expected.encode(
                "utf-8"
            ),

        )

    ):

        raise HTTPException(
            status_code=401,
            detail="Unauthorized",
        )

    response.headers[
        "Cache-Control"
    ] = "no-store"

    return eta_monitoring.metrics.snapshot()

from fastapi import FastAPI

from app.api.eta_metrics import (
    router as eta_metrics_router,
)

from app.core.eta_monitoring import (
    ETAMonitoringMiddleware,
)

from app.api.eta import router as eta_router

from app.core.config import settings

from app.api.gps import router as gps_router

from app.api.routes import (
    router as routing_router
)

from app.api.usage import (
    router as usage_router
)

from app.api.location import (
    router as location_router
)

from app.api.drivers import (
    router as driver_router
)

from app.api.service_areas import (
    router as service_area_router
)

from app.api.driver_matching import (
    router as driver_matching_router
)

import logging
import re
from uuid import uuid4
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError
from app.core.matching_monitoring import metrics

logging.getLogger("httpx").setLevel(
    logging.WARNING
)

logging.getLogger("httpcore").setLevel(
    logging.WARNING
)

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description=(
        "YellaRide Route and ETA Intelligence"
    )
)

@app.middleware("http")
async def correlation(request, call_next):
    cid = request.headers.get("X-Request-ID", "")
    request.state.cid = cid if re.fullmatch(r"[a-zA-Z0-9_-]{1,80}", cid) else uuid4().hex
    response = await call_next(request)
    response.headers["X-Request-ID"] = request.state.cid
    return response


@app.exception_handler(SQLAlchemyError)
async def unavailable(request, exc):
    metrics.count("database_errors")
    return JSONResponse({"detail": "database_unavailable", "request_id": request.state.cid}, status_code=503)


app.include_router(routing_router)

app.include_router(usage_router)

app.include_router(location_router)

app.include_router(driver_router)

app.include_router(service_area_router)

app.include_router(driver_matching_router)

app.include_router(gps_router)

app.include_router(eta_router)

app.add_middleware(ETAMonitoringMiddleware)

app.include_router(eta_metrics_router)

@app.get("/")
def home():

    return {
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "status": "running"
    }

@app.get("/health")
def health():

    return {
        "status": "healthy"
    }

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

import logging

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

app.include_router(routing_router)

app.include_router(usage_router)

app.include_router(location_router)

app.include_router(driver_router)

app.include_router(service_area_router)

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

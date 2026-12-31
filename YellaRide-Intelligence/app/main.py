from fastapi import FastAPI
from app.pickup_optimization.api_router import router as pickup_router
from app.pickup_optimization.dependencies import install_pickup, pickup_lifespan

from app.route_optimization import api_router, visualization_router
from app.route_optimization.monitoring import router as monitoring_router
from app.route_optimization.live import create_live_service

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
    lifespan=pickup_lifespan,
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description=(
        "YellaRide Route and ETA Intelligence"
    )
)

app.state.route_optimization_service = create_live_service()
install_pickup(app)
app.include_router(pickup_router)
app.include_router(api_router.router)
app.include_router(visualization_router.router)
app.include_router(monitoring_router.router)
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

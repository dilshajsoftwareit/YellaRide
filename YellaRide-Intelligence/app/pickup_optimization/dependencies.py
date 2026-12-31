from contextlib import asynccontextmanager

import httpx

from app.core.config import settings, PROJECT_ROOT

from .cache import CachedProviders, PickupCache
from .config import PickupOptimizationConfig
from .demo import create_demo
from .monitoring import PickupMetrics
from .registry import PickupRegistry
from .road_snapping import OSRMRoadSnappingProvider
from .service import PickupService
from .walking import ORSWalkingProvider


def build_live(routes, config):
    metrics = PickupMetrics(config.monitoring_enabled)
    roads = OSRMRoadSnappingProvider(config) if config.snapping_provider == "osrm" else None
    walk = ORSWalkingProvider(
        settings.ORS_API_KEY, settings.ORS_BASE_URL, config.request_timeout_seconds
    ) if config.pedestrian_provider == "ors" else None
    access = PickupRegistry(PROJECT_ROOT / config.registry_path if config.registry_path else "")
    identity = (config.snapping_provider, settings.OSRM_BASE_URL, config.pedestrian_provider,
                settings.ORS_BASE_URL, bool(settings.ORS_API_KEY))
    providers = CachedProviders(config, PickupCache(config, metrics), roads, access, walk, identity)
    return PickupService(config, providers, routes, metrics)


def install_pickup(app, config=None):
    config = config or PickupOptimizationConfig.from_environment()
    app.state.pickup_service = build_live(app.state.route_optimization_service, config)
    app.state.pickup_demo = create_demo(config) if config.demo_enabled else None


@asynccontextmanager
async def pickup_lifespan(app):
    providers = app.state.pickup_service.providers
    async with httpx.AsyncClient() as client:
        for provider in (providers.roads, providers.walking):
            if provider is not None:
                provider.client = client
        try:
            yield
        finally:
            for provider in (providers.roads, providers.walking):
                if provider is not None:
                    provider.client = None

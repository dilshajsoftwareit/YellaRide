from dataclasses import replace
from typing import Optional

from .cache import RouteCache
from .cached_provider import CachedRoutingProvider
from .distributed_cache import DistributedRouteCache
from .fallback import FallbackRoutingProvider
from .config import (
    DEFAULT_CONFIG,
    RouteOptimizationConfig,
)
from .eta_provider import ETAProvider
from .provider import RoutingProvider
from .service import RouteOptimizationService


def create_route_optimization_service(
    primary_provider: RoutingProvider,
    secondary_provider: Optional[RoutingProvider] = None,
    eta_provider: Optional[ETAProvider] = None,
    config: Optional[RouteOptimizationConfig] = None,
    cache: Optional[RouteCache] = None,
    use_redis: bool = False,
    distributed_cache: Optional[DistributedRouteCache] = None,
) -> RouteOptimizationService:

    config = config or DEFAULT_CONFIG

    if use_redis:
        cache = distributed_cache or DistributedRouteCache(
            ttl_seconds=int(config.cache_ttl_seconds),
        )
    elif cache is None:

        cache = RouteCache(
            ttl_seconds=config.cache_ttl_seconds,
            max_entries=1000,
        )

    fallback_provider = FallbackRoutingProvider(
        primary=primary_provider,
        secondary=secondary_provider,
        config=config,
    )

    cached_provider = CachedRoutingProvider(
        provider=fallback_provider,
        cache=cache,
    )

    service = RouteOptimizationService(
        provider=cached_provider,
        config=config,
        eta_provider=eta_provider,
    )

    # Allow enough time for both provider attempts.
    # Keep the original timeout for ETA predictions.
    if (
        secondary_provider is not None
        and config.enable_provider_fallback
    ):

        service.route_engine.config = replace(
            config,
            request_timeout_seconds=(
                config.request_timeout_seconds * 2 + 0.5
            ),
        )

    return service

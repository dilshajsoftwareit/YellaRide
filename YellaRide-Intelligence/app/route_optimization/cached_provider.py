import logging
from inspect import isawaitable

from typing import List

from .cache import RouteCache
from .models import (
    RouteCandidate,
    RouteOptimizationRequest,
)
from .provider import RoutingProvider


logger = logging.getLogger(__name__)


class CachedRoutingProvider:

    def __init__(
        self,
        provider: RoutingProvider,
        cache: RouteCache,
    ):

        self.provider = provider
        self.cache = cache

    @property
    def name(self) -> str:
        return self.provider.name

    async def get_routes(
        self,
        request: RouteOptimizationRequest,
    ) -> List[RouteCandidate]:

        key = self.cache.build_key(
            request,
            self.name,
        )

        cached_routes = self.cache.get(key)
        if isawaitable(cached_routes):
            cached_routes = await cached_routes

        request.cache_status = "hit" if cached_routes is not None else "miss"
        if cached_routes is not None:

            logger.debug("Route cache hit")

            return cached_routes

        logger.debug("Route cache miss")

        routes = await self.provider.get_routes(
            request
        )

        status = routes[0].provider_status if routes else {}
        complete = len(routes) >= request.alternatives and "unavailable" not in status.values()
        if routes and (not status or complete):
            cache_write = self.cache.set(key, routes)
            if isawaitable(cache_write):
                await cache_write

        return routes

import asyncio
from dataclasses import replace
from time import perf_counter

from .monitoring.provider_metrics import ProviderAttemptMetrics

from .exceptions import RouteTimeoutError
from typing import List, Optional

from .config import (
    DEFAULT_CONFIG,
    RouteOptimizationConfig,
)
from .engine import RouteOptimizationEngine
from .exceptions import (
    RouteNotFoundError,
    RouteProviderError,
)
from .models import (
    RouteCandidate,
    RouteOptimizationRequest,
)
from .provider import RoutingProvider


from .route_similarity import distinct, road_id


class FallbackRoutingProvider:

    def __init__(
        self,
        primary: RoutingProvider,
        secondary: Optional[RoutingProvider] = None,
        config: Optional[RouteOptimizationConfig] = None,
    ):

        self.primary = primary
        self.secondary = secondary
        self.config = config or DEFAULT_CONFIG

        self.fallback_count = 0

        self.provider_metrics = ProviderAttemptMetrics()

    @property
    def name(self) -> str:

        if self.secondary is None:
            return self.primary.name

        return (
            f"{self.primary.name}:"
            f"{self.secondary.name}"
        )

    async def get_routes(
        self,
        request: RouteOptimizationRequest,
    ) -> List[RouteCandidate]:

        routes, counts, status = [], {}, {}
        failed = None
        for provider in (self.primary, self.secondary):
            if provider is None:
                break
            if provider is self.secondary:
                if not self.config.enable_provider_fallback:
                    break
                # Geometry-free legacy providers support failure fallback only.
                if routes and (len(routes) >= request.alternatives or not routes[0].geometry):
                    break
                self.fallback_count += 1

            counts[provider.name] = 0

            started = perf_counter()

            try:
                batch = await RouteOptimizationEngine(
                    provider,
                    self.config,
                ).generate_routes(
                    request,
                    limit=False,
                )

            except RouteNotFoundError:

                status[provider.name] = "no_route"

                self.provider_metrics.record(
                    provider=provider.name,
                    status="no_route",
                    latency_ms=(perf_counter() - started) * 1000,
                )

                continue

            except RouteProviderError as exc:

                failed = exc
                status[provider.name] = "unavailable"

                self.provider_metrics.record(
                    provider=provider.name,
                    status="unavailable",
                    latency_ms=(perf_counter() - started) * 1000,
                    timed_out=isinstance(exc, RouteTimeoutError),
                )

                continue

            counts[provider.name] = len(batch)
            status[provider.name] = "success"

            self.provider_metrics.record(
                provider=provider.name,
                status="success",
                latency_ms=(perf_counter() - started) * 1000,
                route_count=len(batch),
            )

            if self.secondary is None:
                return batch
            counts[provider.name] = len(batch)
            status[provider.name] = "success"
            routes = await asyncio.to_thread(distinct, routes + batch)

        if not routes:
            if failed:
                raise failed
            raise RouteNotFoundError("No road route")
        if not routes[0].geometry:
            return routes
        return [
            replace(r, route_id=road_id(r), provider_counts=counts, provider_status=status)
            for r in routes
        ]

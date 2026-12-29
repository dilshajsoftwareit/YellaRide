import asyncio
import logging

from dataclasses import replace
from math import isfinite
from typing import List, Optional

from .config import (
    DEFAULT_CONFIG,
    RouteOptimizationConfig,
)
from .eta_provider import ETAProvider
from .models import (
    RouteCandidate,
    RouteOptimizationRequest,
)


logger = logging.getLogger(__name__)


class ETAIntegrationEngine:
    """Enrich route candidates with predicted ETA."""

    def __init__(
        self,
        provider: Optional[ETAProvider] = None,
        config: Optional[RouteOptimizationConfig] = None,
    ):
        self.provider = provider
        self.config = config or DEFAULT_CONFIG

    async def enrich_routes(
        self,
        routes: List[RouteCandidate],
        request: RouteOptimizationRequest,
    ) -> List[RouteCandidate]:

        if not self.config.enable_eta_integration:
            return routes

        if self.provider is None:
            return routes

        tasks = [
            self._enrich_route(route, request)
            for route in routes
        ]

        enriched_routes = list(
            await asyncio.gather(*tasks)
        )

        # Use a consistent duration source for all routes.
        if any(
            route.eta_seconds is None
            for route in enriched_routes
        ):
            logger.warning(
                "Incomplete ETA predictions. "
                "Using provider durations for all routes."
            )

            return [
                replace(route, eta_seconds=None)
                for route in enriched_routes
            ]

        return enriched_routes

    async def _enrich_route(
        self,
        route: RouteCandidate,
        request: RouteOptimizationRequest,
    ) -> RouteCandidate:

        try:
            prediction = await asyncio.wait_for(
                self.provider.predict_eta(
                    route,
                    request,
                ),
                timeout=self.config.request_timeout_seconds,
            )

            if isinstance(prediction, bool):
                raise ValueError("Invalid ETA prediction")

            eta_seconds = float(prediction)

            if (
                not isfinite(eta_seconds)
                or eta_seconds <= 0
            ):
                raise ValueError("Invalid ETA prediction")

            logger.debug(
                "ETA prediction completed: route=%s",
                route.route_id,
            )

            return replace(
                route,
                eta_seconds=eta_seconds,
            )

        except Exception as exc:

            logger.warning(
                "ETA prediction failed: route=%s error=%s",
                route.route_id,
                type(exc).__name__,
            )

            return replace(
                route,
                eta_seconds=None,
            )
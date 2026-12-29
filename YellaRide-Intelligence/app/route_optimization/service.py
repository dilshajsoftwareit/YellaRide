import logging

from time import perf_counter
from typing import Optional

from .config import (
    DEFAULT_CONFIG,
    RouteOptimizationConfig,
)
from .engine import RouteOptimizationEngine
from .scoring import RouteScoringEngine
from .provider import RoutingProvider
from .eta_provider import ETAProvider
from .eta_integration import ETAIntegrationEngine
from .models import (
    RouteOptimizationRequest,
    RouteOptimizationResponse,
)
from .exceptions import RouteNotFoundError


logger = logging.getLogger(__name__)


class RouteOptimizationService:
    """Coordinates routing, ETA, scoring and selection."""

    def __init__(
        self,
        provider: RoutingProvider,
        config: Optional[RouteOptimizationConfig] = None,
        eta_provider: Optional[ETAProvider] = None,
    ):
        self.config = config or DEFAULT_CONFIG

        self.route_engine = RouteOptimizationEngine(
            provider=provider,
            config=self.config,
        )

        self.scoring_engine = RouteScoringEngine(
            config=self.config,
        )

        self.eta_engine = ETAIntegrationEngine(
            provider=eta_provider,
            config=self.config,
        )

    async def optimize(
        self,
        request: RouteOptimizationRequest,
    ) -> RouteOptimizationResponse:

        start_time = perf_counter()

        logger.info(
            "Starting route optimization: preference=%s",
            request.preference.value,
        )

        # Step 1: Generate routes.
        candidates = await self.route_engine.generate_routes(
            request, limit=False
        )

        if not candidates:
            raise RouteNotFoundError(
                "No routes available for optimization"
            )

        # Step 2: Enrich routes with predicted ETA.
        candidates = await self.eta_engine.enrich_routes(
            candidates,
            request,
        )

        # Step 3: Score and rank routes.
        ranked_routes = self.scoring_engine.score_routes(
            routes=candidates,
            preference=request.preference,
        )

        # Step 4: Select the optimal route.
        selected_route = ranked_routes[0]

        alternative_routes = ranked_routes[1:request.alternatives]

        processing_time_ms = (
            perf_counter() - start_time
        ) * 1000

        response = RouteOptimizationResponse(
            selected_route=selected_route,
            metadata=dict(
                requested_routes=request.alternatives,
                total_candidates=len(candidates),
                cache_status=request.cache_status,
                provider_status=selected_route.provider_status,
                provider_counts=selected_route.provider_counts,
                duration_source=(
                    getattr(self.eta_engine.provider, "source", "eta_provider")
                    if selected_route.eta_seconds is not None else "provider_duration"
                ),
            ),
            alternative_routes=alternative_routes,
            preference=request.preference,
            processing_time_ms=round(
                processing_time_ms, 3
            ),
        )

        logger.info(
            "Optimization completed: "
            "route=%s provider=%s candidates=%s "
            "score=%.4f processing_ms=%.3f",
            selected_route.route_id,
            selected_route.provider,
            response.total_routes,
            selected_route.score,
            response.processing_time_ms,
        )

        return response
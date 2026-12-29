import asyncio
import logging

from typing import List, Optional

from .config import (
    DEFAULT_CONFIG,
    RouteOptimizationConfig,
)
from .exceptions import (
    RouteNotFoundError,
    RouteProviderError,
    RouteTimeoutError,
)
from .models import (
    RouteCandidate,
    RouteOptimizationRequest,
)
from .provider import RoutingProvider


logger = logging.getLogger(__name__)


class RouteOptimizationEngine:

    def __init__(
        self,
        provider: RoutingProvider,
        config: Optional[RouteOptimizationConfig] = None,
    ):
        self.provider = provider
        self.config = config or DEFAULT_CONFIG

    async def generate_routes(
        self,
        request: RouteOptimizationRequest,
        *, limit: bool = True,
    ) -> List[RouteCandidate]:

        if request.alternatives > self.config.max_alternatives:
            raise ValueError(
                "Requested alternatives exceed configured limit"
            )

        if request.origin == request.destination:
            raise ValueError(
                "Origin and destination must be different"
            )

        logger.info(
            "Generating routes using provider=%s",
            self.provider.name,
        )

        try:
            routes = await asyncio.wait_for(
                self.provider.get_routes(request),
                timeout=self.config.request_timeout_seconds,
            )

        except asyncio.TimeoutError as exc:
            raise RouteTimeoutError(
                f"{self.provider.name} request timed out"
            ) from exc

        except RouteProviderError:
            raise

        except RouteNotFoundError:
            # An empty or invalid provider response is a valid
            # no-route result, not a provider outage.
            raise

        except Exception as exc:
            logger.exception("Routing provider failed")

            raise RouteProviderError(
                f"{self.provider.name} failed"
            ) from exc

        valid_routes = self._validate_routes(routes)

        if not valid_routes:
            raise RouteNotFoundError(
                "No valid routes were found"
            )

        logger.info(
            "Generated %s valid routes",
            len(valid_routes),
        )

        return valid_routes[:request.alternatives] if limit else valid_routes

    @staticmethod
    def _validate_routes(
        routes: List[RouteCandidate],
    ) -> List[RouteCandidate]:

        valid_routes = []
        seen_ids = set()

        for route in routes:

            if not isinstance(route, RouteCandidate):
                continue

            if route.distance_meters <= 0:
                continue

            if route.duration_seconds <= 0:
                continue

            if route.route_id in seen_ids:
                continue

            seen_ids.add(route.route_id)
            valid_routes.append(route)

        return valid_routes

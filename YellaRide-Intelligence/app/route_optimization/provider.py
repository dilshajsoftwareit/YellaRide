from typing import List, Protocol

from .models import (
    RouteCandidate,
    RouteOptimizationRequest,
)


class RoutingProvider(Protocol):

    @property
    def name(self) -> str:
        ...

    async def get_routes(
        self,
        request: RouteOptimizationRequest,
    ) -> List[RouteCandidate]:
        ...
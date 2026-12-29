from typing import List, Optional, Protocol

from .models import (
    RouteCandidate,
    RouteOptimizationRequest,
)


class AsyncRouteCache(Protocol):

    def build_key(
        self,
        request: RouteOptimizationRequest,
        provider: str,
    ) -> str:
        ...

    async def get(
        self,
        key: str,
    ) -> Optional[List[RouteCandidate]]:
        ...

    async def set(
        self,
        key: str,
        routes: List[RouteCandidate],
    ) -> None:
        ...
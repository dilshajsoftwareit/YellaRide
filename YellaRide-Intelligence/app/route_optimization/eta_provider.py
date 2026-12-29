from typing import Protocol

from .models import (
    RouteCandidate,
    RouteOptimizationRequest,
)


class ETAProvider(Protocol):
    """Interface for the existing ETA estimation engine."""

    async def predict_eta(
        self,
        route: RouteCandidate,
        request: RouteOptimizationRequest,
    ) -> float:
        """Return predicted travel duration in seconds."""
        ...
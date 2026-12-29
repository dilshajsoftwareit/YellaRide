from dataclasses import replace
from math import isfinite
from typing import List, Optional, Tuple

from .config import (
    DEFAULT_CONFIG,
    RouteOptimizationConfig,
)
from .models import (
    RouteCandidate,
    RoutePreference,
)
from .exceptions import RouteScoringError


class RouteScoringEngine:

    def __init__(
        self,
        config: Optional[RouteOptimizationConfig] = None,
    ):
        self.config = config or DEFAULT_CONFIG

    def get_weights(
        self,
        preference: RoutePreference,
    ) -> Tuple[float, float]:

        preference = RoutePreference(preference)

        if preference == RoutePreference.FASTEST:
            return 1.0, 0.0

        if preference == RoutePreference.SHORTEST:
            return 0.0, 1.0

        return (
            self.config.duration_weight,
            self.config.distance_weight,
        )

    def score_routes(
        self,
        routes: List[RouteCandidate],
        preference: RoutePreference = RoutePreference.BALANCED,
    ) -> List[RouteCandidate]:

        if not routes:
            raise RouteScoringError(
                "No routes available for scoring"
            )

        preference = RoutePreference(preference)

        self._validate_routes(routes)

        duration_weight, distance_weight = (
            self.get_weights(preference)
        )

        # Use predicted ETA only when it is available
        # for every candidate, ensuring fair comparison.
        use_eta = (
            self.config.enable_eta_integration
            and all(
                route.eta_seconds is not None
                and route.eta_seconds > 0
                for route in routes
            )
        )

        def duration(route):
            if use_eta:
                return route.eta_seconds

            return route.duration_seconds

        min_duration = min(
            duration(route) for route in routes
        )

        min_distance = min(
            route.distance_meters for route in routes
        )

        scored_routes = []

        for route in routes:

            normalized_duration = (
                duration(route) / min_duration
            )

            normalized_distance = (
                route.distance_meters / min_distance
            )

            score = (
                duration_weight * normalized_duration
                + distance_weight * normalized_distance
            )

            scored_routes.append(
                replace(route, score=score)
            )

        if preference == RoutePreference.SHORTEST:
            return sorted(
                scored_routes,
                key=lambda route: (
                    route.score,
                    route.distance_meters,
                    duration(route),
                    route.route_id,
                ),
            )

        return sorted(
            scored_routes,
            key=lambda route: (
                route.score,
                duration(route),
                route.distance_meters,
                route.route_id,
            ),
        )

    @staticmethod
    def _validate_routes(
        routes: List[RouteCandidate],
    ) -> None:

        for route in routes:

            if not isinstance(route, RouteCandidate):
                raise RouteScoringError(
                    "Invalid route candidate"
                )

            if (
                not isfinite(route.distance_meters)
                or route.distance_meters <= 0
            ):
                raise RouteScoringError(
                    f"Invalid distance: {route.route_id}"
                )

            if (
                not isfinite(route.duration_seconds)
                or route.duration_seconds <= 0
            ):
                raise RouteScoringError(
                    f"Invalid duration: {route.route_id}"
                )

            if route.eta_seconds is not None:
                if (
                    not isfinite(route.eta_seconds)
                    or route.eta_seconds <= 0
                ):
                    raise RouteScoringError(
                        f"Invalid ETA: {route.route_id}"
                    )
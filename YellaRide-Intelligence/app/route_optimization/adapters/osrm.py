from typing import Awaitable, Callable, List

from ..models import (
    RouteCandidate,
    RouteOptimizationRequest,
)
from ..exceptions import (
    RouteProviderError,
    InvalidRouteError,
)
from .utils import parse_geometry


class OSRMRouteAdapter:

    name = "osrm"

    def __init__(
        self,
        fetch_routes: Callable[..., Awaitable[dict]],
    ):
        self.fetch_routes = fetch_routes

    async def get_routes(
        self,
        request: RouteOptimizationRequest,
    ) -> List[RouteCandidate]:

        coordinates = (
            f"{request.origin.longitude},"
            f"{request.origin.latitude};"
            f"{request.destination.longitude},"
            f"{request.destination.latitude}"
        )

        params = {
            "alternatives": (
                str(request.alternatives - 1)
                if request.alternatives > 1
                else "false"
            ),
            "overview": "full",
            "geometries": "geojson",
            "steps": "false",
        }

        response = await self.fetch_routes(
            coordinates,
            params,
        )

        return self.parse_response(response)

    def parse_response(
        self,
        response: dict,
    ) -> List[RouteCandidate]:

        if not isinstance(response, dict):
            raise RouteProviderError(
                "Invalid OSRM response"
            )

        if response.get("code") in ("NoRoute", "NoSegment"):
            return []

        if response.get("code") != "Ok":
            raise RouteProviderError(
                response.get(
                    "message",
                    "OSRM routing failed",
                )
            )

        if not isinstance(response.get("routes"), list):
            raise RouteProviderError("Malformed route collection")
        candidates = []

        for index, route in enumerate(
            response.get("routes", [])
        ):

            try:
                candidate = RouteCandidate(
                    route_id=f"osrm_{index + 1}",
                    distance_meters=float(
                        route["distance"]
                    ),
                    duration_seconds=float(
                        route["duration"]
                    ),
                    provider=self.name,
                    geometry=parse_geometry(
                        route["geometry"]
                    ),
                )

                if candidate.distance_meters > 0 and candidate.duration_seconds > 0:
                    candidates.append(candidate)

            except (
                KeyError,
                TypeError,
                ValueError,
                InvalidRouteError,
            ):
                continue

        if response["routes"] and not candidates:
            raise RouteProviderError("Invalid road data")
        return candidates
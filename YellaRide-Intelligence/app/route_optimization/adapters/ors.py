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


WEIGHT_FACTOR = 1.4
SHARE_FACTOR = 0.6


class ORSRouteAdapter:

    name = "ors"

    def __init__(
        self,
        fetch_routes: Callable[..., Awaitable[dict]],
    ):
        self.fetch_routes = fetch_routes

    async def get_routes(
        self,
        request: RouteOptimizationRequest,
    ) -> List[RouteCandidate]:

        payload = {
            "units": "m",
            "instructions": False,
            "coordinates": [
                [
                    request.origin.longitude,
                    request.origin.latitude,
                ],
                [
                    request.destination.longitude,
                    request.destination.latitude,
                ],
            ]
        }

        if request.alternatives > 1:

            payload["alternative_routes"] = {
                "target_count": min(
                    request.alternatives, 3
                ),
                "weight_factor": WEIGHT_FACTOR,
                "share_factor": SHARE_FACTOR,
            }

        response = await self.fetch_routes(payload)

        return self.parse_response(response)

    def parse_response(
        self,
        response: dict,
    ) -> List[RouteCandidate]:

        if not isinstance(response, dict):
            raise RouteProviderError(
                "Invalid ORS response"
            )

        if "error" in response:
            raise RouteProviderError(
                "ORS routing failed"
            )

        if not isinstance(response.get("features"), list):
            raise RouteProviderError("Malformed route collection")
        candidates = []

        for index, feature in enumerate(
            response.get("features", [])
        ):

            try:
                summary = feature[
                    "properties"
                ]["summary"]

                candidate = RouteCandidate(
                    route_id=f"ors_{index + 1}",
                    distance_meters=float(
                        summary["distance"]
                    ),
                    duration_seconds=float(
                        summary["duration"]
                    ),
                    provider=self.name,
                    geometry=parse_geometry(
                        feature["geometry"]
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

        if response["features"] and not candidates:
            raise RouteProviderError("Invalid road data")
        return candidates
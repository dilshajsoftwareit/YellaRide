import math

import httpx

from app.core.config import settings
from app.core.exceptions import ProviderError, RouteNotFoundError
from app.core.logger import logger
from app.providers.base import MapProvider
from app.schemas.route import RouteRequest, RouteResponse


class ORSProvider(MapProvider):
    name = "ors"

    async def calculate_route(
        self,
        request: RouteRequest
    ) -> RouteResponse:
        if not settings.ORS_API_KEY:
            raise ProviderError("OpenRouteService API key is not configured")

        url = (
            f"{settings.ORS_BASE_URL.rstrip('/')}"
            "/v2/directions/driving-car/geojson"
        )
        payload = {
            "coordinates": [
                [request.pickup.longitude, request.pickup.latitude],
                [request.destination.longitude, request.destination.latitude]
            ]
        }

        try:
            async with httpx.AsyncClient(
                timeout=settings.REQUEST_TIMEOUT
            ) as client:
                response = await client.post(
                    url,
                    headers={"Authorization": settings.ORS_API_KEY},
                    json=payload
                )
                response.raise_for_status()
                data = response.json()
        except (httpx.HTTPError, ValueError) as exc:
            logger.warning("OpenRouteService request failed")
            raise ProviderError(
                "Routing provider unavailable"
            ) from exc

        if not isinstance(data, dict):
            raise ProviderError("Unexpected provider response")

        features = data.get("features")
        if isinstance(features, list) and not features:
            raise RouteNotFoundError("No route found")
        if not isinstance(features, list):
            raise ProviderError("Unexpected provider response")

        try:
            feature = features[0]
            summary = feature["properties"]["summary"]
            geometry = feature["geometry"]
            distance_meters = summary["distance"]
            duration_seconds = summary["duration"]
        except (KeyError, IndexError, TypeError) as exc:
            raise ProviderError(
                "Unexpected provider response"
            ) from exc
        if (
            not isinstance(geometry, dict)
            or any(type(value) not in (int, float) or not 0 <= value < math.inf
                   for value in (distance_meters, duration_seconds))
        ):
            raise ProviderError("Unexpected provider response")

        return RouteResponse(
            provider=self.name,
            distance_km=round(distance_meters / 1000, 2),
            eta_minutes=round(duration_seconds / 60, 2),
            geometry=geometry,
            traffic_aware=False
        )

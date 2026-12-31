import math

import httpx

from app.core.config import settings

from app.core.exceptions import (
    ProviderError,
    RouteNotFoundError
)

from app.providers.base import MapProvider

from app.schemas.route import (
    RouteRequest,
    RouteResponse
)


class OSRMProvider(MapProvider):

    name = "osrm"

    async def calculate_route(
        self,
        request: RouteRequest
    ) -> RouteResponse:

        pickup = request.pickup
        destination = request.destination

        coordinates = (
            f"{pickup.longitude},"
            f"{pickup.latitude};"
            f"{destination.longitude},"
            f"{destination.latitude}"
        )

        url = (
            f"{settings.OSRM_BASE_URL}"
            f"/route/v1/driving/{coordinates}"
        )

        params = {
            "overview": "full",
            "geometries": "geojson",
            "steps": "false"
        }

        try:

            async with httpx.AsyncClient(
                timeout=settings.REQUEST_TIMEOUT
            ) as client:

                response = await client.get(
                    url,
                    params=params
                )

                data = response.json()

                if not isinstance(data, dict):
                    raise ProviderError("Invalid OSRM payload")
                if data.get("code") in (
                    "NoRoute",
                    "NoSegment"
                ):
                    raise RouteNotFoundError(
                        "OSRM found no route"
                    )

                response.raise_for_status()

            if data.get("code") != "Ok":
                raise ProviderError(
                    "OSRM request failed"
                )

            routes = data["routes"]
            if not isinstance(routes, list):
                raise ProviderError("Invalid OSRM routes")

            if not routes:
                raise RouteNotFoundError(
                    "OSRM found no route"
                )

            if not isinstance(routes[0], dict):
                raise ProviderError("Invalid OSRM routes")
            route = routes[0]
            for field in ("distance", "duration"):
                value = route[field]
                if type(value) not in (int, float) or not math.isfinite(value) or value < 0:
                    raise ProviderError("Invalid OSRM route measurement")

            return RouteResponse(
                provider=self.name,
                distance_km=round(
                    route["distance"] / 1000, 2
                ),
                eta_minutes=round(
                    route["duration"] / 60, 2
                ),
                geometry=route["geometry"],
                traffic_aware=False
            )

        except (
            httpx.HTTPError,
            ValueError,
            KeyError,
            OverflowError,
            TypeError
        ) as exc:

            raise ProviderError(
                "OSRM provider request failed"
            ) from exc

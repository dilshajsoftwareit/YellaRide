import httpx

from app.core.config import settings

from app.core.exceptions import (
    ProviderError,
    RouteNotFoundError
)

class SnappingService:

    async def snap_to_road(
        self,
        latitude: float,
        longitude: float
    ):

        url = (
            f"{settings.OSRM_BASE_URL}"
            f"/nearest/v1/driving/"
            f"{longitude},{latitude}"
        )

        try:

            async with httpx.AsyncClient(
                timeout=settings.REQUEST_TIMEOUT
            ) as client:

                response = await client.get(
                    url,
                    params={"number": 1}
                )

                data = response.json()

                if data.get("code") == "NoSegment":

                    raise RouteNotFoundError(
                        "No nearby road found"
                    )

                response.raise_for_status()

            if data.get("code") != "Ok":

                raise ProviderError(
                    "Road snapping failed"
                )

            waypoints = data.get("waypoints", [])

            if not waypoints:

                raise RouteNotFoundError(
                    "No nearby road found"
                )

            waypoint = waypoints[0]

            snapped_lon, snapped_lat = (
                waypoint["location"]
            )

            distance = waypoint["distance"]

            return {
                "original_location": {
                    "latitude": latitude,
                    "longitude": longitude
                },

                "snapped_location": {
                    "latitude": snapped_lat,
                    "longitude": snapped_lon
                },

                "road_name": waypoint.get("name"),

                "snap_distance_meters": round(
                    distance, 2
                ),

                "requires_confirmation":
                    distance > 30,

                "provider": "osrm"
            }

        except (
            httpx.HTTPError,
            ValueError,
            KeyError,
            TypeError
        ) as exc:

            raise ProviderError(
                "Road snapping unavailable"
            ) from exc

snapping_service = SnappingService()

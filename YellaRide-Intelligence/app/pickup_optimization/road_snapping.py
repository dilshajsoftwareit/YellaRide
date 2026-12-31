from dataclasses import dataclass
from math import isfinite
from typing import List, Optional

import httpx

from app.core.config import settings

from app.route_optimization.models import Coordinate

from app.pickup_optimization.config import (
    PickupOptimizationConfig,
    DEFAULT_PICKUP_CONFIG,
)

from app.pickup_optimization.validation import (
    PickupLocationValidator,
)

from app.pickup_optimization.exceptions import (
    PickupProviderError,
    PickupTimeoutError,
    InvalidPickupLocationError,
)


@dataclass(frozen=True)
class SnappedRoadPoint:

    location: Coordinate
    distance_meters: float

    road_name: str = ""
    provider: str = "osrm"

    def __post_init__(self):

        PickupLocationValidator.validate_coordinate(
            self.location
        )

        if (
            isinstance(self.distance_meters, bool)
            or not isinstance(
                self.distance_meters, (int, float)
            )
            or not isfinite(self.distance_meters)
            or self.distance_meters < 0
        ):

            raise ValueError(
                "Invalid road snapping distance"
            )


class OSRMRoadSnappingProvider:

    name = "osrm"

    def __init__(
        self,
        config: Optional[
            PickupOptimizationConfig
        ] = None,
        base_url: Optional[str] = None,
        client: Optional[httpx.AsyncClient] = None,
    ):

        self.config = (
            config or DEFAULT_PICKUP_CONFIG
        )

        self.base_url = (
            base_url or settings.OSRM_BASE_URL
        ).rstrip("/")

        self.client = client

    async def _fetch(
        self,
        url: str,
        params: dict,
    ) -> dict:

        try:

            if self.client is not None:

                response = await self.client.get(
                    url,
                    params=params,
                    timeout=(
                        self.config.request_timeout_seconds
                    ),
                )

            else:

                async with httpx.AsyncClient(
                    timeout=(
                        self.config.request_timeout_seconds
                    )
                ) as client:

                    response = await client.get(
                        url,
                        params=params,
                    )

            data = response.json()

            if not isinstance(data, dict):

                raise PickupProviderError(
                    "Invalid OSRM response"
                )

            if (
                response.status_code in (200, 400)
                and data.get("code") == "NoSegment"
            ):

                return data

            response.raise_for_status()

            return data

        except httpx.TimeoutException as exc:

            raise PickupTimeoutError(
                "OSRM nearest road request timed out"
            ) from exc

        except (
            httpx.HTTPError,
            ValueError,
        ) as exc:

            raise PickupProviderError(
                "OSRM nearest road request failed"
            ) from exc

    async def find_nearest_roads(
        self,
        location: Coordinate,
        number: Optional[int] = None,
        radius_meters: Optional[float] = None,
    ) -> List[SnappedRoadPoint]:

        PickupLocationValidator.validate_coordinate(
            location
        )

        if number is None:

            number = self.config.max_candidates

        if (
            type(number) is not int
            or not 1 <= number <= 10
        ):

            raise ValueError(
                "Road candidate count must be between 1 and 10"
            )

        if radius_meters is None:

            radius_meters = (
                self.config.search_radius_meters
            )

        if (
            isinstance(radius_meters, bool)
            or not isinstance(
                radius_meters, (int, float)
            )
            or not isfinite(radius_meters)
            or radius_meters <= 0
        ):

            raise ValueError(
                "Invalid road search radius"
            )

        radius_meters = min(
            radius_meters,
            self.config.search_radius_meters,
        )

        coordinates = (
            f"{location.longitude},"
            f"{location.latitude}"
        )

        url = (
            f"{self.base_url}"
            f"/nearest/v1/driving/{coordinates}"
        )

        params = {
            "number": number,
        }

        data = await self._fetch(
            url,
            params,
        )

        return self.parse_response(
            data=data,
            radius_meters=radius_meters,
            limit=number,
        )

    @staticmethod
    def parse_response(
        data: dict,
        radius_meters: float,
        limit: int,
    ) -> List[SnappedRoadPoint]:

        if not isinstance(data, dict):
            raise PickupProviderError("Invalid nearest-road response")
        if data.get("code") == "NoSegment":

            return []

        if data.get("code") != "Ok":

            raise PickupProviderError(
                "OSRM nearest road lookup failed"
            )

        waypoints = data.get("waypoints")

        if not isinstance(waypoints, list):

            raise PickupProviderError(
                "Invalid OSRM waypoint response"
            )

        candidates = []

        for waypoint in waypoints:

            try:

                longitude, latitude = waypoint[
                    "location"
                ]

                distance = waypoint["distance"]

                point = SnappedRoadPoint(
                    location=Coordinate(
                        latitude=latitude,
                        longitude=longitude,
                    ),
                    distance_meters=distance,
                    road_name=str(
                        waypoint.get("name") or ""
                    ),
                )

                if distance > radius_meters:

                    continue

                candidates.append(point)

            except (
                KeyError,
                ValueError,
                TypeError,
                InvalidPickupLocationError,
                AttributeError,
                OverflowError,
            ):

                continue

        candidates.sort(
            key=lambda point: point.distance_meters
        )

        unique_candidates = []
        seen = set()

        for point in candidates:

            key = (
                round(point.location.latitude, 6),
                round(point.location.longitude, 6),
            )

            if key in seen:

                continue

            seen.add(key)
            unique_candidates.append(point)

        return unique_candidates[:limit]
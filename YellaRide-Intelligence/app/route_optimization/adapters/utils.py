from typing import List

from ..models import Coordinate
from ..exceptions import InvalidRouteError


def parse_geometry(geometry: dict) -> List[Coordinate]:

    if not isinstance(geometry, dict):
        raise InvalidRouteError("Invalid geometry format")

    if geometry.get("type") != "LineString":
        raise InvalidRouteError("Expected LineString geometry")

    coordinates = geometry.get("coordinates", [])

    if not isinstance(coordinates, list):
        raise InvalidRouteError("Invalid coordinate collection")

    points = []

    for point in coordinates:

        if not isinstance(point, (list, tuple)):
            raise InvalidRouteError("Invalid geometry point")

        if len(point) < 2:
            raise InvalidRouteError("Invalid geometry coordinate")

        try:
            points.append(
                Coordinate(
                    latitude=float(point[1]),
                    longitude=float(point[0]),
                )
            )

        except (TypeError, ValueError) as exc:
            raise InvalidRouteError(
                "Invalid geometry coordinate"
            ) from exc

    if len(set(points)) < 2:
        raise InvalidRouteError(
            "Route geometry requires at least two points"
        )

    return points
from math import cos, radians, hypot
from typing import List

from .models import Coordinate


EARTH_RADIUS_METERS = 6371000.0


def project_coordinate(
    point: Coordinate,
    reference: Coordinate,
):

    latitude = radians(reference.latitude)

    longitude_delta = (
        point.longitude
        - reference.longitude
        + 180
    ) % 360 - 180

    x = (
        radians(longitude_delta)
        * cos(latitude)
        * EARTH_RADIUS_METERS
    )

    y = (
        radians(
            point.latitude - reference.latitude
        )
        * EARTH_RADIUS_METERS
    )

    return x, y


def distance_to_segment(
    point: Coordinate,
    start: Coordinate,
    end: Coordinate,
) -> float:

    ax, ay = project_coordinate(start, point)
    bx, by = project_coordinate(end, point)

    dx = bx - ax
    dy = by - ay

    length_squared = dx * dx + dy * dy

    if length_squared == 0:
        return hypot(ax, ay)

    projection = (
        -ax * dx - ay * dy
    ) / length_squared

    projection = max(
        0.0,
        min(1.0, projection),
    )

    nearest_x = ax + projection * dx
    nearest_y = ay + projection * dy

    return hypot(nearest_x, nearest_y)


def distance_to_route(
    point: Coordinate,
    geometry: List[Coordinate],
) -> float:

    if len(geometry) < 2:
        raise ValueError(
            "Route geometry requires at least two points"
        )

    return min(
        distance_to_segment(
            point,
            geometry[index],
            geometry[index + 1],
        )
        for index in range(len(geometry) - 1)
    )
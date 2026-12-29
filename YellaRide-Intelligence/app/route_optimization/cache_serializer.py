from typing import List

from .models import Coordinate, RouteCandidate


def serialize_routes(
    routes: List[RouteCandidate],
) -> list:

    return [
        {
            "route_id": route.route_id,
            "distance_meters": route.distance_meters,
            "duration_seconds": route.duration_seconds,
            "provider": route.provider,
            "traffic_aware": route.traffic_aware,
            "provider_counts": route.provider_counts,
            "provider_status": route.provider_status,
            "geometry": [
                {
                    "latitude": point.latitude,
                    "longitude": point.longitude,
                }
                for point in route.geometry
            ],
        }
        for route in routes
    ]


def deserialize_routes(
    data: list,
) -> List[RouteCandidate]:

    if not isinstance(data, list):
        raise ValueError("Invalid cached route data")

    routes = []

    for item in data:

        route = RouteCandidate(
            route_id=item["route_id"],
            distance_meters=float(
                item["distance_meters"]
            ),
            duration_seconds=float(
                item["duration_seconds"]
            ),
            provider=item["provider"],
            traffic_aware=item.get("traffic_aware", False),
            provider_counts=item.get("provider_counts", {}),
            provider_status=item.get("provider_status", {}),
            geometry=[
                Coordinate(
                    latitude=float(point["latitude"]),
                    longitude=float(point["longitude"]),
                )
                for point in item["geometry"]
            ],
        )

        if (
            route.distance_meters <= 0
            or route.duration_seconds <= 0
        ):
            raise ValueError("Invalid cached route")

        routes.append(route)

    return routes
from typing import Any, Dict

from .models import (
    RouteCandidate,
    RouteOptimizationResponse,
)


def route_to_geojson(
    route: RouteCandidate,
    selected: bool = False,
) -> Dict[str, Any]:

    if len(route.geometry) < 2:
        raise ValueError(
            "Route geometry requires at least two points"
        )

    return {
        "type": "Feature",
        "geometry": {
            "type": "LineString",
            "coordinates": [
                [
                    point.longitude,
                    point.latitude,
                ]
                for point in route.geometry
            ],
        },
        "properties": {
            "route_id": route.route_id,
            "provider": route.provider,
            "selected": selected,
            "distance_meters": route.distance_meters,
            "distance_km": route.distance_km,
            "duration_seconds": route.duration_seconds,
            "eta_seconds": route.eta_seconds,
            "effective_duration_seconds": (
                route.effective_duration
            ),
            "score": route.score,
        },
    }


def optimization_to_geojson(
    result: RouteOptimizationResponse,
) -> Dict[str, Any]:

    features = [
        route_to_geojson(
            result.selected_route,
            selected=True,
        )
    ]

    features.extend(
        route_to_geojson(route)
        for route in result.alternative_routes
    )

    return {
        "type": "FeatureCollection",
        "features": features,
        "metadata": {
            **result.metadata,
            "preference": result.preference.value,
            "total_routes": result.total_routes,
            "processing_time_ms": (
                result.processing_time_ms
            ),
        },
    }
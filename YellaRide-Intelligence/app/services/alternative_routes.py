import hashlib

from app.schemas.route_request import (
    RouteRequest,
    RoutePreference
)

from app.schemas.route_response import (
    Route,
    RouteResponse,
    RouteMetadata
)

from app.utils.route_geometry import (
    geometry_to_coordinates,
    encode_polyline
)


DEFAULT_DURATION_WEIGHT = 0.6
DEFAULT_DISTANCE_WEIGHT = 0.4

MAX_ALTERNATIVES = 3


def generate_route_fingerprint(
    route: Route
) -> str:

    coordinates = geometry_to_coordinates(
        route.geometry
    )

    normalized_geometry = encode_polyline(
        coordinates,
        precision=5
    )

    return hashlib.sha256(
        normalized_geometry.encode("utf-8")
    ).hexdigest()


def remove_duplicate_routes(
    routes: list[Route]
) -> list[Route]:

    unique_routes = {}

    for route in routes:

        fingerprint = generate_route_fingerprint(
            route
        )

        existing_route = unique_routes.get(
            fingerprint
        )

        if existing_route is None:

            unique_routes[fingerprint] = route

            continue

        current_key = (
            route.summary.duration_seconds,
            route.summary.distance_meters
        )

        existing_key = (
            existing_route.summary.duration_seconds,
            existing_route.summary.distance_meters
        )

        if current_key < existing_key:

            unique_routes[fingerprint] = route

    return list(unique_routes.values())


def normalize_value(
    value: float,
    minimum: float,
    maximum: float
) -> float:

    if maximum == minimum:
        return 0.0

    return (
        (value - minimum)
        / (maximum - minimum)
    )


def validate_weights(
    duration_weight: float,
    distance_weight: float
) -> None:

    if not 0 <= duration_weight <= 1:

        raise ValueError(
            "Duration weight must be between 0 and 1"
        )

    if not 0 <= distance_weight <= 1:

        raise ValueError(
            "Distance weight must be between 0 and 1"
        )

    total = duration_weight + distance_weight

    if abs(total - 1.0) > 1e-9:

        raise ValueError(
            "Route ranking weights must sum to 1"
        )


def calculate_balanced_scores(
    routes: list[Route],
    duration_weight: float = DEFAULT_DURATION_WEIGHT,
    distance_weight: float = DEFAULT_DISTANCE_WEIGHT
) -> list[tuple[Route, float]]:

    validate_weights(
        duration_weight,
        distance_weight
    )

    if not routes:
        return []

    durations = [
        route.summary.duration_seconds
        for route in routes
    ]

    distances = [
        route.summary.distance_meters
        for route in routes
    ]

    min_duration = min(durations)
    max_duration = max(durations)

    min_distance = min(distances)
    max_distance = max(distances)

    scored_routes = []

    for route in routes:

        normalized_duration = normalize_value(
            route.summary.duration_seconds,
            min_duration,
            max_duration
        )

        normalized_distance = normalize_value(
            route.summary.distance_meters,
            min_distance,
            max_distance
        )

        score = (
            duration_weight * normalized_duration
            + distance_weight * normalized_distance
        )

        scored_routes.append(
            (route, score)
        )

    return scored_routes


def rank_routes(
    routes: list[Route],
    preference: RoutePreference = RoutePreference.FASTEST,
    duration_weight: float = DEFAULT_DURATION_WEIGHT,
    distance_weight: float = DEFAULT_DISTANCE_WEIGHT
) -> list[Route]:

    preference = RoutePreference(preference)

    if not routes:
        return []

    if preference == RoutePreference.FASTEST:

        return sorted(
            routes,
            key=lambda route: (
                route.summary.duration_seconds,
                route.summary.distance_meters,
                str(route.route_id)
            )
        )

    if preference == RoutePreference.SHORTEST:

        return sorted(
            routes,
            key=lambda route: (
                route.summary.distance_meters,
                route.summary.duration_seconds,
                str(route.route_id)
            )
        )

    scored_routes = calculate_balanced_scores(
        routes,
        duration_weight,
        distance_weight
    )

    ranked = sorted(
        scored_routes,
        key=lambda item: (
            item[1],
            item[0].summary.duration_seconds,
            item[0].summary.distance_meters,
            str(item[0].route_id)
        )
    )

    return [
        route
        for route, score in ranked
    ]


def select_primary_route(
    routes: list[Route],
    preference: RoutePreference = RoutePreference.FASTEST
) -> Route:

    if not routes:

        raise ValueError(
            "No routes available for selection"
        )

    unique_routes = remove_duplicate_routes(
        routes
    )

    ranked_routes = rank_routes(
        unique_routes,
        preference
    )

    return ranked_routes[0]


def compare_routes(
    primary_route: Route,
    alternative_route: Route
) -> dict:

    primary_distance = (
        primary_route.summary.distance_meters
    )

    primary_duration = (
        primary_route.summary.duration_seconds
    )

    distance_difference = (
        alternative_route.summary.distance_meters
        - primary_distance
    )

    duration_difference = (
        alternative_route.summary.duration_seconds
        - primary_duration
    )

    distance_percentage = (
        distance_difference / primary_distance * 100
        if primary_distance > 0
        else None
    )

    duration_percentage = (
        duration_difference / primary_duration * 100
        if primary_duration > 0
        else None
    )

    return {
        "route_id": str(alternative_route.route_id),

        "distance_difference_meters": round(
            distance_difference, 2
        ),

        "duration_difference_seconds": round(
            duration_difference, 2
        ),

        "distance_difference_percentage": (
            round(distance_percentage, 2)
            if distance_percentage is not None
            else None
        ),

        "duration_difference_percentage": (
            round(duration_percentage, 2)
            if duration_percentage is not None
            else None
        )
    }


def build_route_response(
    request: RouteRequest,
    routes: list[Route],
    metadata: RouteMetadata
) -> RouteResponse:

    if not routes:

        raise ValueError(
            "No valid routes were returned"
        )

    if metadata.profile != request.profile:

        raise ValueError(
            "Response profile does not match request"
        )

    unique_routes = remove_duplicate_routes(
        routes
    )

    ranked_routes = rank_routes(
        unique_routes,
        request.preference
    )

    primary_route = ranked_routes[0]

    alternatives = []

    if request.alternatives:

        limit = min(
            request.max_alternatives,
            MAX_ALTERNATIVES
        )

        alternatives = ranked_routes[
            1:limit + 1
        ]

    return RouteResponse(
        route=primary_route,
        alternatives=alternatives,
        metadata=metadata
    )   

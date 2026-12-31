from app.schemas.route_request import (
    RouteRequest,
    RoutePreference
)

from app.schemas.route_response import (
    Route,
    RouteMetadata
)

from app.services.alternative_routes import (
    rank_routes,
    compare_routes,
    build_route_response,
    remove_duplicate_routes
)


ORIGIN = {
    "latitude": 17.6868,
    "longitude": 83.2185
}

DESTINATION = {
    "latitude": 17.7215,
    "longitude": 83.3123
}


def create_route(
    distance: float,
    duration: float,
    middle_point: list[float]
) -> Route:

    return Route(
        summary={
            "distance_meters": distance,
            "duration_seconds": duration
        },
        geometry={
            "format": "geojson",
            "data": {
                "type": "LineString",
                "coordinates": [
                    [83.2185, 17.6868],
                    middle_point,
                    [83.3123, 17.7215]
                ]
            }
        },
        legs=[
            {
                "leg_index": 0,
                "origin": ORIGIN,
                "destination": DESTINATION,
                "distance_meters": distance,
                "duration_seconds": duration
            }
        ]
    )


routes = [
    create_route(
        12500,
        1080,
        [83.2500, 17.7000]
    ),

    create_route(
        10200,
        1260,
        [83.2600, 17.7100]
    ),

    create_route(
        14800,
        1440,
        [83.2800, 17.6900]
    ),

    create_route(
        12500,
        1140,
        [83.2500, 17.7000]
    )
]


def main():

    print("=" * 60)
    print("YellaRide Alternative Route Engine")
    print("=" * 60)

    unique_routes = remove_duplicate_routes(
        routes
    )

    print("\nInput routes:", len(routes))

    print(
        "Unique routes:",
        len(unique_routes)
    )

    print(
        "Duplicates removed:",
        len(routes) - len(unique_routes)
    )

    for preference in RoutePreference:

        ranked = rank_routes(
            unique_routes,
            preference
        )

        print(
            "\nRanking strategy:",
            preference.value.upper()
        )

        for index, route in enumerate(
            ranked,
            start=1
        ):

            print(
                f"{index}. "
                f"{route.summary.distance_km} km | "
                f"{route.summary.duration_minutes} min"
            )

    request = RouteRequest(
        origin=ORIGIN,
        destination=DESTINATION,
        alternatives=True,
        preference="fastest",
        max_alternatives=2
    )

    metadata = RouteMetadata(
        provider="synthetic",
        profile="driving",
        processing_time_ms=0
    )

    response = build_route_response(
        request,
        routes,
        metadata
    )

    print("\nPrimary route:")

    print(
        response.route.summary.distance_km,
        "km"
    )

    print(
        response.route.summary.duration_minutes,
        "minutes"
    )

    print(
        "\nAlternative routes:",
        len(response.alternatives)
    )

    for route in response.alternatives:

        print(
            compare_routes(
                response.route,
                route
            )
        )

    print("\nFinal standardized response:")

    print(
        response.model_dump_json(indent=2)
    )

    print("\nAlternative route processing successful")


if __name__ == "__main__":
    main()

from app.schemas.route_request import (
    Coordinate,
    RouteRequest
)

from app.schemas.route_response import Route

from app.services.waypoint_manager import (
    build_waypoint_plan,
    insert_waypoint,
    remove_waypoint,
    reorder_waypoints,
    format_osrm_coordinates,
    format_ors_coordinates,
    validate_route_legs,
    calculate_journey_metrics
)


def main():

    request = RouteRequest(
        origin={
            "latitude": 17.6868,
            "longitude": 83.2185
        },
        destination={
            "latitude": 17.7215,
            "longitude": 83.3123
        },
        waypoints=[
            {
                "latitude": 17.7000,
                "longitude": 83.2500
            },
            {
                "latitude": 17.7100,
                "longitude": 83.2800
            }
        ]
    )

    print("=" * 60)
    print("YellaRide Waypoint Management")
    print("=" * 60)

    plan = build_waypoint_plan(request)

    print("\nOriginal journey:")

    for point in plan.points:

        print(
            point.sequence,
            point.point_type.value,
            point.coordinate.model_dump()
        )

    print(
        "\nWaypoints:",
        plan.waypoint_count
    )

    print(
        "Route legs:",
        len(plan.legs)
    )

    print(
        "Straight-line journey distance:",
        round(
            plan.total_straight_line_distance_meters
            / 1000,
            3
        ),
        "km"
    )

    print("\nPlanned legs:")

    for leg in plan.legs:

        print(
            f"Leg {leg.leg_index}: "
            f"{leg.straight_line_distance_meters:.2f} m"
        )

    new_waypoint = Coordinate(
        latitude=17.7050,
        longitude=83.2650
    )

    updated_request = insert_waypoint(
        request,
        new_waypoint,
        position=1
    )

    print(
        "\nAfter insertion:",
        len(updated_request.waypoints)
    )

    reordered_request = reorder_waypoints(
        updated_request,
        [2, 0, 1]
    )

    print("\nAfter reordering:")

    for waypoint in reordered_request.waypoints:

        print(waypoint.model_dump())

    removed_request = remove_waypoint(
        reordered_request,
        position=1
    )

    print(
        "\nAfter removal:",
        len(removed_request.waypoints)
    )

    print("\nOSRM coordinates:")

    print(
        format_osrm_coordinates(request)
    )

    print("\nOpenRouteService coordinates:")

    print(
        format_ors_coordinates(request)
    )

    print(
        "\nOriginal request unchanged:",
        len(request.waypoints) == 2
    )

    # Synthetic provider response for testing.

    distances = [3200, 4500, 5800]

    durations = [480, 720, 900]

    route = Route(
        summary={
            "distance_meters": sum(distances),
            "duration_seconds": sum(durations)
        },
        geometry={
            "format": "geojson",
            "data": {
                "type": "LineString",
                "coordinates": (
                    format_ors_coordinates(request)
                )
            }
        },
        legs=[
            {
                "leg_index": leg.leg_index,
                "origin": leg.origin,
                "destination": leg.destination,
                "distance_meters": distances[index],
                "duration_seconds": durations[index]
            }
            for index, leg in enumerate(plan.legs)
        ]
    )

    validate_route_legs(
        request,
        route
    )

    metrics = calculate_journey_metrics(
        route
    )

    print("\nSynthetic routed journey metrics:")

    print(
        "Total distance:",
        metrics.total_distance_km,
        "km"
    )

    print(
        "Total duration:",
        metrics.total_duration_minutes,
        "minutes"
    )

    print(
        "Cumulative distances:",
        metrics.cumulative_distances_meters
    )

    print(
        "Cumulative durations:",
        metrics.cumulative_durations_seconds
    )

    print("\nRoute leg validation successful")

    print("Waypoint management completed successfully")


if __name__ == "__main__":

    main()

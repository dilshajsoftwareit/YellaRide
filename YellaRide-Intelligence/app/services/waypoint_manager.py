import math

from app.schemas.route_request import (
    Coordinate,
    RouteRequest
)

from app.schemas.route_response import Route

from app.schemas.waypoint import (
    WaypointType,
    JourneyPoint,
    PlannedLeg,
    WaypointPlan,
    JourneyMetrics
)


EARTH_RADIUS_METERS = 6_371_008.8

DEFAULT_SNAP_TOLERANCE_METERS = 100.0


def haversine_distance(
    origin: Coordinate,
    destination: Coordinate
) -> float:

    lat1 = math.radians(origin.latitude)
    lat2 = math.radians(destination.latitude)

    delta_latitude = lat2 - lat1

    delta_longitude = math.radians(
        destination.longitude - origin.longitude
    )

    a = (
        math.sin(delta_latitude / 2) ** 2
        + math.cos(lat1)
        * math.cos(lat2)
        * math.sin(delta_longitude / 2) ** 2
    )

    a = max(0.0, min(1.0, a))

    distance = (
        2
        * EARTH_RADIUS_METERS
        * math.asin(math.sqrt(a))
    )

    return distance


def get_ordered_coordinates(
    request: RouteRequest
) -> list[Coordinate]:

    return [
        request.origin,
        *request.waypoints,
        request.destination
    ]


def get_journey_points(
    request: RouteRequest
) -> list[JourneyPoint]:

    coordinates = get_ordered_coordinates(
        request
    )

    journey_points = []

    for index, coordinate in enumerate(
        coordinates
    ):

        if index == 0:

            point_type = WaypointType.ORIGIN

        elif index == len(coordinates) - 1:

            point_type = WaypointType.DESTINATION

        else:

            point_type = WaypointType.INTERMEDIATE

        journey_points.append(
            JourneyPoint(
                sequence=index,
                point_type=point_type,
                coordinate=coordinate
            )
        )

    return journey_points


def build_route_legs(
    request: RouteRequest
) -> list[PlannedLeg]:

    coordinates = get_ordered_coordinates(
        request
    )

    legs = []

    for index in range(
        len(coordinates) - 1
    ):

        origin = coordinates[index]

        destination = coordinates[index + 1]

        distance = haversine_distance(
            origin,
            destination
        )

        legs.append(
            PlannedLeg(
                leg_index=index,
                origin=origin,
                destination=destination,
                straight_line_distance_meters=distance
            )
        )

    return legs


def build_waypoint_plan(
    request: RouteRequest
) -> WaypointPlan:

    points = get_journey_points(
        request
    )

    legs = build_route_legs(
        request
    )

    total_distance = math.fsum(
        leg.straight_line_distance_meters
        for leg in legs
    )

    return WaypointPlan(
        points=points,
        legs=legs,
        waypoint_count=len(request.waypoints),
        total_straight_line_distance_meters=(
            total_distance
        ),
        is_round_trip=(
            request.origin == request.destination
        )
    )


def _replace_waypoints(
    request: RouteRequest,
    waypoints: list[Coordinate]
) -> RouteRequest:

    payload = request.model_dump()

    payload["waypoints"] = [
        waypoint.model_dump()
        for waypoint in waypoints
    ]

    return RouteRequest.model_validate(
        payload
    )


def insert_waypoint(
    request: RouteRequest,
    waypoint: Coordinate,
    position: int
) -> RouteRequest:

    if not 0 <= position <= len(
        request.waypoints
    ):

        raise ValueError(
            "Invalid waypoint insertion position"
        )

    waypoints = request.waypoints.copy()

    waypoints.insert(
        position,
        waypoint
    )

    return _replace_waypoints(
        request,
        waypoints
    )


def remove_waypoint(
    request: RouteRequest,
    position: int
) -> RouteRequest:

    if not 0 <= position < len(
        request.waypoints
    ):

        raise ValueError(
            "Invalid waypoint removal position"
        )

    waypoints = request.waypoints.copy()

    waypoints.pop(position)

    return _replace_waypoints(
        request,
        waypoints
    )


def reorder_waypoints(
    request: RouteRequest,
    order: list[int]
) -> RouteRequest:

    expected_indexes = list(
        range(len(request.waypoints))
    )

    if any(
        type(index) is not int
        for index in order
    ):

        raise ValueError(
            "Waypoint indexes must be integers"
        )

    if sorted(order) != expected_indexes:

        raise ValueError(
            "Order must contain every waypoint "
            "index exactly once"
        )

    waypoints = [
        request.waypoints[index]
        for index in order
    ]

    return _replace_waypoints(
        request,
        waypoints
    )


def format_osrm_coordinates(
    request: RouteRequest
) -> str:

    coordinates = get_ordered_coordinates(
        request
    )

    return ";".join(
        f"{point.longitude:.7f},"
        f"{point.latitude:.7f}"
        for point in coordinates
    )


def format_ors_coordinates(
    request: RouteRequest
) -> list[list[float]]:

    coordinates = get_ordered_coordinates(
        request
    )

    return [
        [
            point.longitude,
            point.latitude
        ]
        for point in coordinates
    ]


def validate_route_legs(
    request: RouteRequest,
    route: Route,
    snap_tolerance_meters: float = (
        DEFAULT_SNAP_TOLERANCE_METERS
    )
) -> None:

    if (
        not math.isfinite(snap_tolerance_meters)
        or snap_tolerance_meters < 0
    ):

        raise ValueError(
            "Invalid snapping tolerance"
        )

    coordinates = get_ordered_coordinates(
        request
    )

    expected_leg_count = len(
        coordinates
    ) - 1

    if len(route.legs) != expected_leg_count:

        raise ValueError(
            f"Expected {expected_leg_count} route legs, "
            f"received {len(route.legs)}"
        )

    for index, leg in enumerate(route.legs):

        if leg.leg_index != index:

            raise ValueError(
                f"Invalid route leg index: {index}"
            )

        origin_difference = haversine_distance(
            coordinates[index],
            leg.origin
        )

        destination_difference = haversine_distance(
            coordinates[index + 1],
            leg.destination
        )

        if origin_difference > snap_tolerance_meters:

            raise ValueError(
                f"Route leg {index} origin mismatch"
            )

        if destination_difference > snap_tolerance_meters:

            raise ValueError(
                f"Route leg {index} destination mismatch"
            )

        if index > 0:

            previous_leg = route.legs[index - 1]

            connection_difference = haversine_distance(
                previous_leg.destination,
                leg.origin
            )

            if connection_difference > snap_tolerance_meters:

                raise ValueError(
                    f"Route leg {index} is disconnected"
                )


def calculate_journey_metrics(
    route: Route
) -> JourneyMetrics:

    total_distance = 0.0

    total_duration = 0.0

    cumulative_distances = []

    cumulative_durations = []

    for leg in route.legs:

        total_distance += leg.distance_meters

        total_duration += leg.duration_seconds

        cumulative_distances.append(
            total_distance
        )

        cumulative_durations.append(
            total_duration
        )

    return JourneyMetrics(
        total_distance_meters=total_distance,
        total_duration_seconds=total_duration,
        leg_count=len(route.legs),
        cumulative_distances_meters=(
            cumulative_distances
        ),
        cumulative_durations_seconds=(
            cumulative_durations
        )
    )

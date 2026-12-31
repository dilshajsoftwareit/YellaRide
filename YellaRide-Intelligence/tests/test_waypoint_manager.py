import pytest

from pydantic import ValidationError

from app.schemas.route_request import (
    Coordinate,
    RouteRequest
)

from app.schemas.route_response import Route

from app.schemas.waypoint import WaypointType

from app.services.waypoint_manager import (
    haversine_distance,
    get_ordered_coordinates,
    get_journey_points,
    build_route_legs,
    build_waypoint_plan,
    insert_waypoint,
    remove_waypoint,
    reorder_waypoints,
    format_osrm_coordinates,
    format_ors_coordinates,
    validate_route_legs,
    calculate_journey_metrics
)


ORIGIN = {
    "latitude": 17.6868,
    "longitude": 83.2185
}

DESTINATION = {
    "latitude": 17.7215,
    "longitude": 83.3123
}

WAYPOINTS = [
    {
        "latitude": 17.7000,
        "longitude": 83.2500
    },
    {
        "latitude": 17.7100,
        "longitude": 83.2800
    }
]


@pytest.fixture
def request_data():

    return RouteRequest(
        origin=ORIGIN,
        destination=DESTINATION,
        waypoints=WAYPOINTS
    )


@pytest.fixture
def route_data(request_data):

    plan = build_waypoint_plan(
        request_data
    )

    distances = [3200, 4500, 5800]

    durations = [480, 720, 900]

    return Route(
        summary={
            "distance_meters": 13500,
            "duration_seconds": 2100
        },
        geometry={
            "format": "geojson",
            "data": {
                "type": "LineString",
                "coordinates": (
                    format_ors_coordinates(
                        request_data
                    )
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


def test_same_location_distance():

    point = Coordinate(**ORIGIN)

    assert haversine_distance(
        point,
        point
    ) == 0


def test_known_haversine_distance():

    origin = Coordinate(
        latitude=0,
        longitude=0
    )

    destination = Coordinate(
        latitude=0,
        longitude=1
    )

    distance = haversine_distance(
        origin,
        destination
    )

    assert distance == pytest.approx(
        111195,
        abs=2
    )


def test_distance_symmetry():

    origin = Coordinate(**ORIGIN)

    destination = Coordinate(**DESTINATION)

    assert haversine_distance(
        origin,
        destination
    ) == pytest.approx(
        haversine_distance(
            destination,
            origin
        )
    )


def test_ordered_coordinates(request_data):

    points = get_ordered_coordinates(
        request_data
    )

    assert len(points) == 4

    assert points[0] == request_data.origin

    assert points[-1] == request_data.destination


def test_journey_point_types(request_data):

    points = get_journey_points(
        request_data
    )

    assert points[0].point_type == (
        WaypointType.ORIGIN
    )

    assert points[1].point_type == (
        WaypointType.INTERMEDIATE
    )

    assert points[-1].point_type == (
        WaypointType.DESTINATION
    )


def test_journey_sequence(request_data):

    points = get_journey_points(
        request_data
    )

    assert [
        point.sequence
        for point in points
    ] == [0, 1, 2, 3]


def test_route_leg_count(request_data):

    legs = build_route_legs(
        request_data
    )

    assert len(legs) == 3


def test_direct_route_leg():

    request = RouteRequest(
        origin=ORIGIN,
        destination=DESTINATION
    )

    legs = build_route_legs(request)

    assert len(legs) == 1


def test_leg_connectivity(request_data):

    legs = build_route_legs(
        request_data
    )

    assert legs[0].destination == (
        legs[1].origin
    )

    assert legs[1].destination == (
        legs[2].origin
    )


def test_waypoint_plan(request_data):

    plan = build_waypoint_plan(
        request_data
    )

    assert plan.waypoint_count == 2

    assert len(plan.points) == 4

    assert len(plan.legs) == 3

    assert plan.is_round_trip is False


def test_total_straight_line_distance(
    request_data
):

    plan = build_waypoint_plan(
        request_data
    )

    expected = sum(
        leg.straight_line_distance_meters
        for leg in plan.legs
    )

    assert (
        plan.total_straight_line_distance_meters
        == pytest.approx(expected)
    )


def test_round_trip():

    request = RouteRequest(
        origin=ORIGIN,
        destination=ORIGIN,
        waypoints=WAYPOINTS
    )

    plan = build_waypoint_plan(request)

    assert plan.is_round_trip is True

    assert len(plan.legs) == 3


def test_insert_waypoint(request_data):

    waypoint = Coordinate(
        latitude=17.7050,
        longitude=83.2650
    )

    updated = insert_waypoint(
        request_data,
        waypoint,
        1
    )

    assert len(updated.waypoints) == 3

    assert updated.waypoints[1] == waypoint


def test_insert_preserves_original(request_data):

    waypoint = Coordinate(
        latitude=17.7050,
        longitude=83.2650
    )

    insert_waypoint(
        request_data,
        waypoint,
        1
    )

    assert len(request_data.waypoints) == 2


@pytest.mark.parametrize(
    "position",
    [-1, 3]
)
def test_invalid_insert_position(
    request_data,
    position
):

    waypoint = Coordinate(
        latitude=17.7050,
        longitude=83.2650
    )

    with pytest.raises(ValueError):

        insert_waypoint(
            request_data,
            waypoint,
            position
        )


def test_duplicate_waypoint_insertion(
    request_data
):

    with pytest.raises(ValidationError):

        insert_waypoint(
            request_data,
            request_data.origin,
            0
        )


def test_maximum_waypoint_limit():

    request = RouteRequest(
        origin=ORIGIN,
        destination=DESTINATION,
        waypoints=[
            {
                "latitude": 17.6900 + i * 0.001,
                "longitude": 83.2500
            }
            for i in range(10)
        ]
    )

    waypoint = Coordinate(
        latitude=17.7150,
        longitude=83.2900
    )

    with pytest.raises(ValidationError):

        insert_waypoint(
            request,
            waypoint,
            10
        )


def test_remove_waypoint(request_data):

    updated = remove_waypoint(
        request_data,
        0
    )

    assert len(updated.waypoints) == 1

    assert updated.waypoints[0] == (
        request_data.waypoints[1]
    )


@pytest.mark.parametrize(
    "position",
    [-1, 2]
)
def test_invalid_remove_position(
    request_data,
    position
):

    with pytest.raises(ValueError):

        remove_waypoint(
            request_data,
            position
        )


def test_reorder_waypoints(request_data):

    updated = reorder_waypoints(
        request_data,
        [1, 0]
    )

    assert updated.waypoints == [
        request_data.waypoints[1],
        request_data.waypoints[0]
    ]


def test_reorder_preserves_endpoints(
    request_data
):

    updated = reorder_waypoints(
        request_data,
        [1, 0]
    )

    assert updated.origin == request_data.origin

    assert (
        updated.destination
        == request_data.destination
    )


@pytest.mark.parametrize(
    "order",
    [
        [0, 0],
        [0],
        [0, 2],
        [0, 1, 2],
        [False, True]
    ]
)
def test_invalid_waypoint_order(
    request_data,
    order
):

    with pytest.raises(ValueError):

        reorder_waypoints(
            request_data,
            order
        )


def test_osrm_coordinate_format(
    request_data
):

    coordinates = format_osrm_coordinates(
        request_data
    )

    assert coordinates.startswith(
        "83.2185000,17.6868000"
    )

    assert len(
        coordinates.split(";")
    ) == 4


def test_ors_coordinate_format(
    request_data
):

    coordinates = format_ors_coordinates(
        request_data
    )

    assert coordinates[0] == [
        83.2185,
        17.6868
    ]

    assert len(coordinates) == 4


def test_valid_route_legs(
    request_data,
    route_data
):

    validate_route_legs(
        request_data,
        route_data
    )


def test_invalid_route_leg_count(
    request_data,
    route_data
):

    route_data.legs.pop()

    with pytest.raises(ValueError):

        validate_route_legs(
            request_data,
            route_data
        )


def test_invalid_leg_origin(
    request_data,
    route_data
):

    route_data.legs[0].origin = Coordinate(
        latitude=18,
        longitude=84
    )

    with pytest.raises(ValueError):

        validate_route_legs(
            request_data,
            route_data
        )


def test_invalid_leg_destination(
    request_data,
    route_data
):

    route_data.legs[0].destination = Coordinate(
        latitude=18,
        longitude=84
    )

    with pytest.raises(ValueError):

        validate_route_legs(
            request_data,
            route_data
        )


def test_small_snapping_difference(
    request_data,
    route_data
):

    route_data.legs[0].origin = Coordinate(
        latitude=17.6869,
        longitude=83.2185
    )

    validate_route_legs(
        request_data,
        route_data
    )


@pytest.mark.parametrize(
    "tolerance",
    [-1, float("nan"), float("inf")]
)
def test_invalid_snapping_tolerance(
    request_data,
    route_data,
    tolerance
):

    with pytest.raises(ValueError):

        validate_route_legs(
            request_data,
            route_data,
            tolerance
        )


def test_journey_metrics(route_data):

    metrics = calculate_journey_metrics(
        route_data
    )

    assert metrics.total_distance_meters == 13500

    assert metrics.total_duration_seconds == 2100

    assert metrics.leg_count == 3


def test_cumulative_distances(route_data):

    metrics = calculate_journey_metrics(
        route_data
    )

    assert metrics.cumulative_distances_meters == [
        3200,
        7700,
        13500
    ]


def test_cumulative_durations(route_data):

    metrics = calculate_journey_metrics(
        route_data
    )

    assert metrics.cumulative_durations_seconds == [
        480,
        1200,
        2100
    ]


def test_journey_unit_conversion(route_data):

    metrics = calculate_journey_metrics(
        route_data
    )

    assert metrics.total_distance_km == 13.5

    assert metrics.total_duration_minutes == 35.0


def test_request_options_preserved(request_data):

    payload = request_data.model_dump()

    payload["alternatives"] = True

    payload["preference"] = "shortest"

    request = RouteRequest.model_validate(
        payload
    )

    updated = reorder_waypoints(
        request,
        [1, 0]
    )

    assert updated.alternatives is True

    assert updated.preference == request.preference

    assert updated.profile == request.profile
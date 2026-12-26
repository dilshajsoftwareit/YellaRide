import pytest

from pydantic import ValidationError

from app.schemas.route_request import (
    RouteRequest,
    RoutePreference,
    GeometryFormat
)

from app.schemas.route_response import (
    Route,
    RouteMetadata
)

from app.utils.route_geometry import (
    convert_geometry
)

from app.services.alternative_routes import (
    generate_route_fingerprint,
    remove_duplicate_routes,
    normalize_value,
    validate_weights,
    calculate_balanced_scores,
    rank_routes,
    select_primary_route,
    compare_routes,
    build_route_response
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
    distance,
    duration,
    middle_point
):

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


@pytest.fixture
def routes():

    return [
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
        )
    ]


@pytest.fixture
def metadata():

    return RouteMetadata(
        provider="synthetic",
        profile="driving",
        processing_time_ms=10
    )


def make_request(**options):

    return RouteRequest(
        origin=ORIGIN,
        destination=DESTINATION,
        **options
    )


def test_default_preference():

    request = make_request()

    assert request.preference == (
        RoutePreference.FASTEST
    )

    assert request.max_alternatives == 2


def test_invalid_preference():

    with pytest.raises(ValidationError):

        make_request(
            preference="unknown"
        )


@pytest.mark.parametrize(
    "limit",
    [-1, 4]
)
def test_invalid_alternative_limit(limit):

    with pytest.raises(ValidationError):

        make_request(
            max_alternatives=limit
        )


def test_fastest_route_ranking(routes):

    ranked = rank_routes(
        routes,
        RoutePreference.FASTEST
    )

    assert ranked[0] == routes[0]


def test_shortest_route_ranking(routes):

    ranked = rank_routes(
        routes,
        RoutePreference.SHORTEST
    )

    assert ranked[0] == routes[1]


def test_balanced_route_ranking(routes):

    ranked = rank_routes(
        routes,
        RoutePreference.BALANCED
    )

    assert ranked[0] == routes[0]


def test_single_route_ranking(routes):

    ranked = rank_routes(
        [routes[0]],
        RoutePreference.BALANCED
    )

    assert ranked == [routes[0]]


def test_empty_route_ranking():

    assert rank_routes([]) == []


def test_equal_value_normalization():

    assert normalize_value(
        100,
        100,
        100
    ) == 0.0


def test_min_max_normalization():

    assert normalize_value(
        50,
        0,
        100
    ) == 0.5


@pytest.mark.parametrize(
    "duration_weight,distance_weight",
    [
        (0.8, 0.8),
        (-0.2, 1.2),
        (1.5, -0.5),
        (float("nan"), 0.4)
    ]
)
def test_invalid_weights(
    duration_weight,
    distance_weight
):

    with pytest.raises(ValueError):

        validate_weights(
            duration_weight,
            distance_weight
        )


def test_balanced_scores(routes):

    scored = calculate_balanced_scores(
        routes
    )

    assert len(scored) == 3

    assert all(
        0 <= score <= 1
        for route, score in scored
    )


def test_custom_balanced_weights(routes):

    ranked = rank_routes(
        routes,
        RoutePreference.BALANCED,
        duration_weight=0,
        distance_weight=1
    )

    assert ranked[0] == routes[1]


def test_route_fingerprint(routes):

    fingerprint = generate_route_fingerprint(
        routes[0]
    )

    assert len(fingerprint) == 64


def test_distinct_route_fingerprints(routes):

    fingerprints = {
        generate_route_fingerprint(route)
        for route in routes
    }

    assert len(fingerprints) == 3


def test_duplicate_route_filtering(routes):

    duplicate = create_route(
        12500,
        1140,
        [83.2500, 17.7000]
    )

    unique = remove_duplicate_routes(
        routes + [duplicate]
    )

    assert len(unique) == 3

    assert routes[0] in unique
    assert duplicate not in unique


def test_duplicate_geometry_formats(routes):

    converted = routes[0].model_copy(
        update={
            "geometry": convert_geometry(
                routes[0].geometry,
                GeometryFormat.POLYLINE
            )
        }
    )

    unique = remove_duplicate_routes(
        [routes[0], converted]
    )

    assert len(unique) == 1


def test_primary_route_selection(routes):

    selected = select_primary_route(
        routes,
        RoutePreference.FASTEST
    )

    assert selected == routes[0]


def test_no_primary_route():

    with pytest.raises(ValueError):

        select_primary_route([])


def test_route_comparison(routes):

    comparison = compare_routes(
        routes[0],
        routes[1]
    )

    assert comparison[
        "distance_difference_meters"
    ] == -2300

    assert comparison[
        "duration_difference_seconds"
    ] == 180


def test_zero_baseline_comparison(routes):

    zero_route = create_route(
        0,
        0,
        [83.2500, 17.7000]
    )

    comparison = compare_routes(
        zero_route,
        routes[1]
    )

    assert comparison[
        "distance_difference_percentage"
    ] is None

    assert comparison[
        "duration_difference_percentage"
    ] is None


def test_response_with_alternatives(
    routes,
    metadata
):

    request = make_request(
        alternatives=True
    )

    response = build_route_response(
        request,
        routes,
        metadata
    )

    assert response.route == routes[0]

    assert len(response.alternatives) == 2


def test_response_without_alternatives(
    routes,
    metadata
):

    request = make_request(
        alternatives=False
    )

    response = build_route_response(
        request,
        routes,
        metadata
    )

    assert response.alternatives == []


@pytest.mark.parametrize(
    "limit,expected",
    [
        (0, 0),
        (1, 1),
        (3, 2)
    ]
)
def test_response_alternative_limit(
    routes,
    metadata,
    limit,
    expected
):

    request = make_request(
        alternatives=True,
        max_alternatives=limit
    )

    response = build_route_response(
        request,
        routes,
        metadata
    )

    assert len(
        response.alternatives
    ) == expected


def test_response_without_routes(metadata):

    request = make_request()

    with pytest.raises(ValueError):

        build_route_response(
            request,
            [],
            metadata
        )


def test_response_profile_mismatch(
    routes,
    metadata
):

    request = make_request(
        profile="walking"
    )

    with pytest.raises(ValueError):

        build_route_response(
            request,
            routes,
            metadata
        )


def test_ranking_preserves_input(routes):

    original = routes.copy()

    rank_routes(
        routes,
        RoutePreference.SHORTEST
    )

    assert routes == original
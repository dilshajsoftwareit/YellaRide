import pytest

from app.route_optimization.models import (
    RouteCandidate,
    RoutePreference,
)
from app.route_optimization.scoring import (
    RouteScoringEngine,
)
from app.route_optimization.config import (
    RouteOptimizationConfig,
)
from app.route_optimization.exceptions import (
    RouteScoringError,
)


@pytest.fixture
def routes():

    return [
        RouteCandidate(
            route_id="route_a",
            distance_meters=8500,
            duration_seconds=1080,
            provider="osrm",
        ),
        RouteCandidate(
            route_id="route_b",
            distance_meters=7200,
            duration_seconds=1320,
            provider="osrm",
        ),
        RouteCandidate(
            route_id="route_c",
            distance_meters=10100,
            duration_seconds=1500,
            provider="osrm",
        ),
    ]


def test_fastest_route(routes):

    engine = RouteScoringEngine()

    result = engine.score_routes(
        routes,
        RoutePreference.FASTEST,
    )

    assert result[0].route_id == "route_a"


def test_shortest_route(routes):

    engine = RouteScoringEngine()

    result = engine.score_routes(
        routes,
        RoutePreference.SHORTEST,
    )

    assert result[0].route_id == "route_b"


def test_balanced_route(routes):

    engine = RouteScoringEngine()

    result = engine.score_routes(
        routes,
        RoutePreference.BALANCED,
    )

    assert result[0].route_id == "route_a"


def test_scores_are_sorted(routes):

    engine = RouteScoringEngine()

    result = engine.score_routes(routes)

    scores = [route.score for route in result]

    assert scores == sorted(scores)


def test_all_routes_scored(routes):

    engine = RouteScoringEngine()

    result = engine.score_routes(routes)

    assert len(result) == 3

    assert all(
        route.score is not None
        for route in result
    )


def test_empty_routes():

    engine = RouteScoringEngine()

    with pytest.raises(RouteScoringError):
        engine.score_routes([])


def test_single_route(routes):

    engine = RouteScoringEngine()

    result = engine.score_routes([routes[0]])

    assert len(result) == 1
    assert result[0].score == pytest.approx(1.0)


def test_invalid_distance():

    route = RouteCandidate(
        route_id="invalid",
        distance_meters=0,
        duration_seconds=1000,
        provider="osrm",
    )

    engine = RouteScoringEngine()

    with pytest.raises(RouteScoringError):
        engine.score_routes([route])


def test_invalid_duration():

    route = RouteCandidate(
        route_id="invalid",
        distance_meters=1000,
        duration_seconds=0,
        provider="osrm",
    )

    engine = RouteScoringEngine()

    with pytest.raises(RouteScoringError):
        engine.score_routes([route])


def test_custom_weights(routes):

    config = RouteOptimizationConfig(
        duration_weight=0.1,
        distance_weight=0.9,
    )

    engine = RouteScoringEngine(config)

    result = engine.score_routes(routes)

    assert result[0].route_id == "route_b"


def test_eta_aware_scoring(routes):

    routes[0].eta_seconds = 1800
    routes[1].eta_seconds = 1000
    routes[2].eta_seconds = 1500

    engine = RouteScoringEngine()

    result = engine.score_routes(
        routes,
        RoutePreference.FASTEST,
    )

    assert result[0].route_id == "route_b"


def test_partial_eta_fallback(routes):

    routes[0].eta_seconds = 1800

    engine = RouteScoringEngine()

    result = engine.score_routes(
        routes,
        RoutePreference.FASTEST,
    )

    assert result[0].route_id == "route_a"


def test_disabled_eta_integration(routes):

    routes[0].eta_seconds = 1800
    routes[1].eta_seconds = 1000
    routes[2].eta_seconds = 1500

    config = RouteOptimizationConfig(
        enable_eta_integration=False
    )

    engine = RouteScoringEngine(config)

    result = engine.score_routes(
        routes,
        RoutePreference.FASTEST,
    )

    assert result[0].route_id == "route_a"


def test_original_routes_unchanged(routes):

    engine = RouteScoringEngine()

    engine.score_routes(routes)

    assert all(
        route.score is None
        for route in routes
    )


def test_deterministic_tie_breaking():

    routes = [
        RouteCandidate(
            route_id="route_b",
            distance_meters=5000,
            duration_seconds=600,
            provider="osrm",
        ),
        RouteCandidate(
            route_id="route_a",
            distance_meters=5000,
            duration_seconds=600,
            provider="osrm",
        ),
    ]

    engine = RouteScoringEngine()

    result = engine.score_routes(routes)

    assert result[0].route_id == "route_a"


def test_balanced_score_calculation(routes):

    engine = RouteScoringEngine()

    result = engine.score_routes(routes)

    expected_score = (
        0.7 * (1080 / 1080)
        + 0.3 * (8500 / 7200)
    )

    assert result[0].score == pytest.approx(
        expected_score
    )
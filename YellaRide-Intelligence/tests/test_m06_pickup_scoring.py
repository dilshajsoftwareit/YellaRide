import pytest

from app.route_optimization.models import Coordinate

from app.pickup_optimization.models import (
    PickupCandidate,
    PickupCandidateType,
    PickupOptimizationRequest,
    AccessibilityStatus,
)

from app.pickup_optimization.walking import (
    PickupWalkingResult,
)

from app.pickup_optimization.scoring import (
    PickupScoringEngine,
)


PASSENGER = Coordinate(17.7200, 83.3000)

DRIVER = Coordinate(17.7190, 83.3000)


def create_candidate(
    candidate_id="alternative",
    eta=180,
    distance=900,
    walking=80,
    accessibility_score=0.9,
    original=False,
    **kwargs,
):

    data = {
        "candidate_id": candidate_id,
        "location": PASSENGER,
        "candidate_type": (
            PickupCandidateType.ORIGINAL
            if original
            else PickupCandidateType.NEARBY_ROAD
        ),
        "accessibility": (
            AccessibilityStatus.ACCESSIBLE
        ),
        "driver_eta_seconds": eta,
        "driver_distance_meters": distance,
        "walking_distance_meters": walking,
        "walking_duration_seconds": walking,
        "accessibility_score": accessibility_score,
        "metadata": {
            "routing_status": "success",
            "walking_status": "success",
            "walking_distance_verified": True,
        },
    }

    data.update(kwargs)

    return PickupCandidate(**data)


def create_request(**kwargs):

    data = {
        "driver_id": "driver-001",
        "driver_location": DRIVER,
        "passenger_location": PASSENGER,
        "gps_accuracy_meters": 15,
        "max_walking_distance_meters": 200,
    }

    data.update(kwargs)

    return PickupOptimizationRequest(**data)


def score_candidates(
    candidates,
    request=None,
):

    original = create_candidate(
        candidate_id="original",
        eta=480,
        distance=2400,
        walking=0,
        original=True,
    )

    walking_result = PickupWalkingResult(
        original_candidate=original,
        eligible_candidates=candidates,
    )

    engine = PickupScoringEngine()

    return engine.score_candidates(
        request or create_request(),
        walking_result,
    )


@pytest.mark.parametrize(
    "value, expected",
    [
        (100, 1.0),
        (200, 0.5),
        (300, 0.0),
    ],
)
def test_inverse_normalization(
    value,
    expected,
):

    score = (
        PickupScoringEngine.normalize_inverse(
            value,
            100,
            300,
        )
    )

    assert score == expected


def test_equal_metric_normalization():

    score = (
        PickupScoringEngine.normalize_inverse(
            100,
            100,
            100,
        )
    )

    assert score == 1.0


@pytest.mark.parametrize(
    "distance, expected",
    [
        (0, 1.0),
        (50, 0.75),
        (100, 0.5),
        (200, 0.0),
    ],
)
def test_walking_score(
    distance,
    expected,
):

    score = (
        PickupScoringEngine.calculate_walking_score(
            distance,
            200,
        )
    )

    assert score == expected


def test_zero_walking_limit():

    assert (
        PickupScoringEngine.calculate_walking_score(
            0,
            0,
        )
        == 1.0
    )


def test_weighted_score():

    candidate = create_candidate(
        eta=180,
        distance=900,
        walking=80,
    )

    engine = PickupScoringEngine()

    score = engine.calculate_score(
        candidate=candidate,
        min_eta=180,
        max_eta=480,
        min_distance=900,
        max_distance=2400,
        walking_limit=200,
    )

    assert score.eta_score == 1.0
    assert score.distance_score == 1.0
    assert score.walking_score == 0.6

    assert score.final_score == pytest.approx(
        0.89
    )


def test_candidate_ranking():

    original = create_candidate(
        candidate_id="original",
        eta=480,
        distance=2400,
        walking=0,
        original=True,
    )

    alternative = create_candidate()

    result = score_candidates([
        original,
        alternative,
    ])

    assert result.total_ranked == 2

    assert (
        result.best_candidate.candidate_id
        == "alternative"
    )


def test_score_range():

    result = score_candidates([
        create_candidate()
    ])

    assert (
        0
        <= result.best_candidate.optimization_score
        <= 1
    )


def test_score_breakdown_metadata():

    result = score_candidates([
        create_candidate()
    ])

    assert (
        "score_breakdown"
        in result.best_candidate.metadata
    )


def test_rank_metadata():

    result = score_candidates([
        create_candidate()
    ])

    assert (
        result.best_candidate.metadata[
            "optimization_rank"
        ]
        == 1
    )


@pytest.mark.parametrize(
    "status",
    [
        AccessibilityStatus.UNKNOWN,
        AccessibilityStatus.RESTRICTED,
    ],
)
def test_accessibility_exclusion(status):

    candidate = create_candidate(
        accessibility=status
    )

    result = score_candidates([
        candidate
    ])

    assert result.total_ranked == 0
    assert len(result.excluded_candidates) == 1


@pytest.mark.parametrize(
    "metric",
    [
        "driver_eta_seconds",
        "driver_distance_meters",
        "walking_distance_meters",
        "walking_duration_seconds",
        "accessibility_score",
    ],
)
def test_missing_metrics(metric):

    candidate = create_candidate(
        **{metric: None}
    )

    result = score_candidates([
        candidate
    ])

    assert result.total_ranked == 0


def test_walking_limit_exclusion():

    candidate = create_candidate(
        walking=180
    )

    result = score_candidates(
        [candidate],
        request=create_request(
            max_walking_distance_meters=100
        ),
    )

    assert result.total_ranked == 0


def test_failed_route_exclusion():

    candidate = create_candidate(
        metadata={
            "routing_status": "failed",
            "walking_status": "success",
            "walking_distance_verified": True,
        }
    )

    result = score_candidates([
        candidate
    ])

    assert result.total_ranked == 0


def test_unverified_walking_exclusion():

    candidate = create_candidate(
        metadata={
            "routing_status": "success",
            "walking_status": "success",
            "walking_distance_verified": False,
        }
    )

    result = score_candidates([
        candidate
    ])

    assert result.total_ranked == 0


def test_alternative_disabled():

    result = score_candidates(
        [create_candidate()],
        request=create_request(
            allow_alternative_pickup=False
        ),
    )

    assert result.total_ranked == 0


def test_empty_candidates():

    result = score_candidates([])

    assert result.best_candidate is None
    assert result.warnings


def test_original_candidate_not_mutated():

    candidate = create_candidate()

    result = score_candidates([
        candidate
    ])

    assert candidate.optimization_score is None

    assert (
        result.best_candidate.optimization_score
        is not None
    )


def test_deterministic_ranking():

    first = create_candidate(
        candidate_id="candidate-a"
    )

    second = create_candidate(
        candidate_id="candidate-b"
    )

    result = score_candidates([
        second,
        first,
    ])

    assert (
        result.best_candidate.candidate_id
        == "candidate-a"
    )


def test_less_walking_preferred():

    first = create_candidate(
        candidate_id="candidate-a",
        walking=50,
    )

    second = create_candidate(
        candidate_id="candidate-b",
        walking=100,
    )

    result = score_candidates([
        second,
        first,
    ])

    assert (
        result.best_candidate.candidate_id
        == "candidate-a"
    )


def test_unknown_original_not_ranked():

    original = create_candidate(
        candidate_id="original",
        original=True,
        walking=0,
        accessibility=AccessibilityStatus.UNKNOWN,
    )

    result = score_candidates([
        original
    ])

    assert result.total_ranked == 0

    
import asyncio

import pytest

from app.route_optimization.models import Coordinate

from app.pickup_optimization.models import (
    PickupCandidate,
    PickupCandidateType,
    PickupOptimizationRequest,
    AccessibilityStatus,
)

from app.pickup_optimization.validation import (
    PickupLocationValidator,
)

from app.pickup_optimization.candidates import (
    PickupCandidateGenerationResult,
)

from app.pickup_optimization.accessibility import (
    RoadAccessInformation,
    PickupAccessibilityEvaluator,
)

from app.pickup_optimization.exceptions import (
    PickupProviderError,
)


@pytest.fixture
def evaluator():

    return PickupAccessibilityEvaluator()


def road_information(**kwargs):

    data = {
        "road_type": "residential",
        "vehicle_access": True,
        "stopping_allowed": True,
        "is_private": False,
        "source": "test",
    }

    data.update(kwargs)

    return RoadAccessInformation(**data)


@pytest.mark.parametrize(
    "road_type, expected_score",
    [
        ("residential", 0.90),
        ("living_street", 0.85),
        ("service", 0.80),
        ("unclassified", 0.75),
        ("tertiary", 0.70),
        ("secondary", 0.60),
        ("primary", 0.50),
    ],
)
def test_accessible_road(
    evaluator,
    road_type,
    expected_score,
):

    result = evaluator.evaluate_road(
        road_information(
            road_type=road_type
        )
    )

    assert result.is_eligible
    assert result.score == expected_score


@pytest.mark.parametrize(
    "road_type",
    [
        "motorway",
        "motorway_link",
        "trunk",
        "trunk_link",
        "footway",
        "cycleway",
        "pedestrian",
        "steps",
        "path",
        "bridleway",
        "construction",
    ],
)
def test_restricted_road(
    evaluator,
    road_type,
):

    result = evaluator.evaluate_road(
        road_information(
            road_type=road_type
        )
    )

    assert (
        result.status
        == AccessibilityStatus.RESTRICTED
    )

    assert result.score == 0
    assert not result.is_eligible


@pytest.mark.parametrize(
    "restriction",
    [
        {"vehicle_access": False},
        {"stopping_allowed": False},
        {"is_private": True},
    ],
)
def test_access_restrictions(
    evaluator,
    restriction,
):

    result = evaluator.evaluate_road(
        road_information(**restriction)
    )

    assert (
        result.status
        == AccessibilityStatus.RESTRICTED
    )


@pytest.mark.parametrize(
    "missing",
    [
        {"road_type": None},
        {"road_type": "unknown"},
        {"vehicle_access": None},
        {"stopping_allowed": None},
        {"is_private": None},
    ],
)
def test_missing_information(
    evaluator,
    missing,
):

    result = evaluator.evaluate_road(
        road_information(**missing)
    )

    assert (
        result.status
        == AccessibilityStatus.UNKNOWN
    )

    assert result.score is None


def test_missing_road_information(
    evaluator,
):

    result = evaluator.evaluate_road(None)

    assert (
        result.status
        == AccessibilityStatus.UNKNOWN
    )

    assert not result.is_eligible


def test_designated_pickup(evaluator):

    result = evaluator.evaluate_road(
        road_information(
            is_designated_pickup=True
        )
    )

    assert result.score == 1.0


def test_designated_pickup_restriction(
    evaluator,
):

    result = evaluator.evaluate_road(
        road_information(
            is_designated_pickup=True,
            stopping_allowed=False,
        )
    )

    assert (
        result.status
        == AccessibilityStatus.RESTRICTED
    )


def test_road_type_normalization(
    evaluator,
):

    result = evaluator.evaluate_road(
        road_information(
            road_type=" Residential "
        )
    )

    assert result.is_eligible


class FakeRoadProvider:

    def __init__(
        self,
        information=None,
        fail=False,
    ):

        self.information = information
        self.fail = fail

    async def get_road_information(
        self,
        location,
    ):

        if self.fail:

            raise PickupProviderError(
                "Provider unavailable"
            )

        return self.information


def create_candidate(
    candidate_id="pickup-001",
    candidate_type=PickupCandidateType.ORIGINAL,
):

    return PickupCandidate(
        candidate_id=candidate_id,
        location=Coordinate(
            17.7200,
            83.3000,
        ),
        candidate_type=candidate_type,
    )


def test_candidate_evaluation():

    evaluator = PickupAccessibilityEvaluator(
        road_provider=FakeRoadProvider(
            road_information()
        )
    )

    candidate = create_candidate()

    result = asyncio.run(
        evaluator.evaluate_candidate(
            candidate
        )
    )

    assert result.is_accessible
    assert result.accessibility_score == 0.90

    assert (
        result.metadata[
            "accessibility_evaluated"
        ]
        is True
    )

    assert (
        result.metadata[
            "physical_safety_verified"
        ]
        is False
    )


def test_original_candidate_not_mutated():

    candidate = create_candidate()

    evaluator = PickupAccessibilityEvaluator(
        road_provider=FakeRoadProvider(
            road_information()
        )
    )

    result = asyncio.run(
        evaluator.evaluate_candidate(
            candidate
        )
    )

    assert result.is_accessible

    assert (
        candidate.accessibility
        == AccessibilityStatus.UNKNOWN
    )

    assert candidate.metadata == {}


def test_provider_failure():

    evaluator = PickupAccessibilityEvaluator(
        road_provider=FakeRoadProvider(
            fail=True
        )
    )

    result = asyncio.run(
        evaluator.evaluate_candidate(
            create_candidate()
        )
    )

    assert (
        result.accessibility
        == AccessibilityStatus.UNKNOWN
    )

    assert result.metadata[
        "accessibility_provider_failed"
    ]


def test_default_provider():

    evaluator = PickupAccessibilityEvaluator()

    result = asyncio.run(
        evaluator.evaluate_candidate(
            create_candidate()
        )
    )

    assert (
        result.accessibility
        == AccessibilityStatus.UNKNOWN
    )


def create_generation_result():

    original = create_candidate()

    alternative = create_candidate(
        candidate_id="pickup-002",
        candidate_type=(
            PickupCandidateType.NEARBY_ROAD
        ),
    )

    request = PickupOptimizationRequest(
        driver_id="driver-001",
        driver_location=Coordinate(
            17.6868,
            83.2185,
        ),
        passenger_location=original.location,
        gps_accuracy_meters=15,
    )

    validation = (
        PickupLocationValidator()
        .validate(request)
    )

    return PickupCandidateGenerationResult(
        original_candidate=original,
        alternative_candidates=[alternative],
        validation=validation,
    )


def test_batch_accessibility():

    evaluator = PickupAccessibilityEvaluator(
        road_provider=FakeRoadProvider(
            road_information()
        )
    )

    result = asyncio.run(
        evaluator.evaluate_candidates(
            create_generation_result()
        )
    )

    assert result.total_evaluated == 2
    assert len(result.eligible_candidates) == 2


def test_batch_restricted_candidates():

    evaluator = PickupAccessibilityEvaluator(
        road_provider=FakeRoadProvider(
            road_information(
                stopping_allowed=False
            )
        )
    )

    result = asyncio.run(
        evaluator.evaluate_candidates(
            create_generation_result()
        )
    )

    assert len(result.restricted_candidates) == 2
    assert not result.eligible_candidates
    assert result.warnings


def test_batch_unknown_candidates():

    evaluator = PickupAccessibilityEvaluator()

    result = asyncio.run(
        evaluator.evaluate_candidates(
            create_generation_result()
        )
    )

    assert len(result.unknown_candidates) == 2
    assert not result.eligible_candidates
    assert result.warnings


def test_batch_provider_failure():

    evaluator = PickupAccessibilityEvaluator(
        road_provider=FakeRoadProvider(
            fail=True
        )
    )

    result = asyncio.run(
        evaluator.evaluate_candidates(
            create_generation_result()
        )
    )

    assert len(result.unknown_candidates) == 2

    assert (
        "Road information provider unavailable"
        in result.warnings
    )
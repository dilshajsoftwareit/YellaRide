import asyncio

import pytest

from app.route_optimization.models import Coordinate

from app.pickup_optimization.config import (
    PickupOptimizationConfig,
)

from app.pickup_optimization.models import (
    PickupOptimizationRequest,
    PickupCandidateType,
    AccessibilityStatus,
)

from app.pickup_optimization.road_snapping import (
    SnappedRoadPoint,
)

from app.pickup_optimization.candidates import (
    PickupCandidateGenerator,
)

from app.pickup_optimization.exceptions import (
    PickupProviderError,
    PickupTimeoutError,
)


DRIVER = Coordinate(17.6868, 83.2185)

PASSENGER = Coordinate(17.7200, 83.3000)


class FakeRoadProvider:

    def __init__(
        self,
        points=None,
        error=None,
    ):

        self.points = points or []
        self.error = error
        self.calls = 0
        self.last_radius = None
        self.last_number = None

    async def find_nearest_roads(
        self,
        location,
        number=None,
        radius_meters=None,
    ):

        self.calls += 1
        self.last_radius = radius_meters
        self.last_number = number

        if self.error is not None:

            raise self.error

        return self.points


def create_request(**kwargs):

    data = {
        "driver_id": "driver-001",
        "driver_location": DRIVER,
        "passenger_location": PASSENGER,
        "gps_accuracy_meters": 15,
    }

    data.update(kwargs)

    return PickupOptimizationRequest(**data)


def road_point(
    offset=0.0002,
    distance=25,
    name="Main Road",
):

    return SnappedRoadPoint(
        location=Coordinate(
            PASSENGER.latitude + offset,
            PASSENGER.longitude,
        ),
        distance_meters=distance,
        road_name=name,
    )


def generate(
    points=None,
    request=None,
    config=None,
    error=None,
):

    provider = FakeRoadProvider(
        points=points,
        error=error,
    )

    generator = PickupCandidateGenerator(
        config=config,
        road_provider=provider,
    )

    result = asyncio.run(
        generator.generate(
            request or create_request()
        )
    )

    return result, provider


def test_original_candidate_preserved():

    result, _ = generate()

    assert (
        result.original_candidate.location
        == PASSENGER
    )

    assert (
        result.original_candidate.candidate_type
        == PickupCandidateType.ORIGINAL
    )

    assert result.total_candidates == 1


def test_original_walking_distance():

    result, _ = generate()

    assert (
        result.original_candidate.walking_distance_meters
        == 0
    )


def test_generate_alternative():

    result, _ = generate(
        points=[road_point()]
    )

    assert result.total_candidates == 2
    assert result.has_alternatives


def test_first_candidate_type():

    result, _ = generate(
        points=[road_point()]
    )

    assert (
        result.alternative_candidates[0].candidate_type
        == PickupCandidateType.ROAD_SNAPPED
    )


def test_second_candidate_type():

    result, _ = generate(
        points=[
            road_point(0.0002, 25),
            road_point(0.0004, 45),
        ]
    )

    assert (
        result.alternative_candidates[1].candidate_type
        == PickupCandidateType.NEARBY_ROAD
    )


def test_road_name_metadata():

    result, _ = generate(
        points=[
            road_point(name="Beach Road")
        ]
    )

    assert (
        result.alternative_candidates[0]
        .metadata["road_name"]
        == "Beach Road"
    )


def test_provider_metadata():

    result, _ = generate(
        points=[road_point()]
    )

    assert (
        result.alternative_candidates[0].provider
        == "osrm"
    )


def test_unknown_accessibility():

    result, _ = generate(
        points=[road_point()]
    )

    for candidate in result.all_candidates:

        assert (
            candidate.accessibility
            == AccessibilityStatus.UNKNOWN
        )


def test_walking_distance_not_verified():

    result, _ = generate(
        points=[road_point()]
    )

    candidate = result.alternative_candidates[0]

    assert candidate.walking_distance_meters is None

    assert (
        candidate.metadata[
            "walking_distance_verified"
        ]
        is False
    )


def test_provider_distance_filter():

    result, _ = generate(
        points=[
            road_point(distance=200)
        ]
    )

    assert not result.has_alternatives


def test_geographic_distance_filter():

    result, _ = generate(
        points=[
            road_point(
                offset=0.005,
                distance=20,
            )
        ]
    )

    assert not result.has_alternatives


def test_duplicate_original_location():

    result, _ = generate(
        points=[
            road_point(
                offset=0,
                distance=0,
            )
        ]
    )

    assert result.total_candidates == 1


def test_duplicate_alternatives():

    result, _ = generate(
        points=[
            road_point(0.0002, 25),
            road_point(0.00021, 26),
        ]
    )

    assert result.total_candidates == 2


def test_candidate_limit():

    config = PickupOptimizationConfig(
        max_candidates=3
    )

    result, _ = generate(
        points=[
            road_point(0.0002, 25),
            road_point(0.0004, 45),
            road_point(0.0006, 70),
        ],
        config=config,
    )

    assert result.total_candidates == 3


def test_original_only_configuration():

    config = PickupOptimizationConfig(
        max_candidates=1
    )

    result, provider = generate(
        config=config
    )

    assert result.total_candidates == 1
    assert provider.calls == 0


def test_disabled_alternative_pickup():

    result, provider = generate(
        request=create_request(
            allow_alternative_pickup=False
        )
    )

    assert not result.has_alternatives
    assert provider.calls == 0


@pytest.mark.parametrize(
    "accuracy",
    [60, 150, None],
)
def test_restricted_gps(
    accuracy,
):

    result, provider = generate(
        request=create_request(
            gps_accuracy_meters=accuracy
        )
    )

    assert not result.has_alternatives
    assert provider.calls == 0


def test_zero_walking_limit():

    result, provider = generate(
        request=create_request(
            max_walking_distance_meters=0
        )
    )

    assert not result.has_alternatives
    assert provider.calls == 0


def test_passenger_walking_radius():

    _, provider = generate(
        request=create_request(
            max_walking_distance_meters=75
        )
    )

    assert provider.last_radius == 75


def test_system_search_radius():

    _, provider = generate()

    assert provider.last_radius == 150


@pytest.mark.parametrize(
    "error",
    [
        PickupProviderError("Unavailable"),
        PickupTimeoutError("Timeout"),
    ],
)
def test_provider_failure(error):

    result, _ = generate(
        error=error
    )

    assert result.provider_failed
    assert result.total_candidates == 1
    assert result.warnings


def test_empty_provider_response():

    result, _ = generate(
        points=[]
    )

    assert not result.provider_failed
    assert not result.has_alternatives
    assert result.warnings


def test_candidate_id_consistency():

    generator = PickupCandidateGenerator(
        road_provider=FakeRoadProvider()
    )

    first = generator.generate_candidate_id(
        PASSENGER,
        PickupCandidateType.ORIGINAL,
    )

    second = generator.generate_candidate_id(
        PASSENGER,
        PickupCandidateType.ORIGINAL,
    )

    assert first == second


def test_candidate_id_uniqueness():

    result, _ = generate(
        points=[
            road_point(0.0002, 25),
            road_point(0.0004, 45),
        ]
    )

    identifiers = [
        candidate.candidate_id
        for candidate in result.all_candidates
    ]

    assert len(identifiers) == len(
        set(identifiers)
    )


def test_candidate_sorting():

    result, _ = generate(
        points=[
            road_point(0.0006, 70),
            road_point(0.0002, 25),
            road_point(0.0004, 45),
        ]
    )

    distances = [
        candidate.metadata["snap_distance_meters"]
        for candidate in result.alternative_candidates
    ]

    assert distances == sorted(distances)
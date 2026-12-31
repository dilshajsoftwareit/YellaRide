import asyncio

import httpx
import pytest

from app.route_optimization.models import Coordinate

from app.pickup_optimization.models import (
    PickupCandidate,
    PickupCandidateType,
    PickupOptimizationRequest,
    AccessibilityStatus,
)

from app.pickup_optimization.routing import (
    PickupRoutingResult,
)

from app.pickup_optimization.walking import (
    WalkingRoute,
    ORSWalkingProvider,
    PickupWalkingEngine,
)

from app.pickup_optimization.exceptions import (
    PickupProviderError,
    PickupTimeoutError,
)


PASSENGER = Coordinate(17.7200, 83.3000)

ALTERNATIVE = Coordinate(17.7205, 83.3000)


class FakeWalkingProvider:

    def __init__(
        self,
        distance=80,
        duration=60,
        fail=False,
    ):

        self.distance = distance
        self.duration = duration
        self.fail = fail
        self.calls = 0

    async def get_walking_route(
        self,
        origin,
        destination,
    ):

        self.calls += 1

        if self.fail:

            raise PickupProviderError(
                "Walking route unavailable"
            )

        return WalkingRoute(
            distance_meters=self.distance,
            duration_seconds=self.duration,
            geometry=[origin, destination],
            provider="test",
        )


def create_candidate(original=False):

    return PickupCandidate(
        candidate_id=(
            "original" if original else "alternative"
        ),
        location=(
            PASSENGER if original else ALTERNATIVE
        ),
        candidate_type=(
            PickupCandidateType.ORIGINAL
            if original
            else PickupCandidateType.NEARBY_ROAD
        ),
        accessibility=AccessibilityStatus.ACCESSIBLE,
        driver_distance_meters=900,
        driver_eta_seconds=180,
    )


def evaluate(
    provider=None,
    original=False,
    limit=150,
):

    provider = provider or FakeWalkingProvider()

    engine = PickupWalkingEngine(provider)

    return asyncio.run(
        engine.evaluate_candidate(
            passenger_location=PASSENGER,
            candidate=create_candidate(original),
            walking_limit_meters=limit,
        )
    )


def test_walking_distance():

    result = evaluate()

    assert result.walking_distance_meters == 80


def test_walking_duration():

    result = evaluate()

    assert result.walking_duration_seconds == 60


def test_walking_geometry():

    result = evaluate()

    assert len(
        result.metadata["walking_geometry"]
    ) == 2


def test_original_pickup():

    provider = FakeWalkingProvider()

    result = evaluate(
        provider=provider,
        original=True,
    )

    assert result.walking_distance_meters == 0
    assert result.walking_duration_seconds == 0
    assert provider.calls == 0


def test_walking_limit_exceeded():

    result = evaluate(
        provider=FakeWalkingProvider(
            distance=180
        ),
        limit=150,
    )

    assert (
        result.metadata["walking_status"]
        == "limit_exceeded"
    )


def test_exact_walking_limit():

    result = evaluate(
        provider=FakeWalkingProvider(
            distance=150
        ),
        limit=150,
    )

    assert (
        result.metadata["walking_status"]
        == "success"
    )


def test_provider_failure():

    result = evaluate(
        provider=FakeWalkingProvider(
            fail=True
        )
    )

    assert result.walking_distance_meters is None

    assert (
        result.metadata["walking_status"]
        == "failed"
    )


def test_driver_eta_preserved():

    result = evaluate()

    assert result.driver_eta_seconds == 180
    assert result.driver_distance_meters == 900


def test_walking_distance_verified():

    result = evaluate()

    assert result.metadata[
        "walking_distance_verified"
    ]


def test_no_physical_safety_claim():

    result = evaluate()

    assert (
        result.metadata[
            "pedestrian_safety_verified"
        ]
        is False
    )


@pytest.mark.parametrize(
    "distance",
    [-1, float("nan"), float("inf")],
)
def test_invalid_walking_distance(distance):

    with pytest.raises(ValueError):

        WalkingRoute(
            distance_meters=distance,
            duration_seconds=60,
        )


def test_invalid_walking_duration():

    with pytest.raises(ValueError):

        WalkingRoute(
            distance_meters=80,
            duration_seconds=-1,
        )


def ors_response():

    return {
        "features": [
            {
                "properties": {
                    "summary": {
                        "distance": 80,
                        "duration": 60,
                    }
                },
                "geometry": {
                    "coordinates": [
                        [83.3000, 17.7200],
                        [83.3000, 17.7205],
                    ]
                },
            }
        ]
    }


def test_ors_response_parsing():

    result = ORSWalkingProvider.parse_response(
        ors_response()
    )

    assert result.distance_meters == 80
    assert result.duration_seconds == 60
    assert result.provider == "ors"


def test_ors_coordinate_conversion():

    result = ORSWalkingProvider.parse_response(
        ors_response()
    )

    assert result.geometry[0] == PASSENGER
    assert result.geometry[1] == ALTERNATIVE


def test_invalid_ors_response():

    with pytest.raises(PickupProviderError):

        ORSWalkingProvider.parse_response({
            "features": []
        })


def test_missing_api_key():

    provider = ORSWalkingProvider(
        api_key=""
    )

    with pytest.raises(PickupProviderError):

        asyncio.run(
            provider.get_walking_route(
                PASSENGER,
                ALTERNATIVE,
            )
        )


def test_ors_http_request():

    async def run():

        def handler(request):

            assert (
                "/v2/directions/foot-walking/geojson"
                in request.url.path
            )

            assert (
                request.headers["Authorization"]
                == "test-key"
            )

            return httpx.Response(
                200,
                json=ors_response(),
            )

        transport = httpx.MockTransport(handler)

        async with httpx.AsyncClient(
            transport=transport
        ) as client:

            provider = ORSWalkingProvider(
                api_key="test-key",
                client=client,
            )

            result = await provider.get_walking_route(
                PASSENGER,
                ALTERNATIVE,
            )

            assert result.distance_meters == 80

    asyncio.run(run())


def test_ors_timeout():

    async def run():

        def handler(request):

            raise httpx.ReadTimeout(
                "Timeout",
                request=request,
            )

        transport = httpx.MockTransport(handler)

        async with httpx.AsyncClient(
            transport=transport
        ) as client:

            provider = ORSWalkingProvider(
                api_key="test-key",
                client=client,
            )

            with pytest.raises(PickupTimeoutError):

                await provider.get_walking_route(
                    PASSENGER,
                    ALTERNATIVE,
                )

    asyncio.run(run())


def test_batch_walking():

    original = create_candidate(original=True)

    alternative = create_candidate()

    routing = PickupRoutingResult(
        original_candidate=original,
        routed_candidates=[
            original,
            alternative,
        ],
    )

    request = PickupOptimizationRequest(
        driver_id="driver-001",
        driver_location=Coordinate(
            17.7190,
            83.3000,
        ),
        passenger_location=PASSENGER,
        gps_accuracy_meters=15,
        max_walking_distance_meters=150,
    )

    engine = PickupWalkingEngine(
        FakeWalkingProvider()
    )

    result = asyncio.run(
        engine.evaluate_candidates(
            request,
            routing,
        )
    )

    assert result.total_eligible == 2
    assert not result.rejected_candidates
    assert not result.failed_candidates


def test_batch_rejection():

    original = create_candidate(original=True)

    alternative = create_candidate()

    routing = PickupRoutingResult(
        original_candidate=original,
        routed_candidates=[
            original,
            alternative,
        ],
    )

    request = PickupOptimizationRequest(
        driver_id="driver-001",
        driver_location=Coordinate(
            17.7190,
            83.3000,
        ),
        passenger_location=PASSENGER,
        gps_accuracy_meters=15,
        max_walking_distance_meters=100,
    )

    engine = PickupWalkingEngine(
        FakeWalkingProvider(
            distance=150
        )
    )

    result = asyncio.run(
        engine.evaluate_candidates(
            request,
            routing,
        )
    )

    assert result.total_eligible == 1
    assert len(result.rejected_candidates) == 1
    assert result.warnings
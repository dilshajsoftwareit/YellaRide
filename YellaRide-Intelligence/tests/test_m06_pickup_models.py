import pytest

from app.route_optimization.models import Coordinate

from app.pickup_optimization.models import (
    PickupCandidateType,
    AccessibilityStatus,
    PickupOptimizationStatus,
    PickupOptimizationRequest,
    PickupCandidate,
    PickupOptimizationResponse,
)


DRIVER_LOCATION = Coordinate(17.6868, 83.2185)
PASSENGER_LOCATION = Coordinate(17.7200, 83.3000)


def create_candidate(**kwargs):

    data = {
        "candidate_id": "pickup-001",
        "location": PASSENGER_LOCATION,
        "candidate_type": PickupCandidateType.ORIGINAL,
    }

    data.update(kwargs)

    return PickupCandidate(**data)


def test_valid_pickup_request():

    request = PickupOptimizationRequest(
        driver_id="driver-001",
        driver_location=DRIVER_LOCATION,
        passenger_location=PASSENGER_LOCATION,
    )

    assert request.driver_id == "driver-001"
    assert request.allow_alternative_pickup is True


def test_invalid_driver_id():

    with pytest.raises(ValueError):

        PickupOptimizationRequest(
            driver_id="",
            driver_location=DRIVER_LOCATION,
            passenger_location=PASSENGER_LOCATION,
        )


def test_invalid_gps_accuracy():

    with pytest.raises(ValueError):

        PickupOptimizationRequest(
            driver_id="driver-001",
            driver_location=DRIVER_LOCATION,
            passenger_location=PASSENGER_LOCATION,
            gps_accuracy_meters=-10,
        )


def test_invalid_walking_limit():

    with pytest.raises(ValueError):

        PickupOptimizationRequest(
            driver_id="driver-001",
            driver_location=DRIVER_LOCATION,
            passenger_location=PASSENGER_LOCATION,
            max_walking_distance_meters=-50,
        )


def test_valid_pickup_candidate():

    candidate = create_candidate(
        driver_distance_meters=2400,
        driver_eta_seconds=480,
    )

    assert candidate.driver_distance_km == 2.4
    assert candidate.driver_eta_minutes == 8.0


def test_accessible_candidate():

    candidate = create_candidate(
        accessibility=AccessibilityStatus.ACCESSIBLE
    )

    assert candidate.is_accessible is True


def test_restricted_candidate():

    candidate = create_candidate(
        accessibility=AccessibilityStatus.RESTRICTED
    )

    assert candidate.is_accessible is False


def test_unknown_accessibility():

    candidate = create_candidate()

    assert candidate.is_accessible is False


@pytest.mark.parametrize(
    "value",
    [-1, float("nan"), float("inf")],
)
def test_invalid_driver_eta(value):

    with pytest.raises(ValueError):

        create_candidate(driver_eta_seconds=value)


def test_invalid_optimization_score():

    with pytest.raises(ValueError):

        create_candidate(optimization_score=1.5)


def test_missing_route_metrics():

    candidate = create_candidate()

    assert candidate.driver_distance_km is None
    assert candidate.driver_eta_minutes is None


def test_pickup_optimization_savings():

    original = create_candidate(
        driver_distance_meters=2400,
        driver_eta_seconds=480,
    )

    optimized = create_candidate(
        candidate_id="pickup-002",
        candidate_type=PickupCandidateType.NEARBY_ROAD,
        driver_distance_meters=900,
        driver_eta_seconds=180,
        walking_distance_meters=80,
    )

    response = PickupOptimizationResponse(
        original_candidate=original,
        recommended_candidate=optimized,
        status=PickupOptimizationStatus.OPTIMIZED,
        requires_passenger_confirmation=True,
    )

    assert response.eta_savings_seconds == 300
    assert response.distance_savings_meters == 1500
    assert response.eta_savings_percentage == 62.5
    assert response.requires_passenger_confirmation


def test_response_without_recommendation():

    response = PickupOptimizationResponse(
        original_candidate=create_candidate()
    )

    assert response.recommended_candidate is None
    assert response.eta_savings_seconds is None
    assert response.distance_savings_meters is None
    assert response.eta_savings_percentage is None


def test_zero_original_eta():

    response = PickupOptimizationResponse(
        original_candidate=create_candidate(
            driver_eta_seconds=0
        ),
        recommended_candidate=create_candidate(
            driver_eta_seconds=0
        ),
    )

    assert response.eta_savings_percentage is None
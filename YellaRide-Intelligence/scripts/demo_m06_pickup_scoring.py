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


def create_candidate(
    candidate_id,
    location,
    candidate_type,
    eta,
    distance,
    walking,
    accessibility,
):

    return PickupCandidate(
        candidate_id=candidate_id,
        location=location,
        candidate_type=candidate_type,
        accessibility=AccessibilityStatus.ACCESSIBLE,
        driver_eta_seconds=eta,
        driver_distance_meters=distance,
        walking_distance_meters=walking,
        walking_duration_seconds=walking / 1.2,
        accessibility_score=accessibility,
        metadata={
            "routing_status": "success",
            "walking_status": "success",
            "walking_distance_verified": True,
        },
    )


def main():

    print("\nYellaRide M06 - Pickup Scoring")
    print("Synthetic demonstration")
    print("=" * 55)

    passenger = Coordinate(
        17.7200,
        83.3000,
    )

    request = PickupOptimizationRequest(
        driver_id="driver-001",
        driver_location=Coordinate(
            17.7190,
            83.3000,
        ),
        passenger_location=passenger,
        gps_accuracy_meters=15,
        max_walking_distance_meters=200,
    )

    original = create_candidate(
        "original",
        passenger,
        PickupCandidateType.ORIGINAL,
        480,
        2400,
        0,
        0.90,
    )

    alternative_a = create_candidate(
        "alternative-a",
        Coordinate(17.7204, 83.3000),
        PickupCandidateType.NEARBY_ROAD,
        300,
        1500,
        50,
        0.90,
    )

    alternative_b = create_candidate(
        "alternative-b",
        Coordinate(17.7206, 83.3000),
        PickupCandidateType.NEARBY_ROAD,
        180,
        900,
        80,
        0.90,
    )

    walking_result = PickupWalkingResult(
        original_candidate=original,
        eligible_candidates=[
            original,
            alternative_a,
            alternative_b,
        ],
    )

    engine = PickupScoringEngine()

    result = engine.score_candidates(
        request,
        walking_result,
    )

    for candidate in result.ranked_candidates:

        print("\nCandidate:", candidate.candidate_id)

        print(
            "Rank:",
            candidate.metadata["optimization_rank"],
        )

        print(
            "Driver ETA:",
            candidate.driver_eta_minutes,
            "minutes",
        )

        print(
            "Driving distance:",
            candidate.driver_distance_km,
            "km",
        )

        print(
            "Walking distance:",
            candidate.walking_distance_meters,
            "meters",
        )

        print(
            "Optimization score:",
            candidate.optimization_score,
        )

        print(
            "Score breakdown:",
            candidate.metadata["score_breakdown"],
        )

    print("\nTotal ranked:", result.total_ranked)

    if result.best_candidate:

        print(
            "Highest-ranked candidate:",
            result.best_candidate.candidate_id,
        )

    print("Warnings:", result.warnings)

    print("\nPickup scoring completed.")


if __name__ == "__main__":

    main()
    
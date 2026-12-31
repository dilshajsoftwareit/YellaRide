import asyncio

from app.route_optimization.models import Coordinate

from app.pickup_optimization.models import (
    PickupOptimizationRequest,
)

from app.pickup_optimization.candidates import (
    PickupCandidateGenerator,
)


async def main():

    print("\nYellaRide M06 - Candidate Generation")
    print("=" * 55)

    request = PickupOptimizationRequest(
        driver_id="driver-001",
        driver_location=Coordinate(
            17.6868,
            83.2185,
        ),
        passenger_location=Coordinate(
            17.7200,
            83.3000,
        ),
        gps_accuracy_meters=15,
        max_walking_distance_meters=150,
    )

    generator = PickupCandidateGenerator()

    result = await generator.generate(
        request
    )

    print(
        "\nGPS quality:",
        result.validation.gps_accuracy_level.value,
    )

    print(
        "Optimization allowed:",
        result.validation.optimization_allowed,
    )

    print(
        "Total candidates:",
        result.total_candidates,
    )

    print(
        "Alternative candidates:",
        len(result.alternative_candidates),
    )

    print(
        "Provider failed:",
        result.provider_failed,
    )

    for index, candidate in enumerate(
        result.all_candidates,
        start=1,
    ):

        print(f"\nCandidate {index}")
        print("-" * 40)

        print(
            "ID:",
            candidate.candidate_id,
        )

        print(
            "Type:",
            candidate.candidate_type.value,
        )

        print(
            "Latitude:",
            candidate.location.latitude,
        )

        print(
            "Longitude:",
            candidate.location.longitude,
        )

        print(
            "Road:",
            candidate.metadata.get(
                "road_name",
                "Original passenger location",
            ),
        )

        print(
            "Snap distance:",
            candidate.metadata.get(
                "snap_distance_meters",
                0,
            ),
            "meters",
        )

        print(
            "Accessibility:",
            candidate.accessibility.value,
        )

        print(
            "Walking distance:",
            candidate.walking_distance_meters,
        )

    print("\nWarnings:", result.warnings)

    print("\nCandidate generation completed.")

    return 1 if result.provider_failed else 0


if __name__ == "__main__":

    raise SystemExit(asyncio.run(main()))
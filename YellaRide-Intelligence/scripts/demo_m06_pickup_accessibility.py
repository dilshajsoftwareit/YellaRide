from app.pickup_optimization.accessibility import (
    RoadAccessInformation,
    PickupAccessibilityEvaluator,
)


def main():

    evaluator = PickupAccessibilityEvaluator()

    scenarios = [
        (
            "Residential road",
            RoadAccessInformation(
                road_type="residential",
                vehicle_access=True,
                stopping_allowed=True,
                is_private=False,
                source="synthetic_demo",
            ),
        ),
        (
            "Designated pickup zone",
            RoadAccessInformation(
                road_type="service",
                vehicle_access=True,
                stopping_allowed=True,
                is_private=False,
                is_designated_pickup=True,
                source="synthetic_demo",
            ),
        ),
        (
            "Motorway",
            RoadAccessInformation(
                road_type="motorway",
                source="synthetic_demo",
            ),
        ),
        (
            "Private road",
            RoadAccessInformation(
                road_type="service",
                is_private=True,
                source="synthetic_demo",
            ),
        ),
        (
            "No stopping zone",
            RoadAccessInformation(
                road_type="primary",
                stopping_allowed=False,
                source="synthetic_demo",
            ),
        ),
        (
            "Unknown road",
            None,
        ),
    ]

    print("\nYellaRide M06 - Accessibility")
    print("Synthetic demonstration")
    print("=" * 50)

    for name, information in scenarios:

        result = evaluator.evaluate_road(
            information
        )

        print(f"\nLocation: {name}")

        print(
            "Accessibility:",
            result.status.value,
        )

        print("Score:", result.score)

        print(
            "Eligible:",
            result.is_eligible,
        )

        print(
            "Reasons:",
            list(result.reasons),
        )

    print("\nAccessibility demonstration completed.")


if __name__ == "__main__":

    main()
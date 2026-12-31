from app.route_optimization.models import Coordinate

from app.pickup_optimization.models import (
    PickupOptimizationRequest,
)

from app.pickup_optimization.validation import (
    PickupLocationValidator,
)


def main():

    validator = PickupLocationValidator()

    print("\nYellaRide M06 - Pickup Validation")
    print("=" * 50)

    for accuracy in [5, 25, 45, 75, 150, None]:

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
            gps_accuracy_meters=accuracy,
            max_walking_distance_meters=150,
        )

        result = validator.validate(request)

        print(f"\nGPS accuracy: {accuracy}")

        print(
            "GPS quality:",
            result.gps_accuracy_level.value,
        )

        print(
            "Optimization allowed:",
            result.optimization_allowed,
        )

        print(
            "Direct distance:",
            result.direct_distance_km,
            "km",
        )

        print(
            "Walking limit:",
            result.effective_walking_limit_meters,
            "m",
        )

        print(
            "Warnings:",
            list(result.warnings),
        )

    print("\nValidation demonstration completed.")


if __name__ == "__main__":

    main()
import asyncio

from app.route_optimization.models import Coordinate

from app.pickup_optimization.models import (
    PickupCandidate,
    PickupCandidateType,
    AccessibilityStatus,
)

from app.pickup_optimization.walking import (
    WalkingRoute,
    PickupWalkingEngine,
)


class DemoWalkingProvider:

    async def get_walking_route(
        self,
        origin,
        destination,
    ):

        return WalkingRoute(
            distance_meters=120,
            duration_seconds=100,
            geometry=[
                origin,
                destination,
            ],
            provider="synthetic_demo",
        )


async def main():

    print("\nYellaRide M06 - Walking Distance")
    print("Synthetic demonstration")
    print("=" * 55)

    passenger = Coordinate(
        17.7200,
        83.3000,
    )

    candidate = PickupCandidate(
        candidate_id="pickup-002",
        location=Coordinate(
            17.7205,
            83.3000,
        ),
        candidate_type=(
            PickupCandidateType.NEARBY_ROAD
        ),
        accessibility=(
            AccessibilityStatus.ACCESSIBLE
        ),
        driver_distance_meters=900,
        driver_eta_seconds=180,
    )

    engine = PickupWalkingEngine(
        DemoWalkingProvider()
    )

    for limit in [150, 100]:

        result = await engine.evaluate_candidate(
            passenger_location=passenger,
            candidate=candidate,
            walking_limit_meters=limit,
        )

        print("\nWalking limit:", limit, "meters")

        print(
            "Walking distance:",
            result.walking_distance_meters,
            "meters",
        )

        print(
            "Walking duration:",
            result.walking_duration_seconds,
            "seconds",
        )

        print(
            "Driver ETA:",
            result.driver_eta_minutes,
            "minutes",
        )

        print(
            "Walking status:",
            result.metadata["walking_status"],
        )

        print(
            "Provider:",
            result.metadata["walking_provider"],
        )

    print("\nWalking demonstration completed.")


if __name__ == "__main__":

    asyncio.run(main())
    
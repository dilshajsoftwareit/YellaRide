import asyncio

from app.route_optimization.models import (
    Coordinate,
    RouteCandidate,
    RouteOptimizationResponse,
)

from app.pickup_optimization.models import (
    PickupCandidate,
    PickupCandidateType,
    PickupOptimizationRequest,
    AccessibilityStatus,
)

from app.pickup_optimization.accessibility import (
    PickupAccessibilityResult,
)

from app.pickup_optimization.routing import (
    PickupRoutingEngine,
)


class DemoRouteService:

    async def optimize(self, request):

        is_original = (
            request.destination.latitude
            == 17.7200
        )

        return RouteOptimizationResponse(
            selected_route=RouteCandidate(
                route_id=(
                    "original-route"
                    if is_original
                    else "alternative-route"
                ),
                distance_meters=(
                    2400 if is_original else 900
                ),
                duration_seconds=(
                    500 if is_original else 200
                ),
                eta_seconds=(
                    480 if is_original else 180
                ),
                provider="synthetic_demo",
                geometry=[
                    request.origin,
                    request.destination,
                ],
            )
        )


async def main():

    print("\nYellaRide M06 - Pickup Routing")
    print("Synthetic demonstration")
    print("=" * 55)

    driver = Coordinate(
        17.6868,
        83.2185,
    )

    passenger = Coordinate(
        17.7200,
        83.3000,
    )

    request = PickupOptimizationRequest(
        driver_id="driver-001",
        driver_location=driver,
        passenger_location=passenger,
        gps_accuracy_meters=15,
    )

    original = PickupCandidate(
        candidate_id="pickup-001",
        location=passenger,
        candidate_type=(
            PickupCandidateType.ORIGINAL
        ),
        accessibility=(
            AccessibilityStatus.ACCESSIBLE
        ),
    )

    alternative = PickupCandidate(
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
    )

    accessibility = PickupAccessibilityResult(
        original_candidate=original,
        eligible_candidates=[
            original,
            alternative,
        ],
    )

    engine = PickupRoutingEngine(
        route_service=DemoRouteService()
    )

    result = await engine.route_candidates(
        request,
        accessibility,
    )

    for candidate in result.routed_candidates:

        print(
            "\nCandidate:",
            candidate.candidate_id,
        )

        print(
            "Type:",
            candidate.candidate_type.value,
        )

        print(
            "Driving distance:",
            candidate.driver_distance_km,
            "km",
        )

        print(
            "Driver ETA:",
            candidate.driver_eta_minutes,
            "minutes",
        )

        print(
            "Provider:",
            candidate.provider,
        )

        print(
            "Routing status:",
            candidate.metadata["routing_status"],
        )

    print("\nTotal routed:", result.total_routed)

    print("Failed:", result.total_failed)

    print(
        "Baseline available:",
        result.baseline_available,
    )

    print("Warnings:", result.warnings)

    print("\nPickup routing demonstration completed.")


if __name__ == "__main__":

    asyncio.run(main())
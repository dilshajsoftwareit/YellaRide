import asyncio

from app.route_optimization.models import Coordinate

from app.pickup_optimization.road_snapping import (
    OSRMRoadSnappingProvider,
)

from app.pickup_optimization.exceptions import (
    PickupOptimizationError,
)


async def main():

    print("\nYellaRide M06 - Road Snapping")
    print("=" * 55)

    passenger_location = Coordinate(
        latitude=17.6868,
        longitude=83.2185,
    )

    provider = OSRMRoadSnappingProvider()

    print(
        "Original latitude:",
        passenger_location.latitude,
    )

    print(
        "Original longitude:",
        passenger_location.longitude,
    )

    try:

        candidates = await provider.find_nearest_roads(
            location=passenger_location,
            number=5,
            radius_meters=150,
        )

    except PickupOptimizationError as exc:

        print("\nProvider error:", exc)

        return 1

    print(
        "\nRoad candidates found:",
        len(candidates),
    )

    for index, candidate in enumerate(
        candidates,
        start=1,
    ):

        print(f"\nCandidate {index}")
        print("-" * 35)

        print(
            "Road:",
            candidate.road_name or "Unnamed road",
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
            "Snap distance:",
            round(candidate.distance_meters, 2),
            "meters",
        )

        print(
            "Provider:",
            candidate.provider,
        )

        print("Pickup accessibility: Unknown")

    if not candidates:

        print(
            "\nNo road points found within search radius."
        )

    print("\nRoad snapping demonstration completed.")

    return 0


if __name__ == "__main__":

    raise SystemExit(asyncio.run(main()))
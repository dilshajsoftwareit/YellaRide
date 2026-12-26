
import asyncio

from app.schemas.eta import (
    ETACoordinate,
    VehicleType,
    TrafficLevel,
)

from app.schemas.pickup_eta import (
    PickupETARequest,
)

from app.services.pickup_eta import (
    PickupETAEngine,
)


async def main():

    pickup_location = ETACoordinate(
        latitude=17.7200,
        longitude=83.3100,
    )

    # Synthetic driver locations.
    drivers = [
        {
            "driver_id": "DRV001",
            "latitude": 17.7100,
            "longitude": 83.3000,
            "vehicle": VehicleType.CAR,
            "traffic": TrafficLevel.HEAVY,
        },
        {
            "driver_id": "DRV002",
            "latitude": 17.7050,
            "longitude": 83.2950,
            "vehicle": VehicleType.CAR,
            "traffic": TrafficLevel.NORMAL,
        },
        {
            "driver_id": "DRV003",
            "latitude": 17.7000,
            "longitude": 83.3000,
            "vehicle": VehicleType.CAR,
            "traffic": TrafficLevel.MODERATE,
        },
        {
            "driver_id": "DRV004",
            "latitude": 17.7150,
            "longitude": 83.2900,
            "vehicle": VehicleType.CAR,
            "traffic": TrafficLevel.SEVERE,
        },
    ]

    engine = PickupETAEngine()

    results = []

    for driver in drivers:

        request = PickupETARequest(
            driver_id=driver["driver_id"],
            driver_location=ETACoordinate(
                latitude=driver["latitude"],
                longitude=driver["longitude"],
            ),
            pickup_location=pickup_location,
            vehicle_type=driver["vehicle"],
            traffic_level=driver["traffic"],
        )

        result = await engine.calculate(
            request
        )

        results.append(result)

    # Demonstration ranking by pickup duration.
    results.sort(
        key=lambda result: (
            result.duration_seconds,
            result.distance_meters,
            result.driver_id,
        )
    )

    print("=" * 85)
    print("YellaRide Pickup ETA Comparison")
    print("=" * 85)

    print(
        f"{'Rank':<7}"
        f"{'Driver':<12}"
        f"{'Vehicle':<12}"
        f"{'Distance':<12}"
        f"{'Traffic':<12}"
        f"{'Pickup ETA':<15}"
        f"{'Provider':<12}"
    )

    print("-" * 85)

    for rank, result in enumerate(
        results,
        start=1,
    ):

        print(
            f"{rank:<7}"
            f"{result.driver_id:<12}"
            f"{result.vehicle_type.value:<12}"
            f"{result.distance_km:<12.2f}"
            f"{result.traffic_level.value:<12}"
            f"{result.duration_minutes:<15.2f}"
            f"{result.provider.value:<12}"
        )

    print("-" * 85)

    if results:

        best_driver = results[0]

        print(
            "Lowest pickup ETA:",
            best_driver.driver_id,
        )

        print(
            "Estimated pickup duration:",
            round(best_driver.duration_minutes, 2),
            "minutes",
        )

    print("\nDistance: kilometers")
    print("Duration: minutes")
    print("Driver locations: synthetic")
    print("Mode: mathematical fallback estimation")
    print("=" * 85)


if __name__ == "__main__":

    asyncio.run(main())

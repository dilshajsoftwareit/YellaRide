
import asyncio

from app.schemas.eta import (
    ETACoordinate,
    ETARequest,
    VehicleType,
)

from app.services.eta_engine import ETAEngine


async def main():

    origin = ETACoordinate(
        latitude=17.6868,
        longitude=83.2185,
    )

    destination = ETACoordinate(
        latitude=17.7200,
        longitude=83.3100,
    )

    engine = ETAEngine()

    print("=" * 65)
    print("YellaRide Vehicle-Specific ETA Comparison")
    print("=" * 65)

    print(
        f"{'Vehicle':<12}"
        f"{'Speed':<15}"
        f"{'Distance':<15}"
        f"{'ETA':<12}"
    )

    print("-" * 65)

    for vehicle in VehicleType:

        request = ETARequest(
            origin=origin,
            destination=destination,
            vehicle_type=vehicle,
        )

        result = await engine.calculate(request)

        speed = (
            engine.vehicle_eta_service
            .get_average_speed(vehicle)
        )

        print(
            f"{vehicle.value:<12}"
            f"{speed:<15.2f}"
            f"{result.distance_km:<15.2f}"
            f"{result.duration_minutes:<12.2f}"
        )

    print("-" * 65)

    print("Distance: kilometers")
    print("Speed: kilometers per hour")
    print("ETA: minutes")
    print("Mode: mathematical fallback estimation")

    print("=" * 65)


if __name__ == "__main__":
    asyncio.run(main())

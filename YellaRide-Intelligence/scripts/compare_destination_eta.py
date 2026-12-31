
import asyncio

from datetime import datetime, timezone

from app.schemas.eta import (
    ETACoordinate,
    VehicleType,
    TrafficLevel,
)

from app.schemas.destination_eta import (
    JourneyStage,
    DestinationETARequest,
)

from app.services.destination_eta import (
    DestinationETAEngine,
)


async def main():

    print("=" * 85)
    print("YellaRide Destination ETA Engine")
    print("=" * 85)

    origin = ETACoordinate(
        latitude=17.6868,
        longitude=83.2185,
    )

    destination = ETACoordinate(
        latitude=17.7500,
        longitude=83.3500,
    )

    departure = datetime.now(timezone.utc)

    engine = DestinationETAEngine()

    # ------------------------------------------------------
    # Vehicle Comparison
    # ------------------------------------------------------

    print("\nVehicle-Specific Destination ETA")
    print("-" * 85)

    print(
        f"{'Vehicle':<12}"
        f"{'Distance':<12}"
        f"{'Base ETA':<12}"
        f"{'Traffic':<12}"
        f"{'Final ETA':<12}"
        f"{'Provider':<12}"
    )

    print("-" * 85)

    for vehicle in VehicleType:

        request = DestinationETARequest(
            trip_id="DEMO001",
            origin=origin,
            destination=destination,
            vehicle_type=vehicle,
            traffic_level=TrafficLevel.HEAVY,
            departure_time=departure,
        )

        result = await engine.calculate(
            request
        )

        print(
            f"{vehicle.value:<12}"
            f"{result.distance_km:<12.2f}"
            f"{result.base_duration_seconds / 60:<12.2f}"
            f"{result.traffic_level.value:<12}"
            f"{result.duration_minutes:<12.2f}"
            f"{result.provider.value:<12}"
        )

    # ------------------------------------------------------
    # Traffic Comparison
    # ------------------------------------------------------

    print("\nTraffic-Based Destination ETA")
    print("-" * 85)

    for traffic in TrafficLevel:

        request = DestinationETARequest(
            origin=origin,
            destination=destination,
            vehicle_type=VehicleType.CAR,
            traffic_level=traffic,
            departure_time=departure,
        )

        result = await engine.calculate(
            request
        )

        print(
            f"{traffic.value:<12}"
            f"ETA: {result.duration_minutes:>8.2f} min"
            f" | Factor: {result.traffic_factor:.2f}"
        )

    # ------------------------------------------------------
    # Active Journey Recalculation
    # ------------------------------------------------------

    print("\nActive Journey ETA Recalculation")
    print("-" * 85)

    locations = [
        (
            "Journey Start",
            origin,
            JourneyStage.PRE_TRIP,
        ),
        (
            "Mid Journey",
            ETACoordinate(
                latitude=17.7200,
                longitude=83.2900,
            ),
            JourneyStage.IN_PROGRESS,
        ),
        (
            "Near Destination",
            ETACoordinate(
                latitude=17.7450,
                longitude=83.3400,
            ),
            JourneyStage.IN_PROGRESS,
        ),
        (
            "Destination Reached",
            destination,
            JourneyStage.IN_PROGRESS,
        ),
    ]

    for label, location, stage in locations:

        request = DestinationETARequest(
            trip_id="DEMO002",
            origin=location,
            destination=destination,
            vehicle_type=VehicleType.CAR,
            journey_stage=stage,
        )

        result = await engine.calculate(
            request
        )

        print(
            f"{label:<24}"
            f"Distance: {result.distance_km:>7.2f} km"
            f" | ETA: {result.duration_minutes:>7.2f} min"
        )

    print("-" * 85)

    print("Distance unit: kilometers")
    print("Duration unit: minutes")
    print("Coordinates: synthetic demonstration")
    print("Mode: mathematical fallback estimation")

    print("=" * 85)


if __name__ == "__main__":

    asyncio.run(main())

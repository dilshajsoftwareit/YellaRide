
import asyncio

from app.schemas.eta import (
    ETACoordinate,
    ETARequest,
    VehicleType,
    TrafficLevel,
)

from app.services.eta_correction import (
    HistoricalETARecord,
    ETACorrectionService,
    CorrectionConfig,
)

from app.services.eta_engine import ETAEngine

async def main():

    print("=" * 75)
    print("YellaRide ETA Correction Engine")
    print("=" * 75)

    # Synthetic historical journey data.
    records = [
        HistoricalETARecord(1200, 1320),
        HistoricalETARecord(1800, 1980),
        HistoricalETARecord(2400, 2640),
        HistoricalETARecord(600, 660),
        HistoricalETARecord(3000, 3300),
    ]

    calibration_service = ETACorrectionService()

    calibration = calibration_service.calibrate(
        records
    )

    print("\nHistorical Calibration")
    print("-" * 75)

    print(
        f"Historical samples: "
        f"{calibration.sample_count}"
    )

    print(
        f"Raw correction factor: "
        f"{calibration.raw_factor:.4f}"
    )

    print(
        f"Bounded correction factor: "
        f"{calibration.correction_factor:.4f}"
    )

    print(
        f"Sufficient data: "
        f"{calibration.sufficient_data}"
    )

    print(
        f"Factor clamped: "
        f"{calibration.was_clamped}"
    )

    # Explicitly enable the demonstration factor.
    correction_service = ETACorrectionService(
        config=CorrectionConfig(
            default_factor=(
                calibration.correction_factor
            )
        )
    )

    engine = ETAEngine(
        correction_service=correction_service
    )

    origin = ETACoordinate(
        latitude=17.6868,
        longitude=83.2185,
    )

    destination = ETACoordinate(
        latitude=17.7200,
        longitude=83.3100,
    )

    print("\nVehicle ETA Comparison")
    print("-" * 75)

    print(
        f"{'Vehicle':<10}"
        f"{'Base ETA':<12}"
        f"{'Traffic ETA':<14}"
        f"{'Corrected':<14}"
        f"{'Factor':<10}"
        f"{'Change':<10}"
    )

    print("-" * 75)

    for vehicle in VehicleType:

        request = ETARequest(
            origin=origin,
            destination=destination,
            vehicle_type=vehicle,
            traffic_level=TrafficLevel.HEAVY,
        )

        result = await engine.calculate(request)

        print(
            f"{vehicle.value:<10}"
            f"{result.base_duration_seconds / 60:<12.2f}"
            f"{result.traffic_adjusted_duration_seconds / 60:<14.2f}"
            f"{result.duration_minutes:<14.2f}"
            f"{result.correction_factor:<10.2f}"
            f"{result.correction_seconds / 60:<10.2f}"
        )

    print("-" * 75)

    print("All durations are in minutes.")
    print("Traffic condition: Heavy")
    print("Calibration data: Synthetic")
    print("Mode: Mathematical fallback estimation")

    print("=" * 75)

if __name__ == "__main__":

    asyncio.run(main())

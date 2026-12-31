
import asyncio

from app.schemas.eta import (
    ETACoordinate,
    VehicleType,
    TrafficLevel,
)

from app.schemas.distance_matrix import (
    MatrixOrigin,
    MatrixDestination,
    DistanceMatrixRequest,
)

from app.services.distance_matrix import (
    DistanceMatrixEngine,
)


async def main():

    print("=" * 80)
    print("YellaRide Distance Matrix Engine")
    print("=" * 80)

    origins = [
        MatrixOrigin(
            origin_id="DRV001",
            location=ETACoordinate(
                latitude=17.7100,
                longitude=83.3000,
            ),
            vehicle_type=VehicleType.CAR,
            traffic_level=TrafficLevel.HEAVY,
        ),
        MatrixOrigin(
            origin_id="DRV002",
            location=ETACoordinate(
                latitude=17.7050,
                longitude=83.2950,
            ),
            vehicle_type=VehicleType.CAR,
            traffic_level=TrafficLevel.NORMAL,
        ),
        MatrixOrigin(
            origin_id="DRV003",
            location=ETACoordinate(
                latitude=17.7000,
                longitude=83.3000,
            ),
            vehicle_type=VehicleType.BIKE,
            traffic_level=TrafficLevel.MODERATE,
        ),
        MatrixOrigin(
            origin_id="DRV004",
            location=ETACoordinate(
                latitude=17.7150,
                longitude=83.2900,
            ),
            vehicle_type=VehicleType.AUTO,
            traffic_level=TrafficLevel.SEVERE,
        ),
    ]

    destinations = [
        MatrixDestination(
            destination_id="PICKUP_A",
            location=ETACoordinate(
                latitude=17.7200,
                longitude=83.3100,
            ),
        ),
        MatrixDestination(
            destination_id="PICKUP_B",
            location=ETACoordinate(
                latitude=17.7300,
                longitude=83.3200,
            ),
        ),
        MatrixDestination(
            destination_id="PICKUP_C",
            location=ETACoordinate(
                latitude=17.7400,
                longitude=83.3300,
            ),
        ),
    ]

    request = DistanceMatrixRequest(
        origins=origins,
        destinations=destinations,
    )

    engine = DistanceMatrixEngine(
        max_concurrency=5
    )

    result = await engine.calculate(request)

    # ------------------------------------------------------
    # Distance Matrix
    # ------------------------------------------------------

    print("\nDISTANCE MATRIX (KM)")
    print("-" * 80)

    header = (
        f"{'Driver':<15}"
        + "".join(
            f"{destination_id:>15}"
            for destination_id
            in result.destination_ids
        )
    )

    print(header)
    print("-" * 80)

    for origin_id, row in zip(
        result.origin_ids,
        result.matrix,
    ):

        values = [
            f"{cell.eta.distance_km:.2f}"
            if cell.eta is not None
            else "N/A"

            for cell in row
        ]

        print(
            f"{origin_id:<15}"
            + "".join(
                f"{value:>15}"
                for value in values
            )
        )

    # ------------------------------------------------------
    # Duration Matrix
    # ------------------------------------------------------

    print("\nDURATION MATRIX (MINUTES)")
    print("-" * 80)
    print(header)
    print("-" * 80)

    for origin_id, row in zip(
        result.origin_ids,
        result.matrix,
    ):

        values = [
            f"{cell.eta.duration_minutes:.2f}"
            if cell.eta is not None
            else "N/A"

            for cell in row
        ]

        print(
            f"{origin_id:<15}"
            + "".join(
                f"{value:>15}"
                for value in values
            )
        )

    # ------------------------------------------------------
    # Lowest ETA Candidate per Destination
    # ------------------------------------------------------

    print("\nLOWEST ETA CANDIDATES")
    print("-" * 80)

    for index, destination_id in enumerate(
        result.destination_ids
    ):

        candidates = [
            row[index]
            for row in result.matrix
            if row[index].eta is not None
        ]

        if not candidates:

            print(
                destination_id,
                "No available estimate",
            )

            continue

        best = min(
            candidates,
            key=lambda cell: (
                cell.eta.duration_seconds,
                cell.eta.distance_meters,
                cell.origin_id,
            ),
        )

        print(
            f"{destination_id:<15}"
            f"{best.origin_id:<15}"
            f"ETA: {best.eta.duration_minutes:.2f} min"
        )

    # ------------------------------------------------------
    # Processing Statistics
    # ------------------------------------------------------

    print("\nPROCESSING STATISTICS")
    print("-" * 80)

    print("Origins:", len(result.origin_ids))

    print(
        "Destinations:",
        len(result.destination_ids),
    )

    print("Total pairs:", result.total_pairs)

    print(
        "Successful pairs:",
        result.successful_pairs,
    )

    print("Failed pairs:", result.failed_pairs)

    print("Estimated pairs:", result.estimated_pairs)

    print("Cached pairs:", result.cached_pairs)

    print(
        "Success rate:",
        f"{result.success_rate:.2f}%",
    )

    print(
        "Processing time:",
        f"{result.processing_time_ms:.2f} ms",
    )

    print("\nMode: mathematical fallback estimation")
    print("Locations: synthetic demonstration")
    print("=" * 80)


if __name__ == "__main__":

    asyncio.run(main())

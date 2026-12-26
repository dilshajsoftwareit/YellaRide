
import asyncio
import time

from datetime import datetime, timezone
from pathlib import Path

from app.schemas.multi_stop import MultiStopETARequest

from app.services.eta_factory import (
    create_production_eta_engine,
)

from app.services.multi_stop_eta import (
    MultiStopETAEngine,
    MultiStopETAError,
)


# ==========================================================
# Project Configuration
# ==========================================================

PROJECT_ROOT = Path(__file__).resolve().parents[1]

REPORT_PATH = (
    PROJECT_ROOT
    / "reports"
    / "live_multi_stop_eta.json"
)


# ==========================================================
# Demo Journey Locations
# ==========================================================

LOCATIONS = [
    {
        "name": "Maddilapalem",
        "latitude": 17.7333,
        "longitude": 83.3194,
    },
    {
        "name": "RTC Complex",
        "latitude": 17.7255,
        "longitude": 83.3068,
    },
    {
        "name": "RK Beach",
        "latitude": 17.7145,
        "longitude": 83.3237,
    },
    {
        "name": "Kailasagiri",
        "latitude": 17.7494,
        "longitude": 83.3425,
    },
]


# ==========================================================
# Live Multi-Stop ETA Verification
# ==========================================================

async def main():

    print("=" * 60)
    print("YELLARIDE LIVE MULTI-STOP ETA")
    print("=" * 60)

    eta_engine = create_production_eta_engine(
        allow_fallback=False
    )

    engine = MultiStopETAEngine(
        eta_engine=eta_engine
    )

    request = MultiStopETARequest(
        waypoints=[
            {
                "latitude": location["latitude"],
                "longitude": location["longitude"],
            }
            for location in LOCATIONS
        ],
        vehicle_type="car",
        traffic_level="normal",
        stop_duration_seconds=180,
        departure_time=datetime.now(timezone.utc),
    )

    started = time.perf_counter()

    try:

        result = await engine.calculate(request)

    except MultiStopETAError as exc:

        print("\n[FAIL] Multi-Stop ETA calculation")
        print("Error:", exc)

        return 1

    processing_time_ms = (
        time.perf_counter() - started
    ) * 1000

    # ------------------------------------------------------
    # Display Individual Journey Legs
    # ------------------------------------------------------

    for index, leg in enumerate(result.legs):

        print("\n" + "-" * 60)

        print(
            f"LEG {index + 1}: "
            f"{LOCATIONS[index]['name']} -> "
            f"{LOCATIONS[index + 1]['name']}"
        )

        print(
            f"Distance: "
            f"{leg.distance_meters / 1000:.2f} km"
        )

        print(
            f"Travel duration: "
            f"{leg.duration_seconds / 60:.2f} minutes"
        )

        print(
            f"Waiting duration: "
            f"{leg.stop_duration_seconds / 60:.2f} minutes"
        )

        print(
            "Provider:",
            leg.provider.value,
        )

        print(
            "Estimated:",
            leg.is_estimated,
        )

        print(
            "Cached:",
            leg.cached,
        )

        print(
            "Arrival UTC:",
            leg.estimated_arrival_time.isoformat(),
        )

    # ------------------------------------------------------
    # Final Journey Summary
    # ------------------------------------------------------

    print("\n" + "=" * 60)
    print("FINAL JOURNEY SUMMARY")
    print("=" * 60)

    print("Total legs:", result.total_legs)

    print("Total stops:", result.total_stops)

    print(
        f"Total distance: "
        f"{result.total_distance_km:.2f} km"
    )

    print(
        f"Travel duration: "
        f"{result.total_travel_duration_seconds / 60:.2f} minutes"
    )

    print(
        f"Waiting duration: "
        f"{result.total_stop_duration_seconds / 60:.2f} minutes"
    )

    print(
        f"Total ETA: "
        f"{result.total_duration_minutes:.2f} minutes"
    )

    print(
        "Departure UTC:",
        result.departure_time.isoformat(),
    )

    print(
        "Final arrival UTC:",
        result.estimated_arrival_time.isoformat(),
    )

    print(
        f"Processing time: "
        f"{processing_time_ms:.2f} ms"
    )

    # ------------------------------------------------------
    # Generate JSON Report
    # ------------------------------------------------------

    REPORT_PATH.parent.mkdir(
        parents=True,
        exist_ok=True,
    )

    REPORT_PATH.write_text(
        result.model_dump_json(indent=4),
        encoding="utf-8",
    )

    print("\nReport generated:", REPORT_PATH)

    print("\n[PASS] LIVE MULTI-STOP ETA COMPLETED")

    return 0


if __name__ == "__main__":

    raise SystemExit(
        asyncio.run(main())
    )

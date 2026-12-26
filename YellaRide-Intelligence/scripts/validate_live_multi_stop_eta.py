
import json
import math

from datetime import datetime
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[1]

REPORT_PATH = (
    PROJECT_ROOT
    / "reports"
    / "live_multi_stop_eta.json"
)


def validate(condition, message):

    if not condition:

        raise AssertionError(message)

    print(f"[PASS] {message}")


def main():

    print("=" * 60)
    print("LIVE MULTI-STOP ETA VALIDATION")
    print("=" * 60)

    # ------------------------------------------------------
    # Validate Report Availability
    # ------------------------------------------------------

    if not REPORT_PATH.exists():

        print("[FAIL] JSON report does not exist")

        print(
            "Run: python -m scripts.demo_live_multi_stop_eta"
        )

        return 1

    if REPORT_PATH.stat().st_size == 0:

        print("[FAIL] JSON report is empty")

        return 1

    try:

        data = json.loads(
            REPORT_PATH.read_text(
                encoding="utf-8"
            )
        )

    except json.JSONDecodeError:

        print("[FAIL] Invalid JSON report")

        return 1

    print("[PASS] JSON report loaded")

    # ------------------------------------------------------
    # Validate Journey Calculations
    # ------------------------------------------------------

    try:

        legs = data["legs"]

        validate(
            len(legs) == 3,
            "Route leg count",
        )

        validate(
            data["total_legs"] == len(legs),
            "Total legs metadata",
        )

        validate(
            data["total_stops"] == 2,
            "Intermediate stop count",
        )

        validate(
            math.isclose(
                data["total_distance_meters"],
                sum(
                    leg["distance_meters"]
                    for leg in legs
                ),
                abs_tol=0.01,
            ),
            "Total road distance",
        )

        validate(
            math.isclose(
                data["total_travel_duration_seconds"],
                sum(
                    leg["duration_seconds"]
                    for leg in legs
                ),
                abs_tol=0.01,
            ),
            "Total travel duration",
        )

        validate(
            data["total_stop_duration_seconds"] == 360,
            "Total waiting duration",
        )

        validate(
            sum(
                leg["stop_duration_seconds"]
                for leg in legs
            ) == 360,
            "Individual stop durations",
        )

        validate(
            math.isclose(
                data["total_duration_seconds"],
                data["total_travel_duration_seconds"]
                + data["total_stop_duration_seconds"],
                abs_tol=0.01,
            ),
            "Final ETA calculation",
        )

        validate(
            all(
                leg["provider"] in ("osrm", "ors")
                for leg in legs
            ),
            "Routing provider validation",
        )

        validate(
            all(
                leg["distance_meters"] > 0
                and leg["duration_seconds"] > 0
                for leg in legs
            ),
            "Positive road distance and duration",
        )

        validate(
            legs[-1]["stop_duration_seconds"] == 0,
            "Final destination waiting validation",
        )

        departure = datetime.fromisoformat(
            data["departure_time"].replace(
                "Z", "+00:00"
            )
        )

        arrival = datetime.fromisoformat(
            data["estimated_arrival_time"].replace(
                "Z", "+00:00"
            )
        )

        elapsed = (
            arrival - departure
        ).total_seconds()

        validate(
            math.isclose(
                elapsed,
                data["total_duration_seconds"],
                abs_tol=0.01,
            ),
            "Final arrival timestamp",
        )

    except (
        AssertionError,
        KeyError,
        TypeError,
        ValueError,
    ) as exc:

        print("[FAIL]", exc)

        return 1

    print("\n" + "=" * 60)
    print("ALL 13 VALIDATION CHECKS PASSED")
    print("=" * 60)

    return 0


if __name__ == "__main__":

    raise SystemExit(main())

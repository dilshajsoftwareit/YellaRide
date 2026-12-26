
import argparse
import asyncio
import json
import os
import subprocess
import sys
import time

from datetime import datetime, timezone
from pathlib import Path


# ==========================================================
# Project Configuration
# ==========================================================

PROJECT_ROOT = Path(__file__).resolve().parents[1]

REPORT_PATH = (
    PROJECT_ROOT
    / "reports"
    / "provider_fallback_verification.json"
)

UNAVAILABLE_URL = "http://127.0.0.1:1"


# ==========================================================
# Test Coordinates
# ==========================================================

ORIGIN = {
    "latitude": 17.7333,
    "longitude": 83.3194,
}

DESTINATION = {
    "latitude": 17.7145,
    "longitude": 83.3237,
}


# ==========================================================
# Test Scenarios
# ==========================================================

SCENARIOS = [
    {
        "name": "primary_available",
        "description": "OSRM primary routing",
        "disable_osrm": False,
        "disable_ors": False,
        "allow_fallback": False,
        "expected_provider": "osrm",
    },
    {
        "name": "primary_unavailable",
        "description": "OSRM failure - ORS fallback",
        "disable_osrm": True,
        "disable_ors": False,
        "allow_fallback": False,
        "expected_provider": "ors",
    },
    {
        "name": "both_unavailable_strict",
        "description": "Both providers fail - strict mode",
        "disable_osrm": True,
        "disable_ors": True,
        "allow_fallback": False,
        "expected_provider": "error",
    },
    {
        "name": "both_unavailable_estimated",
        "description": "Both providers fail - estimated mode",
        "disable_osrm": True,
        "disable_ors": True,
        "allow_fallback": True,
        "expected_provider": "fallback",
    },
]


# ==========================================================
# Child Process ETA Calculation
# ==========================================================

async def calculate_eta(allow_fallback):

    # Import application modules only after the child
    # process receives its environment configuration.

    from app.core.config import settings

    from app.schemas.eta import ETARequest

    from app.services.eta_factory import (
        create_production_eta_engine,
    )

    from app.services.eta_engine import (
        ETAUnavailableError,
    )

    engine = create_production_eta_engine(
        allow_fallback=allow_fallback
    )

    request = ETARequest(
        origin=ORIGIN,
        destination=DESTINATION,
        vehicle_type="car",
        traffic_level="normal",
        departure_time=datetime.now(timezone.utc),
    )

    started = time.perf_counter()

    try:

        result = await engine.calculate(request)

        output = {
            "status": "success",
            "provider": result.provider.value,
            "distance_meters": result.distance_meters,
            "distance_km": result.distance_km,
            "duration_seconds": result.duration_seconds,
            "duration_minutes": result.duration_minutes,
            "is_estimated": result.is_estimated,
            "cached": result.cached,
            "allow_fallback": allow_fallback,
        }

    except ETAUnavailableError as exc:

        output = {
            "status": "controlled_error",
            "provider": "error",
            "error_type": type(exc).__name__,
            "allow_fallback": allow_fallback,
        }

    output["processing_time_ms"] = round(
        (time.perf_counter() - started) * 1000,
        2,
    )

    output["configuration"] = {
        "primary_provider": settings.PRIMARY_PROVIDER,
        "fallback_provider": settings.FALLBACK_PROVIDER,
        "osrm_disabled": (
            settings.OSRM_BASE_URL.rstrip("/")
            == UNAVAILABLE_URL
        ),
        "ors_disabled": (
            settings.ORS_BASE_URL.rstrip("/")
            == UNAVAILABLE_URL
        ),
    }

    print(
        "FALLBACK_RESULT=" + json.dumps(output)
    )

    return 0


# ==========================================================
# Validate Scenario Response
# ==========================================================

def validate_result(scenario, result):

    expected = scenario["expected_provider"]

    if result.get("provider") != expected:

        return False, (
            f"Expected {expected}, "
            f"received {result.get('provider')}"
        )

    configuration = result.get(
        "configuration", {}
    )

    if configuration.get("primary_provider") != "osrm":

        return False, "Incorrect primary provider"

    if configuration.get("fallback_provider") != "ors":

        return False, "Incorrect fallback provider"

    if (
        configuration.get("osrm_disabled")
        != scenario["disable_osrm"]
    ):

        return False, "OSRM override not applied"

    if (
        configuration.get("ors_disabled")
        != scenario["disable_ors"]
    ):

        return False, "ORS override not applied"

    if expected == "error":

        if result.get("status") != "controlled_error":

            return False, "Controlled error not received"

        if result.get("error_type") != "ETAUnavailableError":

            return False, "Incorrect exception type"

        return True, "Controlled ETA error verified"

    if result.get("status") != "success":

        return False, "ETA calculation failed"

    if result.get("distance_meters", 0) <= 0:

        return False, "Invalid road distance"

    if result.get("duration_seconds", 0) <= 0:

        return False, "Invalid ETA duration"

    if expected == "fallback":

        if result.get("is_estimated") is not True:

            return False, "Estimated flag missing"

    return True, "Expected provider response verified"


# ==========================================================
# Execute Isolated Test Scenario
# ==========================================================

def run_scenario(scenario):

    print("\n" + "=" * 60)

    print("SCENARIO:", scenario["description"])

    print("=" * 60)

    environment = os.environ.copy()

    environment["PRIMARY_PROVIDER"] = "osrm"

    environment["FALLBACK_PROVIDER"] = "ors"

    environment["REQUEST_TIMEOUT"] = "5"

    if scenario["disable_osrm"]:

        environment["OSRM_BASE_URL"] = (
            UNAVAILABLE_URL
        )

    if scenario["disable_ors"]:

        environment["ORS_BASE_URL"] = (
            UNAVAILABLE_URL
        )

    command = [
        sys.executable,
        "-m",
        "scripts.verify_provider_fallback",
        "--worker",
    ]

    if scenario["allow_fallback"]:

        command.append("--allow-fallback")

    started = time.perf_counter()

    try:

        process = subprocess.run(
            command,
            cwd=PROJECT_ROOT,
            env=environment,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=90,
        )

    except subprocess.TimeoutExpired:

        print("[FAIL] Scenario timed out")

        return {
            "scenario": scenario["name"],
            "status": "failed",
            "reason": "Scenario timed out",
        }

    elapsed_ms = round(
        (time.perf_counter() - started) * 1000,
        2,
    )

    if process.stderr:

        print(process.stderr.strip())

    if process.returncode != 0:

        print("[FAIL] Child process execution failed")

        return {
            "scenario": scenario["name"],
            "status": "failed",
            "reason": "Child process failed",
            "returncode": process.returncode,
        }

    result = None

    for line in process.stdout.splitlines():

        if line.startswith("FALLBACK_RESULT="):

            try:

                result = json.loads(
                    line.split("=", 1)[1]
                )

            except json.JSONDecodeError:

                break

        else:

            print(line)

    if result is None:

        print("[FAIL] No valid scenario result")

        return {
            "scenario": scenario["name"],
            "status": "failed",
            "reason": "Missing scenario result",
        }

    passed, message = validate_result(
        scenario,
        result,
    )

    print(
        "Expected provider:",
        scenario["expected_provider"],
    )

    print(
        "Actual provider:",
        result.get("provider"),
    )

    print(
        "Processing time:",
        result.get("processing_time_ms"),
        "ms",
    )

    print(
        "Total execution time:",
        elapsed_ms,
        "ms",
    )

    if passed:

        print("[PASS]", message)

    else:

        print("[FAIL]", message)

    return {
        "scenario": scenario["name"],
        "description": scenario["description"],
        "status": "passed" if passed else "failed",
        "expected_provider": scenario["expected_provider"],
        "actual_provider": result.get("provider"),
        "message": message,
        "execution_time_ms": elapsed_ms,
        "result": result,
    }


# ==========================================================
# Main Verification Controller
# ==========================================================

def main():

    parser = argparse.ArgumentParser()

    parser.add_argument(
        "--worker",
        action="store_true",
    )

    parser.add_argument(
        "--allow-fallback",
        action="store_true",
    )

    parser.add_argument(
        "--scenario",
        choices=[
            "all",
            "primary_available",
            "primary_unavailable",
            "both_unavailable_strict",
            "both_unavailable_estimated",
        ],
        default="all",
    )

    args = parser.parse_args()

    if args.worker:

        return asyncio.run(
            calculate_eta(args.allow_fallback)
        )

    print("=" * 60)

    print("YELLARIDE PROVIDER FALLBACK VERIFICATION")

    print("=" * 60)

    selected_scenarios = [
        scenario
        for scenario in SCENARIOS
        if args.scenario == "all"
        or scenario["name"] == args.scenario
    ]

    results = []

    for scenario in selected_scenarios:

        results.append(
            run_scenario(scenario)
        )

    passed = sum(
        result["status"] == "passed"
        for result in results
    )

    failed = len(results) - passed

    report = {
        "generated_at": datetime.now(
            timezone.utc
        ).isoformat(),
        "total_scenarios": len(results),
        "passed": passed,
        "failed": failed,
        "success_rate": round(
            passed / len(results) * 100,
            2,
        ),
        "scenarios": results,
    }

    REPORT_PATH.parent.mkdir(
        parents=True,
        exist_ok=True,
    )

    REPORT_PATH.write_text(
        json.dumps(report, indent=4),
        encoding="utf-8",
    )

    print("\n" + "=" * 60)

    print("FINAL VERIFICATION SUMMARY")

    print("=" * 60)

    print("Total scenarios:", len(results))

    print("Passed:", passed)

    print("Failed:", failed)

    print(
        "Success rate:",
        report["success_rate"],
        "%",
    )

    print("\nReport:", REPORT_PATH)

    if failed == 0:

        print("\nPROVIDER FALLBACK VERIFICATION PASSED")

        return 0

    print("\nPROVIDER FALLBACK VERIFICATION FAILED")

    return 1


if __name__ == "__main__":

    raise SystemExit(main())

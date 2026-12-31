import argparse
import json
import os
import shutil
import subprocess
import sys

import xml.etree.ElementTree as ET

from datetime import datetime, timezone
from pathlib import Path


# ==========================================================
# Configuration
# ==========================================================

ROOT = Path(__file__).resolve().parents[1]

REPORTS = ROOT / "reports"

SUMMARY_FILE = (
    REPORTS / "m04_completion_report.json"
)

SCENARIOS = (
    "distance",
    "calculate",
    "pickup",
    "destination",
    "matrix",
    "multi-stop",
    "fallback",
)

ETA_PATHS = [

    f"/api/v1/eta/{name}"

    for name in SCENARIOS

    if name != "fallback"

]


class GateError(Exception):

    pass


# ==========================================================
# Execute Existing Python Modules
# ==========================================================

def run_python(
    module,
    *arguments,
    markers=(),
):

    command = [

        sys.executable,

        "-m",

        module,

        *map(str, arguments),

    ]

    print(
        "\nRunning:",
        " ".join(command),
        flush=True,
    )

    completed = subprocess.run(

        command,

        cwd=ROOT,

        env={
            **os.environ,
            "PYTHONIOENCODING": "utf-8",
        },

        capture_output=bool(markers),

        text=True,

        encoding="utf-8",

        errors="replace",

        timeout=900,

        check=False,

    )

    if completed.returncode != 0:

        raise GateError(

            f"{module} exited with code "
            f"{completed.returncode}. "

            "Run it separately to investigate "
            "the failure."

        )

    if markers:

        output = (

            (completed.stdout or "")

            + (completed.stderr or "")

        )

        for marker in markers:

            if marker not in output:

                raise GateError(

                    f"{module}: missing confirmation: "
                    f"{marker}"

                )

            print(marker)


# ==========================================================
# API Contract Verification
# ==========================================================

def verify_api_contract():

    from app.main import app

    schema = app.openapi()

    paths = schema["paths"]

    for path in ETA_PATHS:

        operation = paths.get(
            path,
            {},
        ).get("post")

        if operation is None:

            raise GateError(
                f"Missing POST {path}"
            )

        if "200" not in operation.get(
            "responses",
            {},
        ):

            raise GateError(
                f"Missing HTTP 200 response "
                f"schema: {path}"
            )

        if "requestBody" not in operation:

            raise GateError(
                f"Missing request body schema: {path}"
            )

    if "/internal/eta/metrics" in paths:

        raise GateError(

            "Internal metrics endpoint appears "
            "in public OpenAPI"

        )

    openapi_file = REPORTS / "m04_openapi.json"

    openapi_file.write_text(

        json.dumps(
            schema,
            indent=2,
        ),

        encoding="utf-8",

    )

    return {

        "eta_endpoints": len(ETA_PATHS),

        "openapi_export": (
            "reports/m04_openapi.json"
        ),

    }


# ==========================================================
# Complete Regression Verification
# ==========================================================

def verify_regression():

    report_path = (
        REPORTS
        / "m04_acceptance_regression.xml"
    )

    # Remove only the previous generated
    # Step 110 regression report.

    if report_path.exists():

        report_path.unlink()

    run_python(

        "pytest",

        "-v",

        "--tb=short",

        f"--junitxml={report_path}",

    )

    root = ET.parse(
        report_path
    ).getroot()

    suites = (

        [root]

        if root.tag == "testsuite"

        else root.findall("testsuite")

    )

    totals = {

        key: sum(

            int(suite.get(key, "0"))

            for suite in suites

        )

        for key in (

            "tests",

            "failures",

            "errors",

            "skipped",

        )

    }

    if (

        totals["tests"] == 0

        or any(

            totals[key]

            for key in (
                "failures",
                "errors",
                "skipped",
            )

        )

    ):

        print(
            "Regression totals:",
            totals,
        )

        raise GateError(

            "No tests, failed tests, errors or "
            "skipped tests require review"

        )

    return totals


# ==========================================================
# Final Performance Verification
# ==========================================================

def verify_performance():

    baseline_path = (
        REPORTS / "eta_api_baseline.json"
    )

    if not baseline_path.exists():

        raise GateError(

            "Original pre-optimization "
            "baseline is missing"

        )

    baseline = json.loads(

        baseline_path.read_text(
            encoding="utf-8"
        )

    )

    if (

        baseline["label"] != "baseline"

        or baseline["mode"]
        != "in-process simulated routing"

    ):

        raise GateError(

            "Invalid baseline label or benchmark mode"

        )

    requests = baseline[
        "requests_per_scenario"
    ]

    concurrency = baseline["concurrency"]

    delay = baseline["delay_ms"]

    expected = {

        (name, level)

        for name in SCENARIOS

        for level in concurrency

    }

    actual = {

        (
            row["scenario"],
            row["concurrency"],
        )

        for row in baseline["results"]

    }

    if expected != actual or not actual:

        raise GateError(

            "Baseline must contain all seven "
            "benchmark scenarios"

        )

    # Preserve existing Step 108 reports.

    stamp = datetime.now(
        timezone.utc
    ).strftime(
        "%Y%m%dT%H%M%S%fZ"
    )

    archive = (

        REPORTS

        / "m04_archive"

        / stamp

    )

    archive.mkdir(
        parents=True,
        exist_ok=True,
    )

    for filename in (

        "eta_api_optimized.json",

        "eta_api_performance_comparison.json",

        "live_routing_verification.json",

    ):

        path = REPORTS / filename

        if path.exists():

            shutil.copy2(
                path,
                archive / filename,
            )

    # Run the final implementation using
    # the original baseline configuration.

    run_python(

        "scripts.benchmark_eta_api",

        "--label",

        "optimized",

        "--requests",

        requests,

        "--concurrency",

        *concurrency,

        "--delay-ms",

        delay,

    )

    run_python(
        "scripts.compare_eta_performance"
    )

    comparison_path = (

        REPORTS

        / "eta_api_performance_comparison.json"

    )

    comparison = json.loads(

        comparison_path.read_text(
            encoding="utf-8"
        )

    )

    if comparison.get(
        "validation_passed"
    ) is not True:

        raise GateError(
            "Performance validation did not pass"
        )

    return comparison["summary"]


# ==========================================================
# Live Routing Verification
# ==========================================================

def verify_live_routing():

    run_python(

        "scripts.verify_live_routing",

        "--provider",

        "all",

        markers=(

            "[PASS] OSRM",

            "[PASS] ORS",

            "[PASS] Production ETA pipeline",

            "LIVE VERIFICATION PASSED",

        ),

    )

    return {

        "osrm": "PASS",

        "ors": "PASS",

        "production_eta": "PASS",

    }


# ==========================================================
# Live Monitoring Verification
# ==========================================================

def verify_live_monitoring():

    run_python(

        "scripts.verify_eta_monitoring",

        markers=(

            "[PASS] Live ETA request",

            "[PASS] Request ID tracking",

            "[PASS] Returned provider tracking",

            "MONITORING VERIFICATION PASSED",

        ),

    )

    return {

        "live_eta": "PASS",

        "monitoring": "PASS",

    }


# ==========================================================
# Main Execution
# ==========================================================

def main():

    parser = argparse.ArgumentParser()

    parser.add_argument(

        "--live",

        action="store_true",

        help=(
            "Also run limited live routing "
            "and monitoring verification"
        ),

    )

    args = parser.parse_args()

    REPORTS.mkdir(
        parents=True,
        exist_ok=True,
    )

    print("=" * 65)

    print("YELLARIDE M04 FINAL ACCEPTANCE VERIFICATION")

    print("=" * 65)

    steps = [

        (
            "api_contract",
            verify_api_contract,
        ),

        (
            "regression",
            verify_regression,
        ),

        (
            "performance",
            verify_performance,
        ),

        (
            "live_routing",
            verify_live_routing,
        ),

        (
            "live_monitoring",
            verify_live_monitoring,
        ),

    ]

    results = {

        name: {"status": "NOT_RUN"}

        for name, _ in steps

    }

    failed = False

    for name, action in steps:

        if (

            name.startswith("live_")

            and not args.live

        ):

            continue

        try:

            results[name] = {

                "status": "PASS",

                "details": action(),

            }

            print(f"[PASS] {name}")

        except Exception as error:

            message = (

                str(error)

                if isinstance(
                    error,
                    GateError,
                )

                else type(error).__name__

            )

            results[name] = {

                "status": "FAIL",

                "error": message,

            }

            print(
                f"[FAIL] {name}: {message}"
            )

            failed = True

            break

    status = (

        "FAILED"

        if failed

        else "LOCAL_INTEGRATION_PASSED"

        if args.live

        else "OFFLINE_PASSED_LIVE_PENDING"

    )

    report = {

        "generated_at": datetime.now(
            timezone.utc
        ).isoformat(),

        "module": "M04",

        "step": "110",

        "status": status,

        "production_deployment_approved": False,

        "checks": results,

    }

    SUMMARY_FILE.write_text(

        json.dumps(
            report,
            indent=2,
        ),

        encoding="utf-8",

    )

    print("\n" + "=" * 65)

    print("FINAL STATUS:", status)

    print("Report:", SUMMARY_FILE)

    return 1 if failed else 0


if __name__ == "__main__":

    raise SystemExit(main())

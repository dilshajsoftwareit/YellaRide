
import json
import math
import xml.etree.ElementTree as ET

from datetime import datetime, timezone
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[1]

REPORTS_DIR = PROJECT_ROOT / "reports"

DOCS_DIR = PROJECT_ROOT / "docs"

JSON_REPORT = (
    REPORTS_DIR / "m04_final_regression_report.json"
)

MARKDOWN_REPORT = (
    DOCS_DIR / "Modules" / "M04" / "M04_REGRESSION_RESULTS.md"
)


# ==========================================================
# Read JSON Reports
# ==========================================================

def read_json(filename):

    path = REPORTS_DIR / filename

    if not path.is_file():

        raise FileNotFoundError(
            f"Missing report: {filename}"
        )

    if path.stat().st_size == 0:

        raise ValueError(
            f"Empty report: {filename}"
        )

    return json.loads(
        path.read_text(encoding="utf-8")
    )


# ==========================================================
# Read Pytest XML Results
# ==========================================================

def read_test_results(filename):

    path = REPORTS_DIR / filename

    if not path.is_file():

        raise FileNotFoundError(
            f"Missing test report: {filename}"
        )

    root = ET.parse(path).getroot()

    cases = list(root.iter("testcase"))

    total = len(cases)

    failures = sum(
        case.find("failure") is not None
        for case in cases
    )

    errors = sum(
        case.find("error") is not None
        for case in cases
    )

    skipped = sum(
        case.find("skipped") is not None
        for case in cases
    )

    passed = sum(
        case.find("failure") is None
        and case.find("error") is None
        and case.find("skipped") is None
        for case in cases
    )

    duration = sum(
        float(case.get("time", "0"))
        for case in cases
    )

    return {
        "total": total,
        "passed": passed,
        "failed": failures,
        "errors": errors,
        "skipped": skipped,
        "duration_seconds": round(duration, 3),
        "success_rate": round(
            passed / total * 100, 2
        ) if total else 0.0,
        "status": (
            "passed"
            if total > 0 and passed == total
            else "failed"
        ),
    }


# ==========================================================
# Read Coverage Results
# ==========================================================

def read_coverage(filename):

    data = read_json(filename)

    totals = data["totals"]

    return {
        "total_statements": totals["num_statements"],
        "covered_statements": totals["covered_lines"],
        "missing_statements": totals["missing_lines"],
        "coverage_percent": round(
            totals["percent_covered"], 2
        ),
    }


# ==========================================================
# Validate Provider Fallback
# ==========================================================

def read_fallback_results():

    data = read_json(
        "provider_fallback_verification.json"
    )

    scenarios = data["scenarios"]

    expected = {
        "primary_available": "osrm",
        "primary_unavailable": "ors",
        "both_unavailable_strict": "error",
        "both_unavailable_estimated": "fallback",
    }

    verified = {
        scenario["scenario"]: scenario["actual_provider"]
        for scenario in scenarios
        if scenario.get("status") == "passed"
    }

    passed = (
        len(scenarios) == 4
        and data["passed"] == 4
        and data["failed"] == 0
        and verified == expected
    )

    return {
        "total_scenarios": len(scenarios),
        "passed": data["passed"],
        "failed": data["failed"],
        "success_rate": data["success_rate"],
        "status": "passed" if passed else "failed",
        "scenarios": scenarios,
    }


# ==========================================================
# Validate Multi-Stop Results
# ==========================================================

def read_multi_stop_results():

    data = read_json(
        "live_multi_stop_eta.json"
    )

    legs = data["legs"]

    travel = sum(
        leg["duration_seconds"]
        for leg in legs
    )

    distance = sum(
        leg["distance_meters"]
        for leg in legs
    )

    waiting = sum(
        leg["stop_duration_seconds"]
        for leg in legs
    )

    passed = (
        len(legs) == 3
        and data["total_legs"] == 3
        and data["total_stops"] == 2
        and waiting == 360
        and data["total_stop_duration_seconds"] == 360
        and legs[-1]["stop_duration_seconds"] == 0
        and math.isclose(
            data["total_distance_meters"],
            distance,
            abs_tol=0.01,
        )
        and math.isclose(
            data["total_travel_duration_seconds"],
            travel,
            abs_tol=0.01,
        )
        and math.isclose(
            data["total_duration_seconds"],
            travel + waiting,
            abs_tol=0.01,
        )
        and all(
            leg["provider"] in ("osrm", "ors")
            and leg["distance_meters"] > 0
            and leg["duration_seconds"] > 0
            for leg in legs
        )
    )

    return {
        "total_legs": len(legs),
        "total_stops": data["total_stops"],
        "distance_km": data["total_distance_km"],
        "travel_duration_minutes": round(
            travel / 60, 2
        ),
        "waiting_duration_minutes": round(
            waiting / 60, 2
        ),
        "total_eta_minutes": data[
            "total_duration_minutes"
        ],
        "providers": sorted({
            leg["provider"] for leg in legs
        }),
        "status": "passed" if passed else "failed",
    }


# ==========================================================
# Generate Markdown Documentation
# ==========================================================

def generate_markdown(report):

    targeted = report["targeted_tests"]

    full = report["full_regression"]

    routing_cov = report["production_routing_coverage"]

    full_cov = report["application_coverage"]

    fallback = report["provider_fallback"]

    multi_stop = report["multi_stop_eta"]

    lines = [
        "# M04 Final Regression Results",
        "",
        "## Project Information",
        "",
        "- Project: YellaRide Intelligence Layer",
        "- Scope: ETA and Route Optimization",
        "- Step: 106.9",
        f"- Generated UTC: {report['generated_at']}",
        f"- Overall status: {report['status'].upper()}",
        "",
        "## Automated Test Results",
        "",
        "| Suite | Total | Passed | Failed | Errors | Skipped |",
        "|---|---:|---:|---:|---:|---:|",
        (
            f"| Targeted regression | {targeted['total']} "
            f"| {targeted['passed']} "
            f"| {targeted['failed']} "
            f"| {targeted['errors']} "
            f"| {targeted['skipped']} |"
        ),
        (
            f"| Full regression | {full['total']} "
            f"| {full['passed']} "
            f"| {full['failed']} "
            f"| {full['errors']} "
            f"| {full['skipped']} |"
        ),
        "",
        "## Code Coverage",
        "",
        "| Component | Coverage | Missing statements |",
        "|---|---:|---:|",
        (
            f"| Production routing "
            f"| {routing_cov['coverage_percent']}% "
            f"| {routing_cov['missing_statements']} |"
        ),
        (
            f"| Complete application "
            f"| {full_cov['coverage_percent']}% "
            f"| {full_cov['missing_statements']} |"
        ),
        "",
        "## Provider Fallback Verification",
        "",
        f"- Total scenarios: {fallback['total_scenarios']}",
        f"- Passed: {fallback['passed']}",
        f"- Failed: {fallback['failed']}",
        f"- Success rate: {fallback['success_rate']}%",
        "",
        "| Scenario | Expected | Actual | Status |",
        "|---|---|---|---|",
    ]

    for scenario in fallback["scenarios"]:

        lines.append(
            f"| {scenario['scenario']} "
            f"| {scenario.get('expected_provider', 'N/A')} "
            f"| {scenario.get('actual_provider', 'N/A')} "
            f"| {scenario['status']} |"
        )

    lines.extend([
        "",
        "## Live Multi-Stop ETA",
        "",
        f"- Total legs: {multi_stop['total_legs']}",
        f"- Intermediate stops: {multi_stop['total_stops']}",
        f"- Distance: {multi_stop['distance_km']} km",
        (
            f"- Travel duration: "
            f"{multi_stop['travel_duration_minutes']} min"
        ),
        (
            f"- Waiting duration: "
            f"{multi_stop['waiting_duration_minutes']} min"
        ),
        f"- Total ETA: {multi_stop['total_eta_minutes']} min",
        (
            f"- Providers: "
            f"{', '.join(multi_stop['providers'])}"
        ),
        f"- Status: {multi_stop['status']}",
        "",
        "## Known Limitations",
        "",
        "- Public routing endpoints have external dependencies.",
        "- Provider travel times are not guaranteed live traffic.",
        "- Estimated fallback is approximate.",
        "- Multi-stop calculations preserve waypoint order.",
        "- Coverage does not guarantee absence of defects.",
        "- Performance testing is scheduled separately.",
        "",
        "## Conclusion",
        "",
        (
            "All consolidated automated checks passed."
            if report["status"] == "passed"
            else "One or more consolidated checks failed."
        ),
        "",
        (
            "Independent live provider verification and "
            "coverage review are required before Git sign-off."
        ),
        "",
    ])

    DOCS_DIR.mkdir(
        parents=True,
        exist_ok=True,
    )

    MARKDOWN_REPORT.write_text(
        "\n".join(lines),
        encoding="utf-8",
    )


# ==========================================================
# Main Report Generator
# ==========================================================

def main():

    print("=" * 60)
    print("YELLARIDE M04 FINAL REGRESSION REPORT")
    print("=" * 60)

    try:

        report = {
            "generated_at": datetime.now(
                timezone.utc
            ).isoformat(),

            "module": "M04",

            "step": "106.9",

            "targeted_tests": read_test_results(
                "production_routing_tests.xml"
            ),

            "full_regression": read_test_results(
                "full_regression_tests.xml"
            ),

            "production_routing_coverage": read_coverage(
                "production_routing_coverage.json"
            ),

            "application_coverage": read_coverage(
                "full_coverage.json"
            ),

            "provider_fallback": read_fallback_results(),

            "multi_stop_eta": read_multi_stop_results(),
        }

    except (
        FileNotFoundError,
        ValueError,
        KeyError,
        TypeError,
        ET.ParseError,
    ) as exc:

        print("[FAIL]", exc)

        print(
            "Generate the required reports "
            "before running this script."
        )

        return 1

    required_checks = [
        "targeted_tests",
        "full_regression",
        "provider_fallback",
        "multi_stop_eta",
    ]

    report["status"] = (
        "passed"
        if all(
            report[check]["status"] == "passed"
            for check in required_checks
        )
        else "failed"
    )

    REPORTS_DIR.mkdir(
        parents=True,
        exist_ok=True,
    )

    JSON_REPORT.write_text(
        json.dumps(report, indent=4),
        encoding="utf-8",
    )

    generate_markdown(report)

    print("\nAUTOMATED TEST RESULTS")

    print(
        "Targeted tests:",
        report["targeted_tests"]["passed"],
        "/",
        report["targeted_tests"]["total"],
    )

    print(
        "Full regression:",
        report["full_regression"]["passed"],
        "/",
        report["full_regression"]["total"],
    )

    print("\nCODE COVERAGE")

    print(
        "Production routing:",
        report["production_routing_coverage"][
            "coverage_percent"
        ],
        "%",
    )

    print(
        "Complete application:",
        report["application_coverage"][
            "coverage_percent"
        ],
        "%",
    )

    print("\nLIVE INTEGRATION RESULTS")

    print(
        "Provider fallback:",
        report["provider_fallback"]["status"].upper(),
    )

    print(
        "Multi-stop ETA:",
        report["multi_stop_eta"]["status"].upper(),
    )

    print("\nGenerated JSON:", JSON_REPORT)

    print("Generated Markdown:", MARKDOWN_REPORT)

    print("\nOVERALL STATUS:", report["status"].upper())

    if report["status"] == "passed":

        print(
            "\n[PASS] Consolidated regression checks passed"
        )

        return 0

    print("\n[FAIL] Regression verification failed")

    return 1


if __name__ == "__main__":

    raise SystemExit(main())

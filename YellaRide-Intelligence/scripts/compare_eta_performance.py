import json

from datetime import datetime, timezone
from pathlib import Path

from app.services.routing_limiter import (
    MAX_PROVIDER_CONCURRENCY,
)


# ==========================================================
# Configuration
# ==========================================================

PROJECT_ROOT = Path(__file__).resolve().parents[1]

REPORT_DIR = PROJECT_ROOT / "reports"

BASELINE_FILE = REPORT_DIR / "eta_api_baseline.json"

OPTIMIZED_FILE = REPORT_DIR / "eta_api_optimized.json"

COMPARISON_FILE = (
    REPORT_DIR
    / "eta_api_performance_comparison.json"
)


EXPECTED_CALLS = {
    "distance": 1,
    "calculate": 1,
    "pickup": 1,
    "destination": 1,
    "matrix": 4,
    "multi-stop": 2,
    "fallback": 1,
}


# ==========================================================
# Load Benchmark Report
# ==========================================================

def load_report(path: Path) -> dict:

    if not path.exists():

        raise FileNotFoundError(
            f"Report not found: {path}"
        )

    if path.stat().st_size == 0:

        raise ValueError(
            f"Report is empty: {path}"
        )

    return json.loads(
        path.read_text(encoding="utf-8")
    )


# ==========================================================
# Performance Improvement Calculation
# ==========================================================

def calculate_reduction(
    baseline: float,
    optimized: float,
) -> float:

    if baseline == 0:
        return 0.0

    return round(
        (
            (baseline - optimized)
            / baseline
        ) * 100,
        2,
    )


def calculate_increase(
    baseline: float,
    optimized: float,
) -> float:

    if baseline == 0:
        return 0.0

    return round(
        (
            (optimized - baseline)
            / baseline
        ) * 100,
        2,
    )


# ==========================================================
# Validate Benchmark Configuration
# ==========================================================

def validate_configuration(
    baseline: dict,
    optimized: dict,
):

    if baseline["label"] != "baseline":

        raise ValueError(
            "Invalid baseline report label"
        )

    if optimized["label"] != "optimized":

        raise ValueError(
            "Invalid optimized report label"
        )

    required_fields = (
        "mode",
        "delay_ms",
        "requests_per_scenario",
        "concurrency",
    )

    for field in required_fields:

        if baseline[field] != optimized[field]:

            raise ValueError(
                f"Configuration mismatch: {field}"
            )

    if not baseline["results"]:

        raise ValueError(
            "Baseline report contains no results"
        )

    if not optimized["results"]:

        raise ValueError(
            "Optimized report contains no results"
        )


# ==========================================================
# Index Benchmark Results
# ==========================================================

def index_results(report: dict) -> dict:

    indexed = {}

    for item in report["results"]:

        key = (
            item["scenario"],
            item["concurrency"],
        )

        if key in indexed:

            raise ValueError(
                f"Duplicate benchmark result: {key}"
            )

        indexed[key] = item

    return indexed


# ==========================================================
# Compare Individual Scenario
# ==========================================================

def compare_scenario(
    baseline: dict,
    optimized: dict,
) -> dict:

    return {
        "scenario": baseline["scenario"],

        "concurrency": baseline["concurrency"],

        "requests": optimized["requests"],

        "baseline_average_ms": baseline[
            "average_ms"
        ],

        "optimized_average_ms": optimized[
            "average_ms"
        ],

        "average_latency_reduction_percent": (
            calculate_reduction(
                baseline["average_ms"],
                optimized["average_ms"],
            )
        ),

        "baseline_p50_ms": baseline["p50_ms"],

        "optimized_p50_ms": optimized["p50_ms"],

        "baseline_p95_ms": baseline["p95_ms"],

        "optimized_p95_ms": optimized["p95_ms"],

        "p95_latency_reduction_percent": (
            calculate_reduction(
                baseline["p95_ms"],
                optimized["p95_ms"],
            )
        ),

        "baseline_p99_ms": baseline["p99_ms"],

        "optimized_p99_ms": optimized["p99_ms"],

        "baseline_throughput_rps": baseline[
            "throughput_rps"
        ],

        "optimized_throughput_rps": optimized[
            "throughput_rps"
        ],

        "throughput_increase_percent": (
            calculate_increase(
                baseline["throughput_rps"],
                optimized["throughput_rps"],
            )
        ),

        "baseline_provider_calls": baseline[
            "provider_calls"
        ],

        "optimized_provider_calls": optimized[
            "provider_calls"
        ],

        "baseline_calls_per_request": baseline[
            "calls_per_request"
        ],

        "optimized_calls_per_request": optimized[
            "calls_per_request"
        ],

        "provider_call_reduction_percent": (
            calculate_reduction(
                baseline["provider_calls"],
                optimized["provider_calls"],
            )
        ),

        "baseline_peak_concurrency": baseline[
            "peak_provider_concurrency"
        ],

        "optimized_peak_concurrency": optimized[
            "peak_provider_concurrency"
        ],

        "baseline_success_rate": baseline[
            "success_rate"
        ],

        "optimized_success_rate": optimized[
            "success_rate"
        ],

        "baseline_failed_requests": baseline[
            "failed"
        ],

        "optimized_failed_requests": optimized[
            "failed"
        ],
    }


# ==========================================================
# Display Scenario Comparison
# ==========================================================

def print_comparison(result: dict):

    print("-" * 70)

    print(
        f"Scenario: "
        f"{result['scenario'].upper()}"
    )

    print(
        f"Concurrency: "
        f"{result['concurrency']}"
    )

    print(
        f"Average latency: "
        f"{result['baseline_average_ms']} ms"
        f" -> "
        f"{result['optimized_average_ms']} ms"
    )

    print(
        f"Average latency reduction: "
        f"{result['average_latency_reduction_percent']}%"
    )

    print(
        f"P95 latency: "
        f"{result['baseline_p95_ms']} ms"
        f" -> "
        f"{result['optimized_p95_ms']} ms"
    )

    print(
        f"P99 latency: "
        f"{result['baseline_p99_ms']} ms"
        f" -> "
        f"{result['optimized_p99_ms']} ms"
    )

    print(
        f"Throughput: "
        f"{result['baseline_throughput_rps']} RPS"
        f" -> "
        f"{result['optimized_throughput_rps']} RPS"
    )

    print(
        f"Routing calls per request: "
        f"{result['baseline_calls_per_request']}"
        f" -> "
        f"{result['optimized_calls_per_request']}"
    )

    print(
        f"Peak provider concurrency: "
        f"{result['baseline_peak_concurrency']}"
        f" -> "
        f"{result['optimized_peak_concurrency']}"
    )

    print(
        f"Success rate: "
        f"{result['baseline_success_rate']}%"
        f" -> "
        f"{result['optimized_success_rate']}%"
    )


# ==========================================================
# Validate Performance Targets
# ==========================================================

def validate_performance(
    comparisons: list,
    concurrency_levels: list,
) -> dict:

    expected_cases = {
        (scenario, concurrency)
        for scenario in EXPECTED_CALLS
        for concurrency in concurrency_levels
    }

    actual_cases = {
        (item["scenario"], item["concurrency"])
        for item in comparisons
    }

    complete_coverage = (
        actual_cases == expected_cases
    )

    successful_requests = all(

        item["baseline_failed_requests"] == 0

        and item["optimized_failed_requests"] == 0

        for item in comparisons
    )

    concurrency_valid = all(

        item["optimized_peak_concurrency"]
        <= MAX_PROVIDER_CONCURRENCY

        for item in comparisons
    )

    provider_calls_valid = all(

        item["optimized_provider_calls"]

        == (
            EXPECTED_CALLS.get(
                item["scenario"],
                -1,
            )
            * item["requests"]
        )

        for item in comparisons
    )

    fallback_results = [

        item

        for item in comparisons

        if item["scenario"] == "fallback"

    ]

    fallback_optimized = (

        bool(fallback_results)

        and all(

            item["baseline_calls_per_request"] == 2.0

            and item["optimized_calls_per_request"] == 1.0

            for item in fallback_results

        )

    )

    return {
        "complete_scenario_coverage": complete_coverage,

        "all_requests_successful": successful_requests,

        "provider_concurrency_valid": concurrency_valid,

        "provider_call_counts_valid": provider_calls_valid,

        "fallback_optimization_valid": fallback_optimized,
    }


# ==========================================================
# Main Execution
# ==========================================================

def main():

    print("=" * 70)

    print("YELLARIDE ETA API PERFORMANCE COMPARISON")

    print("=" * 70)

    baseline = load_report(BASELINE_FILE)

    optimized = load_report(OPTIMIZED_FILE)

    validate_configuration(
        baseline,
        optimized,
    )

    baseline_results = index_results(baseline)

    optimized_results = index_results(optimized)

    if baseline_results.keys() != optimized_results.keys():

        raise ValueError(
            "Baseline and optimized scenarios do not match"
        )

    comparisons = []

    for key, baseline_item in baseline_results.items():

        optimized_item = optimized_results[key]

        if (
            baseline_item["requests"]
            != optimized_item["requests"]
        ):

            raise ValueError(
                f"Request count mismatch: {key}"
            )

        result = compare_scenario(
            baseline_item,
            optimized_item,
        )

        comparisons.append(result)

        print_comparison(result)

    validation = validate_performance(
        comparisons,
        baseline["concurrency"],
    )

    validation_passed = all(
        validation.values()
    )

    total_requests = sum(
        item["requests"]
        for item in comparisons
    )

    baseline_calls = sum(
        item["baseline_provider_calls"]
        for item in comparisons
    )

    optimized_calls = sum(
        item["optimized_provider_calls"]
        for item in comparisons
    )

    total_latency_before = sum(
        item["baseline_average_ms"]
        * item["requests"]
        for item in comparisons
    )

    total_latency_after = sum(
        item["optimized_average_ms"]
        * item["requests"]
        for item in comparisons
    )

    summary = {
        "total_measured_requests_per_run": total_requests,

        "baseline_average_latency_ms": round(
            total_latency_before / total_requests,
            2,
        ),

        "optimized_average_latency_ms": round(
            total_latency_after / total_requests,
            2,
        ),

        "overall_latency_reduction_percent": (
            calculate_reduction(
                total_latency_before,
                total_latency_after,
            )
        ),

        "baseline_total_provider_calls": baseline_calls,

        "optimized_total_provider_calls": optimized_calls,

        "overall_provider_call_reduction_percent": (
            calculate_reduction(
                baseline_calls,
                optimized_calls,
            )
        ),

        "maximum_optimized_concurrency": max(
            item["optimized_peak_concurrency"]
            for item in comparisons
        ),
    }

    report = {
        "generated_at": datetime.now(
            timezone.utc
        ).isoformat(),

        "module": "M04",

        "step": "108.7",

        "benchmark_mode": baseline["mode"],

        "provider_delay_ms": baseline["delay_ms"],

        "validation_passed": validation_passed,

        "summary": summary,

        "validation": validation,

        "results": comparisons,
    }

    REPORT_DIR.mkdir(
        parents=True,
        exist_ok=True,
    )

    COMPARISON_FILE.write_text(
        json.dumps(report, indent=4),
        encoding="utf-8",
    )

    print("\n" + "=" * 70)

    print("PERFORMANCE SUMMARY")

    print("=" * 70)

    for key, value in summary.items():

        print(f"{key}: {value}")

    print("\nVALIDATION RESULTS")

    for key, value in validation.items():

        status = "PASS" if value else "FAIL"

        print(f"[{status}] {key}")

    print("\nReport:", COMPARISON_FILE)

    if validation_passed:

        print("\nPERFORMANCE VALIDATION PASSED")

        return 0

    print("\nPERFORMANCE VALIDATION FAILED")

    return 1


if __name__ == "__main__":

    raise SystemExit(main())

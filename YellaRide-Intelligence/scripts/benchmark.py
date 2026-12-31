import argparse
import json
import math
import statistics
import time

from datetime import datetime, timezone
from pathlib import Path

import httpx


PAYLOAD = {
    "latitude": 17.6868,
    "longitude": 83.2185,
    "radius_km": 5
}


def calculate_percentile(values, percentile):

    sorted_values = sorted(values)

    index = math.ceil(
        len(sorted_values) * percentile / 100
    ) - 1

    return sorted_values[max(0, index)]


def run_benchmark(base_url, requests, warmup):

    url = (
        base_url.rstrip("/")
        + "/api/v1/drivers/nearby"
    )

    response_times = []
    failures = 0
    failure_details = {}

    print("=" * 55)
    print("YellaRide Performance Benchmark")
    print("=" * 55)

    print("Endpoint:", url)
    print("Warm-up requests:", warmup)
    print("Benchmark requests:", requests)

    with httpx.Client(timeout=10.0) as client:

        # Warm-up phase

        print("\nStarting warm-up...")

        for i in range(warmup):

            try:

                response = client.post(
                    url,
                    json=PAYLOAD
                )

                response.raise_for_status()

                print(
                    f"Warm-up {i + 1}: "
                    f"{response.status_code}"
                )

            except httpx.HTTPError as error:

                print("Warm-up failed:", error)
                print("Check the API before benchmarking.")

                return None

        # Measured benchmark phase

        print("\nStarting benchmark...\n")

        benchmark_start = time.perf_counter()

        for i in range(requests):

            start = time.perf_counter()

            try:

                response = client.post(
                    url,
                    json=PAYLOAD
                )

                elapsed = (
                    time.perf_counter() - start
                ) * 1000

                if response.status_code == 200:

                    response_times.append(elapsed)

                else:

                    failures += 1

                    key = str(response.status_code)

                    failure_details[key] = (
                        failure_details.get(key, 0) + 1
                    )

            except httpx.RequestError as error:

                failures += 1

                key = type(error).__name__

                failure_details[key] = (
                    failure_details.get(key, 0) + 1
                )

            if (i + 1) % 10 == 0:

                print(
                    f"Completed {i + 1}/{requests} "
                    "requests"
                )

        total_duration = (
            time.perf_counter() - benchmark_start
        )

    successful = len(response_times)

    results = {
        "timestamp": datetime.now(
            timezone.utc
        ).isoformat(),

        "endpoint": url,
        "payload": PAYLOAD,
        "warmup_requests": warmup,
        "total_requests": requests,
        "successful_requests": successful,
        "failed_requests": failures,

        "success_rate": round(
            successful / requests * 100, 2
        ),

        "total_duration_seconds": round(
            total_duration, 3
        ),

        "requests_per_second": round(
            requests / total_duration, 2
        ),

        "failure_details": failure_details
    }

    if response_times:

        results.update({

            "minimum_ms": round(
                min(response_times), 2
            ),

            "maximum_ms": round(
                max(response_times), 2
            ),

            "average_ms": round(
                statistics.mean(response_times), 2
            ),

            "median_ms": round(
                statistics.median(response_times), 2
            ),

            "p95_ms": round(
                calculate_percentile(
                    response_times, 95
                ), 2
            ),

            "p99_ms": round(
                calculate_percentile(
                    response_times, 99
                ), 2
            )
        })

    else:

        print("\nNo successful requests recorded.")

    print("\n" + "=" * 55)
    print("BENCHMARK RESULTS")
    print("=" * 55)

    for key, value in results.items():

        print(f"{key}: {value}")

    # Save benchmark report

    reports_dir = Path("reports")

    reports_dir.mkdir(exist_ok=True)

    timestamp = datetime.now(
        timezone.utc
    ).strftime("%Y%m%d_%H%M%S_%f")

    report_file = (
        reports_dir
        / f"benchmark_{timestamp}.json"
    )

    with report_file.open(
        "w",
        encoding="utf-8"
    ) as file:

        json.dump(
            results,
            file,
            indent=4
        )

    print("\nReport saved:", report_file)

    return results


if __name__ == "__main__":

    parser = argparse.ArgumentParser(
        description="YellaRide API Benchmark"
    )

    parser.add_argument(
        "--base-url",
        default="http://127.0.0.1:8001"
    )

    parser.add_argument(
        "--requests",
        type=int,
        default=100
    )

    parser.add_argument(
        "--warmup",
        type=int,
        default=5
    )

    args = parser.parse_args()

    if args.requests <= 0:

        parser.error(
            "Requests must be greater than zero"
        )

    if args.warmup < 0:

        parser.error(
            "Warm-up cannot be negative"
        )

    results = run_benchmark(
        args.base_url,
        args.requests,
        args.warmup
    )

    if results is None or results["failed_requests"] > 0:

        raise SystemExit(1)

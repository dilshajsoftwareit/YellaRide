import argparse
import asyncio
import json
import logging
import math
import statistics
import time

from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch

import httpx

from app.main import app
from app.api import eta as eta_api

from app.core.exceptions import ProviderUnavailableError
from app.schemas.route import RouteResponse

from app.services.eta_factory import (
    create_production_eta_engine,
    create_production_distance_engine,
)


ROOT = Path(__file__).resolve().parents[1]

PREFIX = "/api/v1/eta"


# ==========================================================
# Test Coordinates
# ==========================================================

A = {
    "latitude": 17.7333,
    "longitude": 83.3194,
}

B = {
    "latitude": 17.7255,
    "longitude": 83.3068,
}

C = {
    "latitude": 17.7145,
    "longitude": 83.3237,
}

D = {
    "latitude": 17.7494,
    "longitude": 83.3425,
}

BASE = {
    "origin": A,
    "destination": B,
}


# ==========================================================
# API Workloads
# ==========================================================

WORKLOADS = {
    "distance": (
        "/distance",
        {
            **BASE,
            "distance_type": "road",
        },
    ),

    "calculate": (
        "/calculate",
        BASE,
    ),

    "pickup": (
        "/pickup",
        {
            "driver_id": "BENCH001",
            "driver_location": A,
            "pickup_location": B,
        },
    ),

    "destination": (
        "/destination",
        {
            **BASE,
            "trip_id": "BENCH001",
        },
    ),

    "matrix": (
        "/matrix",
        {
            "origins": [
                {
                    "origin_id": "O1",
                    "location": A,
                },
                {
                    "origin_id": "O2",
                    "location": B,
                },
            ],
            "destinations": [
                {
                    "destination_id": "D1",
                    "location": C,
                },
                {
                    "destination_id": "D2",
                    "location": D,
                },
            ],
        },
    ),

    "multi-stop": (
        "/multi-stop",
        {
            "waypoints": [A, B, C],
            "stop_duration_seconds": 180,
        },
    ),

    "fallback": (
        "/calculate?allow_estimated_fallback=true",
        BASE,
    ),
}


# ==========================================================
# Simulated Routing Provider
# ==========================================================

class SimulatedRoutingService:

    def __init__(self, delay_ms=40, fail=False):

        self.delay = delay_ms / 1000

        self.fail = fail
        self.calls = 0
        self.active = 0
        self.peak_active = 0

    async def calculate_route(self, request):

        self.calls += 1
        self.active += 1

        self.peak_active = max(
            self.peak_active,
            self.active,
        )

        try:

            await asyncio.sleep(self.delay)

            if self.fail:
                raise ProviderUnavailableError(
                    "Simulated routing outage"
                )

            return RouteResponse(
                provider="osrm",
                distance_km=5.0,
                eta_minutes=10.0,
                geometry={},
                traffic_aware=False,
            )

        finally:
            self.active -= 1

    def reset(self):

        self.calls = 0
        self.active = 0
        self.peak_active = 0


# ==========================================================
# Performance Metrics
# ==========================================================

def percentile(values, fraction):

    ordered = sorted(values)

    index = max(
        0,
        math.ceil(len(ordered) * fraction) - 1,
    )

    return ordered[index]


# ==========================================================
# Response Validation
# ==========================================================

def is_success(response, workload):

    if response.status_code != 200:
        return False

    data = response.json()

    if workload == "matrix":

        return (
            data["total_pairs"] == 4
            and data["failed_pairs"] == 0
        )

    if workload == "multi-stop":

        return (
            data["total_legs"] == 2
            and data["total_duration_seconds"] == 1380
        )

    if workload == "fallback":

        return (
            data["provider"] == "fallback"
            and data["is_estimated"] is True
        )

    if workload == "distance":

        return (
            data["provider"] == "osrm"
            and data["distance_meters"] == 5000
        )

    return (
        data["provider"] == "osrm"
        and data["duration_seconds"] == 600
    )


# ==========================================================
# Benchmark Execution
# ==========================================================

async def benchmark(
    workload,
    concurrency,
    requests,
    delay_ms,
):

    path, payload = WORKLOADS[workload]

    service = SimulatedRoutingService(
        delay_ms=delay_ms,
        fail=(workload == "fallback"),
    )

    def eta_factory(allow_fallback=False):

        return create_production_eta_engine(
            allow_fallback=allow_fallback,
            routing_service_instance=service,
        )

    def distance_factory(allow_fallback=False):

        return create_production_distance_engine(
            allow_fallback=allow_fallback,
            routing_service_instance=service,
        )

    latencies = []
    outcomes = Counter()
    successful = 0

    with (
        patch.object(
            eta_api,
            "create_production_eta_engine",
            eta_factory,
        ),
        patch.object(
            eta_api,
            "create_production_distance_engine",
            distance_factory,
        ),
    ):

        transport = httpx.ASGITransport(
            app=app,
            raise_app_exceptions=False,
        )

        async with httpx.AsyncClient(
            transport=transport,
            base_url="http://benchmark.local",
        ) as client:

            async def send_one():

                nonlocal successful

                started = time.perf_counter()

                try:

                    response = await client.post(
                        PREFIX + path,
                        json=payload,
                    )

                    valid = is_success(
                        response,
                        workload,
                    )

                    outcomes[
                        str(response.status_code)
                    ] += 1

                    if valid:
                        successful += 1

                except Exception as exc:

                    outcomes[
                        type(exc).__name__
                    ] += 1

                finally:

                    latency = (
                        time.perf_counter() - started
                    ) * 1000

                    latencies.append(latency)

            # Warm-up requests
            for _ in range(2):
                await send_one()

            if successful != 2:

                raise RuntimeError(
                    f"{workload}: warm-up failed. "
                    f"Outcomes: {dict(outcomes)}"
                )

            # Exclude warm-up measurements
            latencies.clear()
            outcomes.clear()

            successful = 0

            service.reset()

            async def worker(worker_id):

                for _ in range(
                    worker_id,
                    requests,
                    concurrency,
                ):

                    await send_one()

            started = time.perf_counter()

            await asyncio.gather(
                *(
                    worker(i)
                    for i in range(concurrency)
                )
            )

            elapsed = time.perf_counter() - started

    return {
        "scenario": workload,

        "concurrency": concurrency,

        "requests": requests,

        "passed": successful,

        "failed": requests - successful,

        "success_rate": round(
            successful / requests * 100,
            2,
        ),

        "average_ms": round(
            statistics.mean(latencies),
            2,
        ),

        "p50_ms": round(
            statistics.median(latencies),
            2,
        ),

        "p95_ms": round(
            percentile(latencies, 0.95),
            2,
        ),

        "p99_ms": round(
            percentile(latencies, 0.99),
            2,
        ),

        "throughput_rps": round(
            successful / elapsed,
            2,
        ),

        "provider_calls": service.calls,

        "calls_per_request": round(
            service.calls / requests,
            2,
        ),

        "peak_provider_concurrency": (
            service.peak_active
        ),

        "outcomes": dict(outcomes),
    }


# ==========================================================
# Main Execution
# ==========================================================

async def main():

    parser = argparse.ArgumentParser()

    parser.add_argument(
        "--label",
        choices=["baseline", "optimized"],
        required=True,
    )

    parser.add_argument(
        "--requests",
        type=int,
        default=30,
    )

    parser.add_argument(
        "--concurrency",
        type=int,
        nargs="+",
        default=[1, 5, 10],
    )

    parser.add_argument(
        "--delay-ms",
        type=float,
        default=40,
    )

    parser.add_argument(
        "--scenario",
        choices=["all", *WORKLOADS],
        default="all",
    )

    args = parser.parse_args()

    if not 1 <= args.requests <= 2000:

        parser.error(
            "--requests must be between 1 and 2000"
        )

    if any(
        not 1 <= c <= min(50, args.requests)
        for c in args.concurrency
    ):

        parser.error("Invalid concurrency")

    if (
        not math.isfinite(args.delay_ms)
        or not 1 <= args.delay_ms <= 1000
    ):

        parser.error("Invalid provider delay")

    logging.disable(logging.CRITICAL)

    scenarios = (
        list(WORKLOADS)
        if args.scenario == "all"
        else [args.scenario]
    )

    print("=" * 70)
    print("YELLARIDE ETA API PERFORMANCE BENCHMARK")
    print("=" * 70)

    print(f"Mode: {args.label}")
    print(f"Requests per scenario: {args.requests}")
    print(f"Provider delay: {args.delay_ms} ms")
    print()

    results = []

    for workload in scenarios:

        for concurrency in args.concurrency:

            item = await benchmark(
                workload=workload,
                concurrency=concurrency,
                requests=args.requests,
                delay_ms=args.delay_ms,
            )

            results.append(item)

            print(
                f"{workload:12} "
                f"c={concurrency:2} "
                f"passed={item['passed']}/"
                f"{args.requests} "
                f"p95={item['p95_ms']:.2f}ms "
                f"rps={item['throughput_rps']:.2f} "
                f"calls/req={item['calls_per_request']:.2f} "
                f"peak={item['peak_provider_concurrency']}"
            )

    report = {
        "generated_at": datetime.now(
            timezone.utc
        ).isoformat(),

        "label": args.label,

        "mode": "in-process simulated routing",

        "delay_ms": args.delay_ms,

        "requests_per_scenario": args.requests,

        "concurrency": args.concurrency,

        "results": results,
    }

    path = (
        ROOT
        / "reports"
        / f"eta_api_{args.label}.json"
    )

    path.parent.mkdir(
        parents=True,
        exist_ok=True,
    )

    path.write_text(
        json.dumps(report, indent=2),
        encoding="utf-8",
    )

    print("\nReport:", path)

    passed = all(
        item["failed"] == 0
        for item in results
    )

    if passed:

        print("\nBENCHMARK PASSED")

        return 0

    print("\nBENCHMARK FAILED")

    return 1


if __name__ == "__main__":

    raise SystemExit(asyncio.run(main()))

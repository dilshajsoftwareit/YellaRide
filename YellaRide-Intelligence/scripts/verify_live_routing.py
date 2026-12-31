
import argparse
import asyncio
import json
import math
import time

from pathlib import Path

from app.core.config import settings

from app.core.exceptions import (
    RoutingError,
)

from app.providers.factory import ProviderFactory

from app.schemas.route import (
    Location,
    RouteRequest,
)

from app.schemas.eta import ETARequest

from app.services.eta_factory import (
    create_production_eta_engine,
)

from app.services.eta_engine import (
    ETAEngineError,
)

ORIGIN = {
    "latitude": 17.7333,
    "longitude": 83.3194,
}

DESTINATION = {
    "latitude": 17.7145,
    "longitude": 83.3237,
}

async def verify_provider(name):

    if name == "ors" and not settings.ORS_API_KEY:

        print("[SKIP] ORS API key missing")

        return {
            "provider": name,
            "status": "skipped",
        }

    request = RouteRequest(
        pickup=Location(**ORIGIN),
        destination=Location(**DESTINATION),
    )

    started = time.perf_counter()

    try:

        provider = ProviderFactory.get_provider(
            name
        )

        response = await provider.calculate_route(
            request
        )

        if (
            not math.isfinite(response.distance_km)
            or response.distance_km <= 0
            or not math.isfinite(response.eta_minutes)
            or response.eta_minutes <= 0
        ):

            raise ValueError(
                "Invalid route metrics"
            )

    except (RoutingError, ValueError) as exc:

        print(
            f"[FAIL] {name.upper()}: "
            f"{type(exc).__name__}"
        )

        return {
            "provider": name,
            "status": "failed",
            "error_type": type(exc).__name__,
        }

    latency_ms = (
        time.perf_counter() - started
    ) * 1000

    print(f"\n[PASS] {name.upper()}")

    print(
        f"Distance: "
        f"{response.distance_km:.2f} km"
    )

    print(
        f"Duration: "
        f"{response.eta_minutes:.2f} minutes"
    )

    print(
        f"Latency: "
        f"{latency_ms:.2f} ms"
    )

    print(
        f"Traffic aware: "
        f"{response.traffic_aware}"
    )

    return {
        "provider": response.provider,
        "status": "passed",
        "distance_km": response.distance_km,
        "duration_minutes": response.eta_minutes,
        "latency_ms": latency_ms,
        "traffic_aware": response.traffic_aware,
    }

async def verify_eta_pipeline():

    engine = create_production_eta_engine(
        allow_fallback=False
    )

    try:

        result = await engine.calculate(
            ETARequest(
                origin=ORIGIN,
                destination=DESTINATION,
                vehicle_type="car",
                traffic_level="normal",
            )
        )

    except ETAEngineError as exc:

        print(
            "\n[FAIL] Production ETA pipeline:",
            type(exc).__name__,
        )

        return {
            "status": "failed",
            "error_type": type(exc).__name__,
        }

    print("\n[PASS] Production ETA pipeline")

    print(
        result.model_dump_json(indent=4)
    )

    return {
        "status": "passed",
        "response": result.model_dump(
            mode="json"
        ),
    }

async def main():

    parser = argparse.ArgumentParser()

    parser.add_argument(
        "--provider",
        choices=["osrm", "ors", "all"],
        default="all",
    )

    args = parser.parse_args()

    providers = (
        ["osrm", "ors"]
        if args.provider == "all"
        else [args.provider]
    )

    print("=" * 60)
    print("YELLARIDE LIVE ROUTING VERIFICATION")
    print("=" * 60)

    results = []

    for name in providers:

        results.append(
            await verify_provider(name)
        )

    pipeline = await verify_eta_pipeline()

    report = {
        "mode": "live",
        "provider_results": results,
        "eta_pipeline": pipeline,
    }

    report_path = Path(
        "reports/live_routing_verification.json"
    )

    report_path.parent.mkdir(
        parents=True,
        exist_ok=True,
    )

    report_path.write_text(
        json.dumps(report, indent=4),
        encoding="utf-8",
    )

    print("\nReport:", report_path)

    all_passed = (
        all(
            item["status"] == "passed"
            for item in results
        )
        and pipeline["status"] == "passed"
    )

    if all_passed:

        print("\nLIVE VERIFICATION PASSED")

        return 0

    print(
        "\nLIVE VERIFICATION INCOMPLETE OR FAILED"
    )

    return 1

if __name__ == "__main__":

    raise SystemExit(
        asyncio.run(main())
    )

import asyncio
import json
from math import ceil
from pathlib import Path
from statistics import mean
from time import perf_counter

import httpx


BASE_URL = "http://127.0.0.1:8000/api/v1/routes"

PAYLOAD = {
    "origin": {
        "latitude": 17.6868,
        "longitude": 83.2185,
    },
    "destination": {
        "latitude": 17.7750,
        "longitude": 83.3500,
    },
    "preference": "balanced",
    "alternatives": 1,
    "traffic_level": "normal",
}


def calculate_statistics(values):

    if not values:
        return None

    ordered = sorted(values)

    p95_index = ceil(len(ordered) * 0.95) - 1

    return {
        "samples": len(ordered),
        "average_ms": round(mean(ordered), 3),
        "minimum_ms": round(min(ordered), 3),
        "maximum_ms": round(max(ordered), 3),
        "p95_ms": round(ordered[p95_index], 3),
    }


async def main():

    results = []

    async with httpx.AsyncClient(timeout=60.0) as client:

        print("=" * 60)
        print("YELLARIDE - ROUTE OPTIMIZATION BENCHMARK")
        print("=" * 60)

        for index in range(10):

            start = perf_counter()

            response = await client.post(
                f"{BASE_URL}/optimize",
                json=PAYLOAD,
            )

            latency = (perf_counter() - start) * 1000

            response.raise_for_status()

            data = response.json()

            record = {
                "request": index + 1,
                "latency_ms": round(latency, 3),
                "cache_status": data.get(
                    "cache_status",
                    "unknown",
                ),
                "provider": data["selected_route"]["provider"],
                "total_routes": data["total_routes"],
                "duration_source": data.get(
                    "duration_source",
                    "unknown",
                ),
            }

            results.append(record)

            print(
                f"Request {index + 1:02d} | "
                f"{latency:.2f} ms | "
                f"Cache: {record['cache_status']} | "
                f"Provider: {record['provider']}"
            )

            misses = sum(
                r["cache_status"] == "miss"
                for r in results
            )

            if misses >= 3:
                print("Stopping to avoid repeated live provider calls.")
                break

            await asyncio.sleep(0.2)

    cache_hits = [
        r["latency_ms"]
        for r in results
        if r["cache_status"] == "hit"
    ]

    cache_misses = [
        r["latency_ms"]
        for r in results
        if r["cache_status"] == "miss"
    ]

    report = {
        "requests_completed": len(results),
        "overall": calculate_statistics(
            [r["latency_ms"] for r in results]
        ),
        "cached_requests": calculate_statistics(cache_hits),
        "uncached_requests": calculate_statistics(cache_misses),
        "results": results,
    }

    print("\nBENCHMARK SUMMARY")

    print(json.dumps(report, indent=4))

    report_path = Path(
        "reports/m05_route_performance.json"
    )

    report_path.parent.mkdir(
        parents=True,
        exist_ok=True,
    )

    report_path.write_text(
        json.dumps(report, indent=4),
        encoding="utf-8",
    )

    print(f"\nReport saved: {report_path}")


if __name__ == "__main__":
    asyncio.run(main())
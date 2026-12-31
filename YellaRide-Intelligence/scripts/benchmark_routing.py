import argparse
import asyncio
import csv
import json
import logging
import platform
import time
import tracemalloc

from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from app.schemas.route_cache import RouteCacheConfig

from app.schemas.routing_profile import RoutingProvider

from app.schemas.provider_fallback import (
    FallbackPolicy,
    FailureType
)

from app.services.route_cache import RouteCache

from app.services.cached_routing import (
    CachedRoutingService
)

from app.services.provider_fallback import (
    ProviderFallbackEngine
)

from app.services.provider_errors import ProviderError

from app.services.route_validator import RouteValidator

from app.services.routing_profiles import (
    resolve_routing_profile
)

from app.utils.route_geometry import convert_geometry

from app.schemas.route_request import (
    RouteRequest,
    GeometryFormat
)

from scripts.demo_provider_fallback import (
    create_synthetic_response
)

from scripts.benchmark_metrics import (
    build_benchmark_result
)

from tests.routing_test_helpers import (
    FakeRedis,
    make_request
)


logger = logging.getLogger(__name__)


class RoutingBenchmark:

    def __init__(
        self,
        redis_client,
        requests: int,
        warmup: int,
        concurrency: int,
        provider_delay_ms: float
    ):

        self.redis_client = redis_client

        self.requests = requests

        self.warmup = warmup

        self.concurrency = concurrency

        self.provider_delay = (
            provider_delay_ms / 1000
        )

        self.namespace = (
            f"yellaride:benchmark:{uuid4().hex}"
        )

        self.results = []

        self.created_keys = set()

        self.provider_calls = {
            "osrm": 0,
            "ors": 0
        }

        self.cache = RouteCache(
            redis_client,
            RouteCacheConfig(
                namespace=self.namespace,
                driving_ttl_seconds=300,
                operation_timeout_seconds=2
            )
        )

        self.validator = RouteValidator()

        self.engine = ProviderFallbackEngine(
            handlers={
                RoutingProvider.OSRM:
                    self.successful_provider,

                RoutingProvider.ORS:
                    self.successful_provider
            },
            policy=FallbackPolicy(
                max_retries=0
            ),
            validator=self.validator
        )

        self.service = CachedRoutingService(
            cache=self.cache,
            fallback_engine=self.engine
        )

        self.request = make_request()

    async def successful_provider(
        self,
        request,
        resolution
    ):

        provider = resolution.provider.value

        self.provider_calls[provider] += 1

        await asyncio.sleep(
            self.provider_delay
        )

        return create_synthetic_response(
            request,
            resolution
        )

    async def failed_provider(
        self,
        request,
        resolution
    ):

        provider = resolution.provider.value

        self.provider_calls[provider] += 1

        await asyncio.sleep(
            self.provider_delay
        )

        raise ProviderError(
            FailureType.SERVER_ERROR,
            retryable=False
        )

    def track_cache_key(
        self,
        request,
        service=None
    ):

        service = service or self.service

        key = service.prepare_cache_key(
            request
        )

        self.created_keys.add(key)

        return key

    async def execute_benchmark(
        self,
        name,
        operation,
        concurrency=1
    ):

        print("\n" + "=" * 60)

        print(name)

        print("=" * 60)

        print(
            f"Warm-up requests: {self.warmup}"
        )

        print(
            f"Benchmark requests: {self.requests}"
        )

        print(
            f"Concurrency: {concurrency}"
        )

        for index in range(self.warmup):

            await operation(index)

        latencies = []

        failures = []

        semaphore = asyncio.Semaphore(
            concurrency
        )

        async def execute_one(index):

            async with semaphore:

                started_at = time.perf_counter()

                try:

                    await operation(index)

                except Exception as error:

                    failures.append(
                        type(error).__name__
                    )

                else:

                    elapsed_ms = (
                        time.perf_counter()
                        - started_at
                    ) * 1000

                    latencies.append(
                        elapsed_ms
                    )

        started_at = time.perf_counter()

        await asyncio.gather(
            *[
                execute_one(
                    index + self.warmup
                )
                for index in range(
                    self.requests
                )
            ]
        )

        total_time = (
            time.perf_counter()
            - started_at
        )

        result = build_benchmark_result(
            name=name,
            latencies=latencies,
            failed_requests=len(failures),
            total_time_seconds=total_time
        )

        self.results.append(result)

        print(
            f"Successful: "
            f"{result.successful_requests}"
        )

        print(
            f"Failed: "
            f"{result.failed_requests}"
        )

        print(
            f"Mean latency: "
            f"{result.mean_latency_ms:.4f} ms"
        )

        print(
            f"P50 latency: "
            f"{result.p50_latency_ms:.4f} ms"
        )

        print(
            f"P95 latency: "
            f"{result.p95_latency_ms:.4f} ms"
        )

        print(
            f"P99 latency: "
            f"{result.p99_latency_ms:.4f} ms"
        )

        print(
            f"Throughput: "
            f"{result.throughput_rps:.2f} req/s"
        )

        print(
            f"Success rate: "
            f"{result.success_rate:.2f}%"
        )

        if failures:

            print(
                "Failure types:",
                sorted(set(failures))
            )

        return result

    async def benchmark_schema(self):

        payload = self.request.model_dump(
            mode="json"
        )

        async def operation(index):

            RouteRequest.model_validate(
                payload
            )

        return await self.execute_benchmark(
            "Route request schema validation",
            operation
        )

    async def benchmark_validation(self):

        resolution = resolve_routing_profile(
            self.request,
            RoutingProvider.OSRM
        )

        response = create_synthetic_response(
            self.request,
            resolution
        )

        async def operation(index):

            report = self.validator.validate_response(
                self.request,
                response
            )

            if not report.is_valid:

                raise RuntimeError(
                    "Route validation failed"
                )

        return await self.execute_benchmark(
            "Route validation engine",
            operation
        )

    async def benchmark_geometry(self):

        resolution = resolve_routing_profile(
            self.request,
            RoutingProvider.OSRM
        )

        response = create_synthetic_response(
            self.request,
            resolution
        )

        geometry = response.route.geometry

        for geometry_format in (
            GeometryFormat.POLYLINE,
            GeometryFormat.POLYLINE6
        ):

            async def operation(index):

                encoded = convert_geometry(
                    geometry,
                    geometry_format
                )

                convert_geometry(
                    encoded,
                    GeometryFormat.GEOJSON
                )

            await self.execute_benchmark(
                f"Geometry round trip: "
                f"{geometry_format.value}",
                operation
            )

    async def benchmark_cache_miss(self):

        async def operation(index):

            request = make_request(
                destination={
                    "latitude": (
                        17.7215
                        + index * 0.000001
                    ),
                    "longitude": 83.3123
                }
            )

            self.track_cache_key(
                request
            )

            response = await self.service.generate_route(
                request
            )

            if response.metadata.cached:

                raise RuntimeError(
                    "Expected cache miss"
                )

        return await self.execute_benchmark(
            "Fresh route generation - cache miss",
            operation
        )

    async def benchmark_cache_hit(self):

        self.track_cache_key(
            self.request
        )

        await self.service.generate_route(
            self.request
        )

        async def operation(index):

            response = await self.service.generate_route(
                self.request
            )

            if not response.metadata.cached:

                raise RuntimeError(
                    "Expected cache hit"
                )

        return await self.execute_benchmark(
            "Cached route retrieval - cache hit",
            operation
        )

    async def benchmark_provider_fallback(self):

        engine = ProviderFallbackEngine(
            handlers={
                RoutingProvider.OSRM:
                    self.failed_provider,

                RoutingProvider.ORS:
                    self.successful_provider
            },
            policy=FallbackPolicy(
                max_retries=0
            ),
            validator=self.validator
        )

        async def operation(index):

            result = await engine.generate_route(
                self.request
            )

            if not result.fallback_used:

                raise RuntimeError(
                    "Expected provider fallback"
                )

            if result.selected_provider != RoutingProvider.ORS:

                raise RuntimeError(
                    "Incorrect fallback provider"
                )

        return await self.execute_benchmark(
            "Provider fallback - OSRM to ORS",
            operation
        )

    async def benchmark_waypoints(self):

        request = make_request(
            waypoints=[
                {
                    "latitude": 17.7000,
                    "longitude": 83.2500
                },
                {
                    "latitude": 17.7100,
                    "longitude": 83.2800
                }
            ]
        )

        async def operation(index):

            result = await self.engine.generate_route(
                request
            )

            if len(result.response.route.legs) != 3:

                raise RuntimeError(
                    "Incorrect route leg count"
                )

        return await self.execute_benchmark(
            "Multi-stop route generation",
            operation
        )

    async def benchmark_concurrent_hits(self):

        self.track_cache_key(
            self.request
        )

        await self.service.generate_route(
            self.request
        )

        async def operation(index):

            response = await self.service.generate_route(
                self.request
            )

            if not response.metadata.cached:

                raise RuntimeError(
                    "Expected concurrent cache hit"
                )

        return await self.execute_benchmark(
            "Concurrent cached route requests",
            operation,
            concurrency=self.concurrency
        )

    async def benchmark_concurrent_misses(self):

        async def operation(index):

            request = make_request(
                destination={
                    "latitude": (
                        17.7500
                        + index * 0.000001
                    ),
                    "longitude": 83.3500
                }
            )

            self.track_cache_key(
                request
            )

            response = await self.service.generate_route(
                request
            )

            if response.metadata.cached:

                raise RuntimeError(
                    "Expected concurrent cache miss"
                )

        return await self.execute_benchmark(
            "Concurrent fresh route requests",
            operation,
            concurrency=self.concurrency
        )

    async def benchmark_memory(self):

        self.track_cache_key(
            self.request
        )

        await self.service.generate_route(
            self.request
        )

        tracemalloc.start()

        try:

            for _ in range(self.requests):

                await self.service.generate_route(
                    self.request
                )

            current, peak = (
                tracemalloc.get_traced_memory()
            )

            return {
                "current_traced_memory_mb":
                    round(
                        current / 1024 / 1024,
                        4
                    ),

                "peak_traced_memory_mb":
                    round(
                        peak / 1024 / 1024,
                        4
                    )
            }

        finally:

            tracemalloc.stop()

    async def cleanup(self):

        failed = 0

        for key in self.created_keys:

            try:

                await asyncio.wait_for(
                    self.redis_client.delete(key),
                    timeout=2
                )

            except Exception:

                failed += 1

        if failed:

            print(
                f"Cleanup warning: "
                f"{failed} keys could not be deleted."
            )

            print(
                "Remaining keys will expire "
                "according to their TTL."
            )

    async def run(self):

        await self.benchmark_schema()

        await self.benchmark_validation()

        await self.benchmark_geometry()

        miss = await self.benchmark_cache_miss()

        hit = await self.benchmark_cache_hit()

        await self.benchmark_provider_fallback()

        await self.benchmark_waypoints()

        await self.benchmark_concurrent_hits()

        await self.benchmark_concurrent_misses()

        memory = await self.benchmark_memory()

        speedup = (
            miss.mean_latency_ms
            / hit.mean_latency_ms
            if hit.mean_latency_ms > 0
            and hit.failed_requests == 0
            and miss.failed_requests == 0
            else None
        )

        return {
            "generated_at": datetime.now(
                timezone.utc
            ).isoformat(),

            "python_version":
                platform.python_version(),

            "platform":
                platform.platform(),

            "requests_per_benchmark":
                self.requests,

            "warmup_requests":
                self.warmup,

            "concurrency":
                self.concurrency,

            "simulated_provider_delay_ms":
                self.provider_delay * 1000,

            "cache_speedup":
                round(speedup, 2)
                if speedup is not None
                else None,

            "provider_calls":
                self.provider_calls,

            "cache_statistics":
                self.cache.get_stats(),

            "memory":
                memory,

            "benchmarks": [
                result.to_dict()
                for result in self.results
            ]
        }


def export_results(
    report,
    output_directory
):

    directory = Path(
        output_directory
    )

    directory.mkdir(
        parents=True,
        exist_ok=True
    )

    json_path = (
        directory / "routing_benchmark.json"
    )

    csv_path = (
        directory / "routing_benchmark.csv"
    )

    with json_path.open(
        "w",
        encoding="utf-8"
    ) as file:

        json.dump(
            report,
            file,
            indent=4
        )

    rows = report["benchmarks"]

    if rows:

        with csv_path.open(
            "w",
            newline="",
            encoding="utf-8"
        ) as file:

            writer = csv.DictWriter(
                file,
                fieldnames=list(rows[0].keys())
            )

            writer.writeheader()

            writer.writerows(rows)

    print("\nBenchmark reports saved:")

    print(json_path)

    print(csv_path)


async def main(args):

    if args.redis:

        from app.cache.redis_client import redis_client

        client = redis_client

        try:

            await asyncio.wait_for(
                client.ping(),
                timeout=5
            )

        except Exception:

            await client.aclose()

            raise

        mode = "real_redis"

    else:

        client = FakeRedis()

        mode = "fake_redis"

    print("=" * 60)

    print("YellaRide Routing Performance Benchmark")

    print("=" * 60)

    print(
        "Python:",
        platform.python_version()
    )

    print("Cache mode:", mode)

    print(
        "Provider delay:",
        args.provider_delay,
        "ms"
    )

    benchmark = RoutingBenchmark(
        redis_client=client,
        requests=args.requests,
        warmup=args.warmup,
        concurrency=args.concurrency,
        provider_delay_ms=args.provider_delay
    )

    try:

        report = await benchmark.run()

        report["cache_mode"] = mode

        export_results(
            report,
            args.output
        )

        print("\n" + "=" * 60)

        print("FINAL BENCHMARK SUMMARY")

        print("=" * 60)

        for result in report["benchmarks"]:

            print(
                f"{result['name']}: "
                f"P95={result['p95_latency_ms']:.4f} ms | "
                f"RPS={result['throughput_rps']:.2f} | "
                f"Success={result['success_rate']:.2f}%"
            )

        print(
            "\nCache speedup:",
            report["cache_speedup"]
        )

        print(
            "Cache statistics:",
            report["cache_statistics"]
        )

        print(
            "Provider calls:",
            report["provider_calls"]
        )

        print(
            "Memory:",
            report["memory"]
        )

        return (
            1
            if any(
                result["failed_requests"] > 0
                for result in report["benchmarks"]
            )
            else 0
        )

    finally:

        await benchmark.cleanup()

        if args.redis:

            await client.aclose()


if __name__ == "__main__":

    parser = argparse.ArgumentParser(
        description=(
            "YellaRide routing performance benchmark"
        )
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

    parser.add_argument(
        "--concurrency",
        type=int,
        default=10
    )

    parser.add_argument(
        "--provider-delay",
        type=float,
        default=50
    )

    parser.add_argument(
        "--redis",
        action="store_true"
    )

    parser.add_argument(
        "--output",
        default="benchmark-results"
    )

    args = parser.parse_args()

    if not 1 <= args.requests <= 10000:

        parser.error(
            "Requests must be between 1 and 10000"
        )

    if not 0 <= args.warmup <= 100:

        parser.error(
            "Warm-up must be between 0 and 100"
        )

    if not 1 <= args.concurrency <= 100:

        parser.error(
            "Concurrency must be between 1 and 100"
        )

    if not 0 <= args.provider_delay <= 1000:

        parser.error(
            "Provider delay must be between 0 and 1000 ms"
        )

    logging.basicConfig(
        level=logging.ERROR
    )

    raise SystemExit(
        asyncio.run(main(args))
    )

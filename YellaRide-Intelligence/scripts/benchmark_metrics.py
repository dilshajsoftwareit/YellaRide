import math

from dataclasses import dataclass, asdict
from statistics import mean


def calculate_percentile(
    values: list[float],
    percentile: float
) -> float:

    if not 0 <= percentile <= 100:

        raise ValueError(
            "Percentile must be between 0 and 100"
        )

    if not values:

        return 0.0

    ordered = sorted(values)

    if len(ordered) == 1:

        return ordered[0]

    position = (
        len(ordered) - 1
    ) * percentile / 100

    lower = math.floor(position)

    upper = math.ceil(position)

    if lower == upper:

        return ordered[lower]

    fraction = position - lower

    return (
        ordered[lower]
        + fraction
        * (ordered[upper] - ordered[lower])
    )


@dataclass
class BenchmarkResult:

    name: str

    total_requests: int

    successful_requests: int

    failed_requests: int

    total_time_seconds: float

    min_latency_ms: float

    max_latency_ms: float

    mean_latency_ms: float

    p50_latency_ms: float

    p95_latency_ms: float

    p99_latency_ms: float

    throughput_rps: float

    success_rate: float

    error_rate: float

    def to_dict(self) -> dict:

        return asdict(self)


def build_benchmark_result(
    name: str,
    latencies: list[float],
    failed_requests: int,
    total_time_seconds: float
) -> BenchmarkResult:

    if failed_requests < 0:

        raise ValueError(
            "Failed requests cannot be negative"
        )

    if (
        not math.isfinite(total_time_seconds)
        or total_time_seconds < 0
    ):

        raise ValueError(
            "Invalid benchmark duration"
        )

    if any(
        not math.isfinite(value) or value < 0
        for value in latencies
    ):

        raise ValueError(
            "Invalid latency measurement"
        )

    successful = len(latencies)

    total = successful + failed_requests

    success_rate = (
        successful / total * 100
        if total
        else 0
    )

    error_rate = (
        failed_requests / total * 100
        if total
        else 0
    )

    throughput = (
        successful / total_time_seconds
        if total_time_seconds > 0
        else 0
    )

    return BenchmarkResult(
        name=name,
        total_requests=total,
        successful_requests=successful,
        failed_requests=failed_requests,
        total_time_seconds=round(
            total_time_seconds,
            6
        ),
        min_latency_ms=round(
            min(latencies, default=0),
            4
        ),
        max_latency_ms=round(
            max(latencies, default=0),
            4
        ),
        mean_latency_ms=round(
            mean(latencies) if latencies else 0,
            4
        ),
        p50_latency_ms=round(
            calculate_percentile(latencies, 50),
            4
        ),
        p95_latency_ms=round(
            calculate_percentile(latencies, 95),
            4
        ),
        p99_latency_ms=round(
            calculate_percentile(latencies, 99),
            4
        ),
        throughput_rps=round(
            throughput,
            2
        ),
        success_rate=round(
            success_rate,
            2
        ),
        error_rate=round(
            error_rate,
            2
        )
    )

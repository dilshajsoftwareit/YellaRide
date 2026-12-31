import pytest

from scripts.benchmark_metrics import (
    calculate_percentile,
    build_benchmark_result
)


def test_empty_percentile():

    assert calculate_percentile(
        [],
        95
    ) == 0


def test_single_value_percentile():

    assert calculate_percentile(
        [25],
        95
    ) == 25


def test_median_percentile():

    assert calculate_percentile(
        [10, 20, 30, 40, 50],
        50
    ) == 30


def test_unsorted_percentile():

    assert calculate_percentile(
        [50, 10, 30, 20, 40],
        50
    ) == 30


def test_percentile_interpolation():

    assert calculate_percentile(
        [10, 20, 30, 40],
        95
    ) == pytest.approx(38.5)


@pytest.mark.parametrize(
    "percentile",
    [-1, 101]
)
def test_invalid_percentile(percentile):

    with pytest.raises(ValueError):

        calculate_percentile(
            [10, 20],
            percentile
        )


def test_minimum_percentile():

    assert calculate_percentile(
        [10, 20, 30],
        0
    ) == 10


def test_maximum_percentile():

    assert calculate_percentile(
        [10, 20, 30],
        100
    ) == 30


def test_benchmark_success_rate():

    result = build_benchmark_result(
        name="test",
        latencies=[10, 20, 30],
        failed_requests=1,
        total_time_seconds=1
    )

    assert result.total_requests == 4

    assert result.successful_requests == 3

    assert result.success_rate == 75

    assert result.error_rate == 25


def test_benchmark_throughput():

    result = build_benchmark_result(
        name="test",
        latencies=[10] * 100,
        failed_requests=0,
        total_time_seconds=2
    )

    assert result.throughput_rps == 50


def test_benchmark_mean_latency():

    result = build_benchmark_result(
        name="test",
        latencies=[10, 20, 30],
        failed_requests=0,
        total_time_seconds=1
    )

    assert result.mean_latency_ms == 20

    assert result.min_latency_ms == 10

    assert result.max_latency_ms == 30


def test_empty_benchmark():

    result = build_benchmark_result(
        name="empty",
        latencies=[],
        failed_requests=0,
        total_time_seconds=0
    )

    assert result.total_requests == 0

    assert result.throughput_rps == 0

    assert result.mean_latency_ms == 0


def test_all_requests_failed():

    result = build_benchmark_result(
        name="failed",
        latencies=[],
        failed_requests=10,
        total_time_seconds=1
    )

    assert result.success_rate == 0

    assert result.error_rate == 100

    assert result.throughput_rps == 0


@pytest.mark.parametrize(
    "latencies",
    [
        [-1],
        [float("inf")],
        [float("nan")]
    ]
)
def test_invalid_latency(latencies):

    with pytest.raises(ValueError):

        build_benchmark_result(
            name="invalid",
            latencies=latencies,
            failed_requests=0,
            total_time_seconds=1
        )


def test_negative_failure_count():

    with pytest.raises(ValueError):

        build_benchmark_result(
            name="invalid",
            latencies=[10],
            failed_requests=-1,
            total_time_seconds=1
        )


def test_negative_total_time():

    with pytest.raises(ValueError):

        build_benchmark_result(
            name="invalid",
            latencies=[10],
            failed_requests=0,
            total_time_seconds=-1
        )


def test_result_serialization():

    result = build_benchmark_result(
        name="serialization",
        latencies=[10, 20],
        failed_requests=0,
        total_time_seconds=1
    )

    data = result.to_dict()

    assert data["name"] == "serialization"

    assert data["total_requests"] == 2

    assert data["mean_latency_ms"] == 15
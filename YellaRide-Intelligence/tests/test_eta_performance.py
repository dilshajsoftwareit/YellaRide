import asyncio

import pytest

from app.schemas.eta import (
    ETARequest,
    ETAProvider,
    DistanceRequest,
)

from app.services.eta_engine import ETAUnavailableError

from app.services.eta_factory import (
    create_production_eta_engine,
    create_production_distance_engine,
)

from app.services.routing_limiter import (
    MAX_PROVIDER_CONCURRENCY,
    get_provider_semaphore,
)

from scripts.benchmark_eta_api import (
    SimulatedRoutingService,
    benchmark,
)


ORIGIN = {
    "latitude": 17.7333,
    "longitude": 83.3194,
}

DESTINATION = {
    "latitude": 17.7145,
    "longitude": 83.3237,
}


def build_eta_request():

    return ETARequest(
        origin=ORIGIN,
        destination=DESTINATION,
    )


# ==========================================================
# Test 1: Successful Routing
# ==========================================================

@pytest.mark.asyncio
async def test_successful_routing_single_call():

    service = SimulatedRoutingService(delay_ms=1)

    engine = create_production_eta_engine(
        routing_service_instance=service,
    )

    result = await engine.calculate(
        build_eta_request()
    )

    assert result.provider == ETAProvider.OSRM
    assert result.duration_seconds == 600
    assert result.is_estimated is False
    assert service.calls == 1


# ==========================================================
# Test 2: Strict Routing Failure
# ==========================================================

@pytest.mark.asyncio
async def test_strict_failure_single_call():

    service = SimulatedRoutingService(
        delay_ms=1,
        fail=True,
    )

    engine = create_production_eta_engine(
        allow_fallback=False,
        routing_service_instance=service,
    )

    with pytest.raises(ETAUnavailableError):

        await engine.calculate(
            build_eta_request()
        )

    assert service.calls == 1


# ==========================================================
# Test 3: Estimated Fallback Optimization
# ==========================================================

@pytest.mark.asyncio
async def test_estimated_fallback_single_call():

    service = SimulatedRoutingService(
        delay_ms=1,
        fail=True,
    )

    engine = create_production_eta_engine(
        allow_fallback=True,
        routing_service_instance=service,
    )

    result = await engine.calculate(
        build_eta_request()
    )

    assert result.provider == ETAProvider.FALLBACK
    assert result.is_estimated is True
    assert result.duration_seconds > 0
    assert service.calls == 1


# ==========================================================
# Test 4: Road Distance Regression
# ==========================================================

@pytest.mark.asyncio
async def test_standalone_road_distance():

    service = SimulatedRoutingService(delay_ms=1)

    engine = create_production_distance_engine(
        routing_service_instance=service,
    )

    request = DistanceRequest(
        origin=ORIGIN,
        destination=DESTINATION,
        distance_type="road",
    )

    result = await engine.calculate(request)

    assert result.provider == ETAProvider.OSRM
    assert result.distance_meters == 5000
    assert result.is_estimated is False
    assert service.calls == 1


# ==========================================================
# Test 5: Shared Provider Concurrency
# ==========================================================

@pytest.mark.asyncio
async def test_shared_provider_concurrency():

    service = SimulatedRoutingService(delay_ms=20)

    async def calculate():

        engine = create_production_eta_engine(
            routing_service_instance=service,
        )

        return await engine.calculate(
            build_eta_request()
        )

    results = await asyncio.gather(
        *(calculate() for _ in range(24))
    )

    assert len(results) == 24
    assert service.calls == 24

    assert (
        service.peak_active
        <= MAX_PROVIDER_CONCURRENCY
    )

    assert service.active == 0

    assert all(
        result.provider == ETAProvider.OSRM
        for result in results
    )


# ==========================================================
# Test 6: Semaphore Release After Failure
# ==========================================================

@pytest.mark.asyncio
async def test_limiter_releases_after_failure():

    service = SimulatedRoutingService(
        delay_ms=10,
        fail=True,
    )

    engine = create_production_eta_engine(
        routing_service_instance=service,
    )

    results = await asyncio.gather(
        *(
            engine.calculate(build_eta_request())
            for _ in range(16)
        ),
        return_exceptions=True,
    )

    assert all(
        isinstance(result, ETAUnavailableError)
        for result in results
    )

    assert service.active == 0

    service.fail = False
    service.reset()

    result = await asyncio.wait_for(
        engine.calculate(build_eta_request()),
        timeout=2,
    )

    assert result.provider == ETAProvider.OSRM


# ==========================================================
# Test 7: Semaphore Release After Cancellation
# ==========================================================

@pytest.mark.asyncio
async def test_limiter_releases_after_cancellation():

    semaphore = get_provider_semaphore()

    started = asyncio.Event()

    async def blocked_operation():

        async with semaphore:

            started.set()

            await asyncio.sleep(60)

    task = asyncio.create_task(
        blocked_operation()
    )

    await started.wait()

    task.cancel()

    with pytest.raises(asyncio.CancelledError):
        await task

    acquired = 0

    try:

        for _ in range(MAX_PROVIDER_CONCURRENCY):

            await asyncio.wait_for(
                semaphore.acquire(),
                timeout=1,
            )

            acquired += 1

    finally:

        for _ in range(acquired):
            semaphore.release()


# ==========================================================
# Test 8: Multiple Event Loop Compatibility
# ==========================================================

def test_multiple_event_loops():

    async def scenario():

        service = SimulatedRoutingService(
            delay_ms=5,
        )

        engine = create_production_eta_engine(
            routing_service_instance=service,
        )

        results = await asyncio.gather(
            *(
                engine.calculate(build_eta_request())
                for _ in range(16)
            )
        )

        assert len(results) == 16

        assert (
            service.peak_active
            <= MAX_PROVIDER_CONCURRENCY
        )

    asyncio.run(scenario())

    asyncio.run(scenario())


# ==========================================================
# Test 9: Concurrent Matrix API
# ==========================================================

@pytest.mark.asyncio
async def test_matrix_api_concurrency():

    result = await benchmark(
        workload="matrix",
        concurrency=10,
        requests=10,
        delay_ms=5,
    )

    assert result["failed"] == 0

    assert result["provider_calls"] == 40

    assert (
        result["peak_provider_concurrency"]
        <= MAX_PROVIDER_CONCURRENCY
    )


# ==========================================================
# Test 10: Estimated Fallback API
# ==========================================================

@pytest.mark.asyncio
async def test_fallback_api_performance():

    result = await benchmark(
        workload="fallback",
        concurrency=5,
        requests=10,
        delay_ms=5,
    )

    assert result["failed"] == 0

    assert result["provider_calls"] == 10

    assert result["calls_per_request"] == 1.0
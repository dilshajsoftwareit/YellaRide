import asyncio

import pytest

from pydantic import ValidationError

from app.schemas.route_request import RouteRequest

from app.schemas.routing_profile import RoutingProvider

from app.schemas.provider_fallback import (
    FallbackPolicy,
    FailureType,
    AttemptStatus
)

from app.services.provider_fallback import (
    ProviderFallbackEngine
)

from app.services.provider_errors import (
    ProviderError,
    NoEligibleProviderError,
    AllProvidersFailedError,
    classify_http_error
)

from scripts.demo_provider_fallback import (
    create_synthetic_response
)


def make_request(**options):

    return RouteRequest(
        origin={
            "latitude": 17.6868,
            "longitude": 83.2185
        },
        destination={
            "latitude": 17.7215,
            "longitude": 83.3123
        },
        **options
    )


def make_policy(**options):

    defaults = {
        "timeout_seconds": 0.2,
        "max_retries": 1,
        "initial_backoff_seconds": 0,
        "total_timeout_seconds": 2
    }

    defaults.update(options)

    return FallbackPolicy(**defaults)


async def successful_handler(
    request,
    resolution
):

    return create_synthetic_response(
        request,
        resolution
    )


async def failing_handler(
    request,
    resolution
):

    raise ProviderError(
        FailureType.SERVER_ERROR,
        retryable=True
    )


async def rate_limited_handler(
    request,
    resolution
):

    raise ProviderError(
        FailureType.RATE_LIMIT,
        retryable=False
    )


async def slow_handler(
    request,
    resolution
):

    await asyncio.sleep(1)

    return create_synthetic_response(
        request,
        resolution
    )


async def invalid_handler(
    request,
    resolution
):

    return None


def make_engine(
    primary=successful_handler,
    secondary=successful_handler,
    policy=None
):

    return ProviderFallbackEngine(
        handlers={
            RoutingProvider.OSRM: primary,
            RoutingProvider.ORS: secondary
        },
        policy=policy or make_policy()
    )


def test_default_policy():

    policy = FallbackPolicy()

    assert policy.timeout_seconds == 3

    assert policy.max_retries == 1

    assert policy.total_timeout_seconds == 10


@pytest.mark.parametrize(
    "options",
    [
        {"timeout_seconds": 0},
        {"max_retries": -1},
        {"max_retries": 4},
        {"total_timeout_seconds": 0},
        {"initial_backoff_seconds": -1},
        {"backoff_multiplier": 0.5}
    ]
)
def test_invalid_policy(options):

    with pytest.raises(ValidationError):

        FallbackPolicy(**options)


@pytest.mark.parametrize(
    "status_code,failure_type,retryable",
    [
        (400, FailureType.BAD_REQUEST, False),
        (401, FailureType.AUTHENTICATION, False),
        (403, FailureType.AUTHENTICATION, False),
        (408, FailureType.TIMEOUT, True),
        (429, FailureType.RATE_LIMIT, False),
        (500, FailureType.SERVER_ERROR, True),
        (502, FailureType.SERVER_ERROR, True),
        (503, FailureType.SERVER_ERROR, True),
        (504, FailureType.TIMEOUT, True)
    ]
)
def test_http_error_classification(
    status_code,
    failure_type,
    retryable
):

    error = classify_http_error(status_code)

    assert error.failure_type == failure_type

    assert error.retryable == retryable


def test_backoff_calculation():

    engine = make_engine(
        policy=FallbackPolicy()
    )

    assert engine.calculate_backoff(1) == 0.25

    assert engine.calculate_backoff(2) == 0.5

    assert engine.calculate_backoff(3) == 1.0

    assert engine.calculate_backoff(4) == 1.0


def test_invalid_backoff_number():

    engine = make_engine()

    with pytest.raises(ValueError):

        engine.calculate_backoff(0)


def test_primary_provider_success():

    engine = make_engine()

    result = asyncio.run(
        engine.generate_route(make_request())
    )

    assert result.selected_provider == (
        RoutingProvider.OSRM
    )

    assert result.fallback_used is False

    assert result.total_attempts == 1


def test_primary_failure_fallback():

    engine = make_engine(
        primary=failing_handler
    )

    result = asyncio.run(
        engine.generate_route(make_request())
    )

    assert result.selected_provider == (
        RoutingProvider.ORS
    )

    assert result.fallback_used is True

    assert result.total_attempts == 3

    assert result.failed_attempts == 2


def test_non_retryable_failure():

    engine = make_engine(
        primary=rate_limited_handler
    )

    result = asyncio.run(
        engine.generate_route(make_request())
    )

    assert result.total_attempts == 2

    assert result.attempts[0].failure_type == (
        FailureType.RATE_LIMIT
    )


def test_provider_timeout():

    engine = make_engine(
        primary=slow_handler,
        policy=make_policy(
            timeout_seconds=0.02,
            max_retries=0
        )
    )

    result = asyncio.run(
        engine.generate_route(make_request())
    )

    assert result.selected_provider == (
        RoutingProvider.ORS
    )

    assert result.attempts[0].failure_type == (
        FailureType.TIMEOUT
    )


def test_retry_recovery():

    calls = 0

    async def recoverable_handler(
        request,
        resolution
    ):

        nonlocal calls

        calls += 1

        if calls == 1:

            raise ProviderError(
                FailureType.CONNECTION,
                retryable=True
            )

        return await successful_handler(
            request,
            resolution
        )

    engine = make_engine(
        primary=recoverable_handler
    )

    result = asyncio.run(
        engine.generate_route(make_request())
    )

    assert result.selected_provider == (
        RoutingProvider.OSRM
    )

    assert result.total_attempts == 2

    assert result.fallback_used is False


def test_invalid_response_fallback():

    engine = make_engine(
        primary=invalid_handler
    )

    result = asyncio.run(
        engine.generate_route(make_request())
    )

    assert result.selected_provider == (
        RoutingProvider.ORS
    )

    assert result.attempts[0].failure_type == (
        FailureType.INVALID_RESPONSE
    )


def test_all_providers_fail():

    engine = make_engine(
        primary=failing_handler,
        secondary=failing_handler
    )

    with pytest.raises(
        AllProvidersFailedError
    ) as error:

        asyncio.run(
            engine.generate_route(make_request())
        )

    assert len(error.value.attempts) == 4


def test_no_registered_providers():

    engine = ProviderFallbackEngine(
        handlers={}
    )

    with pytest.raises(NoEligibleProviderError):

        asyncio.run(
            engine.generate_route(make_request())
        )


def test_incompatible_provider_skipped():

    engine = make_engine()

    result = asyncio.run(
        engine.generate_route(
            make_request(profile="cycling")
        )
    )

    assert result.selected_provider == (
        RoutingProvider.ORS
    )

    assert result.total_attempts == 1

    assert result.fallback_used is False


def test_missing_compatible_provider():

    engine = ProviderFallbackEngine(
        handlers={
            RoutingProvider.OSRM: successful_handler
        }
    )

    with pytest.raises(NoEligibleProviderError):

        asyncio.run(
            engine.generate_route(
                make_request(profile="walking")
            )
        )


def test_overall_deadline():

    engine = make_engine(
        primary=slow_handler,
        secondary=slow_handler,
        policy=make_policy(
            timeout_seconds=1,
            total_timeout_seconds=0.03
        )
    )

    with pytest.raises(
        AllProvidersFailedError
    ) as error:

        asyncio.run(
            engine.generate_route(make_request())
        )

    assert error.value.deadline_exceeded is True


def test_attempt_metrics():

    engine = make_engine(
        primary=failing_handler
    )

    result = asyncio.run(
        engine.generate_route(make_request())
    )

    assert result.total_duration_ms >= 0

    assert all(
        attempt.duration_ms >= 0
        for attempt in result.attempts
    )

    assert result.attempts[-1].status == (
        AttemptStatus.SUCCESS
    )


def test_unexpected_error_propagates():

    async def broken_handler(
        request,
        resolution
    ):

        raise RuntimeError(
            "Unexpected programming error"
        )

    engine = make_engine(
        primary=broken_handler
    )

    with pytest.raises(RuntimeError):

        asyncio.run(
            engine.generate_route(make_request())
        )


def test_cancellation_propagates():

    async def cancelled_handler(
        request,
        resolution
    ):

        raise asyncio.CancelledError()

    engine = make_engine(
        primary=cancelled_handler
    )

    with pytest.raises(asyncio.CancelledError):

        asyncio.run(
            engine.generate_route(make_request())
        )


def test_request_remains_unchanged():

    request = make_request()

    original = request.model_dump()

    engine = make_engine(
        primary=failing_handler
    )

    asyncio.run(
        engine.generate_route(request)
    )

    assert request.model_dump() == original


def test_invalid_vehicle_profile():

    engine = make_engine()

    with pytest.raises(ValueError):

        asyncio.run(
            engine.generate_route(
                make_request(profile="cycling"),
                vehicle="bike"
            )
        )


def test_provider_metadata_mismatch():

    async def wrong_provider_handler(
        request,
        resolution
    ):

        response = create_synthetic_response(
            request,
            resolution
        )

        metadata = response.metadata.model_copy(
            update={"provider": "wrong-provider"}
        )

        return response.model_copy(
            update={"metadata": metadata}
        )

    engine = make_engine(
        primary=wrong_provider_handler
    )

    result = asyncio.run(
        engine.generate_route(make_request())
    )

    assert result.selected_provider == (
        RoutingProvider.ORS
    )

    assert result.attempts[0].failure_type == (
        FailureType.INVALID_RESPONSE
    )
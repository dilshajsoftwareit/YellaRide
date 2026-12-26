import asyncio
import logging
import time

from typing import Awaitable, Callable, Mapping

from app.services.route_validator import RouteValidator

from pydantic import ValidationError

from app.schemas.route_request import RouteRequest

from app.schemas.route_response import RouteResponse

from app.schemas.routing_profile import (
    RoutingProvider,
    ProfileResolution
)

from app.schemas.provider_fallback import (
    FallbackPolicy,
    FallbackResult,
    ProviderAttempt,
    AttemptStatus,
    FailureType
)

from app.services.routing_profiles import (
    get_eligible_providers,
    resolve_routing_profile
)

from app.services.waypoint_manager import (
    validate_route_legs
)

from app.services.provider_errors import (
    ProviderError,
    NoEligibleProviderError,
    AllProvidersFailedError
)


logger = logging.getLogger(__name__)


RouteHandler = Callable[
    [RouteRequest, ProfileResolution],
    Awaitable[RouteResponse]
]


class ProviderFallbackEngine:

    def __init__(
        self,
        handlers: Mapping[
            RoutingProvider,
            RouteHandler
        ],
        policy: FallbackPolicy | None = None,
        validator: RouteValidator | None = None
    ):

        self.handlers = dict(handlers)

        self.policy = policy or FallbackPolicy()

        self.validator = validator or RouteValidator()

    def calculate_backoff(
        self,
        retry_number: int
    ) -> float:

        if retry_number < 1:

            raise ValueError(
                "Retry number must be at least 1"
            )

        delay = (
            self.policy.initial_backoff_seconds
            * self.policy.backoff_multiplier
            ** (retry_number - 1)
        )

        return min(
            delay,
            self.policy.max_backoff_seconds
        )

    def get_available_providers(
        self,
        request: RouteRequest
    ) -> list[RoutingProvider]:

        return [
            provider
            for provider in get_eligible_providers(
                request
            )
            if provider in self.handlers
        ]

    def validate_response(
        self,
        request: RouteRequest,
        response: RouteResponse,
        provider: RoutingProvider
    ) -> RouteResponse:

        if not isinstance(response, RouteResponse):

            raise ProviderError(
                FailureType.INVALID_RESPONSE
            )

        try:

            response = RouteResponse.model_validate(
                response.model_dump()
            )

            if response.metadata.provider != provider.value:

                raise ValueError(
                    "Response provider mismatch"
                )

        except (ValidationError, ValueError) as error:

            raise ProviderError(
                FailureType.INVALID_RESPONSE,
                retryable=False
            ) from error

        report = self.validator.validate_response(
            request,
            response
        )

        if not report.is_valid:

            logger.warning(
                "Route validation failed: "
                "provider=%s errors=%s warnings=%s score=%s codes=%s",
                provider.value,
                report.error_count,
                report.warning_count,
                report.quality_score,
                [
                    issue.code.value
                    for issue in report.issues
                ]
            )

            raise ProviderError(
                FailureType.INVALID_RESPONSE,
                retryable=False
            )

        if report.warning_count > 0:

            logger.warning(
                "Route accepted with warnings: "
                "provider=%s warnings=%s score=%s",
                provider.value,
                report.warning_count,
                report.quality_score
            )

        else:

            logger.info(
                "Route validation passed: "
                "provider=%s score=%s",
                provider.value,
                report.quality_score
            )

        return response

    async def execute_attempt(
        self,
        provider: RoutingProvider,
        request: RouteRequest,
        resolution: ProfileResolution,
        timeout_seconds: float
    ) -> RouteResponse:

        handler = self.handlers[provider]

        try:

            response = await asyncio.wait_for(
                handler(request, resolution),
                timeout=timeout_seconds
            )

        except asyncio.TimeoutError as error:

            raise ProviderError(
                FailureType.TIMEOUT,
                retryable=True
            ) from error

        except ConnectionError as error:

            raise ProviderError(
                FailureType.CONNECTION,
                retryable=True
            ) from error

        return self.validate_response(
            request,
            response,
            provider
        )

    async def generate_route(
        self,
        request: RouteRequest,
        vehicle: str | None = None
    ) -> FallbackResult:

        started_at = time.monotonic()

        deadline = (
            started_at
            + self.policy.total_timeout_seconds
        )

        providers = self.get_available_providers(
            request
        )

        if not providers:

            raise NoEligibleProviderError(
                "No compatible registered providers"
            )

        attempts = []

        for provider_index, provider in enumerate(
            providers
        ):

            resolution = resolve_routing_profile(
                request,
                provider,
                vehicle
            )

            max_attempts = (
                self.policy.max_retries + 1
            )

            for attempt_number in range(
                1,
                max_attempts + 1
            ):

                remaining_time = (
                    deadline - time.monotonic()
                )

                if remaining_time <= 0:

                    raise AllProvidersFailedError(
                        attempts,
                        deadline_exceeded=True
                    )

                attempt_timeout = min(
                    self.policy.timeout_seconds,
                    remaining_time
                )

                attempt_started = time.monotonic()

                try:

                    response = await self.execute_attempt(
                        provider,
                        request,
                        resolution,
                        attempt_timeout
                    )

                except ProviderError as error:

                    duration_ms = (
                        time.monotonic()
                        - attempt_started
                    ) * 1000

                    attempts.append(
                        ProviderAttempt(
                            provider=provider,
                            attempt_number=attempt_number,
                            status=AttemptStatus.FAILED,
                            duration_ms=duration_ms,
                            failure_type=error.failure_type,
                            retryable=error.retryable
                        )
                    )

                    logger.warning(
                        "Routing attempt failed: "
                        "provider=%s attempt=%s "
                        "failure=%s duration_ms=%.2f",
                        provider.value,
                        attempt_number,
                        error.failure_type.value,
                        duration_ms
                    )

                    if time.monotonic() >= deadline:

                        raise AllProvidersFailedError(
                            attempts,
                            deadline_exceeded=True
                        )

                    if not error.retryable:

                        break

                    if attempt_number >= max_attempts:

                        break

                    delay = self.calculate_backoff(
                        attempt_number
                    )

                    remaining_time = (
                        deadline - time.monotonic()
                    )

                    if delay >= remaining_time:

                        break

                    await asyncio.sleep(delay)

                    continue

                duration_ms = (
                    time.monotonic()
                    - attempt_started
                ) * 1000

                attempts.append(
                    ProviderAttempt(
                        provider=provider,
                        attempt_number=attempt_number,
                        status=AttemptStatus.SUCCESS,
                        duration_ms=duration_ms
                    )
                )

                if time.monotonic() >= deadline:

                    raise AllProvidersFailedError(
                        attempts,
                        deadline_exceeded=True
                    )

                total_duration_ms = (
                    time.monotonic() - started_at
                ) * 1000

                logger.info(
                    "Routing successful: "
                    "provider=%s fallback=%s "
                    "attempts=%s duration_ms=%.2f",
                    provider.value,
                    provider_index > 0,
                    len(attempts),
                    total_duration_ms
                )

                return FallbackResult(
                    response=response,
                    selected_provider=provider,
                    fallback_used=provider_index > 0,
                    attempts=attempts,
                    total_duration_ms=total_duration_ms
                )

            logger.info(
                "Routing provider exhausted: %s",
                provider.value
            )

        raise AllProvidersFailedError(
            attempts,
            deadline_exceeded=(
                time.monotonic() >= deadline
            )
        )
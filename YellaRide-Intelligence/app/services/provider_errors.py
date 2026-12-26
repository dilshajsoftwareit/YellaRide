from app.schemas.provider_fallback import (
    FailureType,
    ProviderAttempt
)


class ProviderError(Exception):

    def __init__(
        self,
        failure_type: FailureType,
        retryable: bool = False
    ):

        self.failure_type = failure_type

        self.retryable = retryable

        super().__init__(failure_type.value)


class NoEligibleProviderError(Exception):

    pass


class AllProvidersFailedError(Exception):

    def __init__(
        self,
        attempts: list[ProviderAttempt],
        deadline_exceeded: bool = False
    ):

        self.attempts = attempts.copy()

        self.deadline_exceeded = deadline_exceeded

        message = (
            "Routing deadline exceeded"
            if deadline_exceeded
            else "All eligible routing providers failed"
        )

        super().__init__(message)


def classify_http_error(
    status_code: int
) -> ProviderError:

    if status_code == 429:

        return ProviderError(
            FailureType.RATE_LIMIT,
            retryable=False
        )

    if status_code in (401, 403):

        return ProviderError(
            FailureType.AUTHENTICATION,
            retryable=False
        )

    if status_code in (408, 504):

        return ProviderError(
            FailureType.TIMEOUT,
            retryable=True
        )

    if status_code in (500, 502, 503):

        return ProviderError(
            FailureType.SERVER_ERROR,
            retryable=True
        )

    if 400 <= status_code < 500:

        return ProviderError(
            FailureType.BAD_REQUEST,
            retryable=False
        )

    return ProviderError(
        FailureType.PROVIDER_ERROR,
        retryable=False
    )

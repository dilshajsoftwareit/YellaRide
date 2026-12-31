from enum import Enum

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.routing_profile import RoutingProvider
from app.schemas.route_response import RouteResponse


class FailureType(str, Enum):

    TIMEOUT = "timeout"
    CONNECTION = "connection"
    SERVER_ERROR = "server_error"
    RATE_LIMIT = "rate_limit"
    AUTHENTICATION = "authentication"
    BAD_REQUEST = "bad_request"
    INVALID_RESPONSE = "invalid_response"
    NO_ROUTE = "no_route"
    PROVIDER_ERROR = "provider_error"


class AttemptStatus(str, Enum):

    SUCCESS = "success"
    FAILED = "failed"


class FallbackPolicy(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        frozen=True,
        allow_inf_nan=False
    )

    timeout_seconds: float = Field(
        default=3.0,
        gt=0,
        le=60
    )

    max_retries: int = Field(
        default=1,
        ge=0,
        le=3
    )

    initial_backoff_seconds: float = Field(
        default=0.25,
        ge=0,
        le=10
    )

    backoff_multiplier: float = Field(
        default=2.0,
        ge=1,
        le=5
    )

    max_backoff_seconds: float = Field(
        default=1.0,
        ge=0,
        le=10
    )

    total_timeout_seconds: float = Field(
        default=10.0,
        gt=0,
        le=120
    )


class ProviderAttempt(BaseModel):

    provider: RoutingProvider

    attempt_number: int = Field(ge=1)

    status: AttemptStatus

    duration_ms: float = Field(ge=0)

    failure_type: FailureType | None = None

    retryable: bool = False


class FallbackResult(BaseModel):

    response: RouteResponse

    selected_provider: RoutingProvider

    fallback_used: bool = False

    attempts: list[ProviderAttempt]

    total_duration_ms: float = Field(ge=0)

    @property
    def total_attempts(self) -> int:

        return len(self.attempts)

    @property
    def failed_attempts(self) -> int:

        return sum(
            attempt.status == AttemptStatus.FAILED
            for attempt in self.attempts
        )

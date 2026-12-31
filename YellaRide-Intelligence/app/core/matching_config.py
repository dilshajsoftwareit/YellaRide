from math import isclose, isfinite
from typing import Literal
from urllib.parse import urlparse

from pydantic import BaseModel, Field, SecretStr, model_validator


class MatchingSettings(BaseModel):
    MATCHING_TOKEN: SecretStr = SecretStr("")
    SPRING_TOKEN: SecretStr = SecretStr("")
    SPRING_URL: str = ""
    DEFAULT_SEARCH_RADIUS_KM: float = Field(5, gt=0)
    MAX_SEARCH_RADIUS_KM: float = Field(20, gt=0, le=100)
    SEARCH_RADII: str = "2,3,5,10"
    MAX_DRIVER_CANDIDATES: int = Field(20, ge=1, le=50)
    MATCH_SEARCH_DEPTH: int = Field(100, ge=1, le=100)
    MATCH_PROGRESSIVE_BATCH: int = Field(100, ge=1, le=100)
    MATCH_MAX_SEARCH_DEPTH: int = Field(500, ge=1, le=5000)
    MATCH_SHARED_LIMITS: bool = False
    TOP_K_DRIVERS: int = Field(5, ge=1)
    ETA_WEIGHT: float = 0.35
    DISTANCE_WEIGHT: float = 0.20
    ACCEPTANCE_WEIGHT: float = 0.20
    RELIABILITY_WEIGHT: float = 0.15
    IDLE_PRIORITY_WEIGHT: float = 0.10
    DRIVER_LOCATION_MAX_AGE_SECONDS: int = Field(60, ge=1, le=120)
    DRIVER_OFFER_TIMEOUT_SECONDS: int = Field(15, ge=1, le=300)
    MAX_MATCHING_RETRIES: int = Field(3, ge=0, le=20)
    MATCHING_STRATEGY: Literal["greedy", "hungarian", "hungarian_coverage"] = "greedy"
    APPROVED_MODEL_SHA256: str = Field("", pattern=r"^([a-f0-9]{64})?$")
    ML_INFERENCE_ENABLED: bool = False
    MODEL_VERSION: str = Field("", pattern=r"^[a-zA-Z0-9_-]{0,64}$")
    MATCH_TIMEOUT: float = Field(8, gt=0, le=60)
    PAIR_TIMEOUT: float = Field(3, gt=0, le=30)
    MATCHING_RPM: int = Field(600, gt=0)
    LOCATION_RPM: int = Field(6000, gt=0)
    MATCHING_ROUTE_TABLE: bool = True
    RETENTION_DAYS: int = Field(90, ge=1)
    MIN_MATCH_SCORE: float = Field(0.25, ge=0, le=1)
    EXCLUDE_FAILED_DRIVERS: bool = True

    @property
    def weights(self):
        return (
            self.ETA_WEIGHT,
            self.DISTANCE_WEIGHT,
            self.ACCEPTANCE_WEIGHT,
            self.RELIABILITY_WEIGHT,
            self.IDLE_PRIORITY_WEIGHT,
        )

    @property
    def radii(self):
        return sorted(
            set(map(float, self.SEARCH_RADII.split(",")))
            | {self.DEFAULT_SEARCH_RADIUS_KM}
        )

    @model_validator(mode="after")
    def valid_matching(self):
        if not isclose(sum(self.weights), 1) or not all(
            0 <= w <= 1 for w in self.weights
        ):
            raise ValueError("Invalid matching weights")
        if self.TOP_K_DRIVERS > self.MAX_DRIVER_CANDIDATES or not all(
            isfinite(x) and 0 < x <= self.MAX_SEARCH_RADIUS_KM for x in self.radii
        ):
            raise ValueError("Invalid candidate bounds")
        if self.MATCH_SEARCH_DEPTH > self.MATCH_MAX_SEARCH_DEPTH:
            raise ValueError("Initial search depth cannot exceed maximum search depth")
        for secret in (self.MATCHING_TOKEN, self.SPRING_TOKEN):
            if secret and len(secret.get_secret_value()) < 32:
                raise ValueError("Use at least 32 characters for service tokens")
        if self.SPRING_URL:
            u = urlparse(self.SPRING_URL)
            if (
                u.scheme != "https"
                or not u.hostname
                or u.username is not None
                or u.query or u.fragment
                or self.SPRING_TOKEN == self.MATCHING_TOKEN
                or not self.SPRING_TOKEN
            ):
                raise ValueError("Authenticated HTTPS Spring endpoint required")
        return self

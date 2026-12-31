from pydantic import BaseModel, ConfigDict, Field


class RouteCacheConfig(BaseModel):

    model_config = ConfigDict(
        extra="forbid",
        frozen=True,
        allow_inf_nan=False
    )

    enabled: bool = True

    namespace: str = Field(
        default="yellaride:route:v1",
        min_length=1
    )

    driving_ttl_seconds: int = Field(
        default=300,
        gt=0
    )

    cycling_ttl_seconds: int = Field(
        default=600,
        gt=0
    )

    walking_ttl_seconds: int = Field(
        default=600,
        gt=0
    )

    operation_timeout_seconds: float = Field(
        default=0.2,
        gt=0,
        le=10
    )

    max_entry_bytes: int = Field(
        default=2_000_000,
        gt=0
    )


class RouteCacheStats(BaseModel):

    hits: int = 0

    misses: int = 0

    writes: int = 0

    errors: int = 0

    invalidations: int = 0

    corrupted_entries: int = 0

    bypasses: int = 0

    @property
    def total_lookups(self) -> int:

        return self.hits + self.misses

    @property
    def hit_rate(self) -> float:

        if self.total_lookups == 0:

            return 0.0

        return round(
            self.hits / self.total_lookups * 100,
            2
        )

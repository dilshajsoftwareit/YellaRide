import asyncio
import hashlib
import json
import logging

from pydantic import ValidationError

from redis.exceptions import RedisError

from app.schemas.route_request import RouteRequest

from app.schemas.route_response import RouteResponse

from app.schemas.route_cache import (
    RouteCacheConfig,
    RouteCacheStats
)

from app.services.routing_profiles import (
    normalize_profile
)


logger = logging.getLogger(__name__)


class RouteCache:

    def __init__(
        self,
        redis_client,
        config: RouteCacheConfig | None = None
    ):

        self.redis = redis_client

        self.config = config or RouteCacheConfig()

        self.stats = RouteCacheStats()

    def generate_key(
        self,
        request: RouteRequest,
        vehicle: str | None = None,
        providers: tuple[str, ...] = ()
    ) -> str:

        payload = {
            "request": request.model_dump(
                mode="json"
            ),
            "vehicle": vehicle,
            "providers": providers
        }

        canonical_json = json.dumps(
            payload,
            sort_keys=True,
            separators=(",", ":"),
            allow_nan=False
        )

        digest = hashlib.sha256(
            canonical_json.encode("utf-8")
        ).hexdigest()

        return (
            f"{self.config.namespace}:{digest}"
        )

    def get_ttl(
        self,
        profile
    ) -> int:

        profile = normalize_profile(profile)

        ttl_mapping = {
            "driving":
                self.config.driving_ttl_seconds,

            "cycling":
                self.config.cycling_ttl_seconds,

            "walking":
                self.config.walking_ttl_seconds
        }

        return ttl_mapping[profile]

    async def get(
        self,
        key: str
    ) -> RouteResponse | None:

        if not self.config.enabled:

            self.stats.bypasses += 1

            return None

        try:

            cached_data = await asyncio.wait_for(
                self.redis.get(key),
                timeout=(
                    self.config.operation_timeout_seconds
                )
            )

        except (
            RedisError,
            asyncio.TimeoutError,
            OSError
        ):

            self.stats.errors += 1

            logger.warning(
                "Route cache lookup unavailable"
            )

            return None

        if cached_data is None:

            self.stats.misses += 1

            return None

        try:

            if isinstance(cached_data, str):

                cached_data = cached_data.encode(
                    "utf-8"
                )

            if not isinstance(cached_data, bytes):

                raise ValueError(
                    "Invalid cache data type"
                )

            if len(cached_data) > (
                self.config.max_entry_bytes
            ):

                raise ValueError(
                    "Cache entry too large"
                )

            response = RouteResponse.model_validate_json(
                cached_data
            )

        except (ValidationError, ValueError):

            self.stats.corrupted_entries += 1

            self.stats.misses += 1

            logger.warning(
                "Invalid route cache entry"
            )

            await self.invalidate(key)

            return None

        self.stats.hits += 1

        return response

    async def set(
        self,
        key: str,
        response: RouteResponse
    ) -> bool:

        if not self.config.enabled:

            return False

        ttl = self.get_ttl(
            response.metadata.profile
        )

        payload = response.model_dump_json()

        if len(payload.encode("utf-8")) > (
            self.config.max_entry_bytes
        ):

            logger.warning(
                "Route cache entry exceeds size limit"
            )

            return False

        try:

            result = await asyncio.wait_for(
                self.redis.set(
                    key,
                    payload,
                    ex=ttl
                ),
                timeout=(
                    self.config.operation_timeout_seconds
                )
            )

            if result:

                self.stats.writes += 1

                return True

            return False

        except (
            RedisError,
            asyncio.TimeoutError,
            OSError
        ):

            self.stats.errors += 1

            logger.warning(
                "Route cache write unavailable"
            )

            return False

    async def invalidate(
        self,
        key: str
    ) -> bool:

        if not self.config.enabled:

            return False

        try:

            deleted = await asyncio.wait_for(
                self.redis.delete(key),
                timeout=(
                    self.config.operation_timeout_seconds
                )
            )

            if deleted:

                self.stats.invalidations += deleted

            return bool(deleted)

        except (
            RedisError,
            asyncio.TimeoutError,
            OSError
        ):

            self.stats.errors += 1

            logger.warning(
                "Route cache invalidation unavailable"
            )

            return False

    def reject_hit(self) -> None:

        self.stats.hits -= 1

        self.stats.misses += 1

        self.stats.corrupted_entries += 1

    def get_stats(self) -> dict:

        result = self.stats.model_dump()

        result["total_lookups"] = (
            self.stats.total_lookups
        )

        result["hit_rate"] = (
            self.stats.hit_rate
        )

        return result

    def reset_stats(self) -> None:

        self.stats = RouteCacheStats()

import asyncio
import hashlib
import json
import logging

from typing import List, Optional

from redis.exceptions import RedisError

from app.services.cache_service import cache_service

from .cache import RouteCache
from .cache_serializer import (
    serialize_routes,
    deserialize_routes,
)
from .models import (
    RouteCandidate,
    RouteOptimizationRequest,
)


logger = logging.getLogger(__name__)


class DistributedRouteCache:

    delete_invalid = True
    NAMESPACE = "yellaride:optimization:v1"

    def __init__(
        self,
        ttl_seconds: int = 300,
        local_cache: Optional[RouteCache] = None,
        redis_service=None,
    ):

        if type(ttl_seconds) is not int or ttl_seconds <= 0:
            raise ValueError("Invalid Redis cache TTL")

        self.ttl_seconds = ttl_seconds

        self.local_cache = (
            local_cache
            if local_cache is not None
            else RouteCache(
                ttl_seconds=ttl_seconds,
                max_entries=1000,
            )
        )

        self.redis_service = (
            redis_service
            if redis_service is not None
            else cache_service
        )

        self.redis_hits = 0
        self.local_hits = 0
        self.misses = 0
        self.redis_write_failures = 0
        self.redis_read_errors = 0
        self.invalid_entries = 0

    def build_key(
        self,
        request: RouteOptimizationRequest,
        provider: str,
    ) -> str:

        payload = {
            "provider": provider,
            "origin": {
                "latitude": request.origin.latitude,
                "longitude": request.origin.longitude,
            },
            "destination": {
                "latitude": request.destination.latitude,
                "longitude": request.destination.longitude,
            },
            "alternatives": request.alternatives,
            "preference": request.preference.value,
        }

        encoded = json.dumps(
            payload,
            sort_keys=True,
            separators=(",", ":"),
        )

        digest = hashlib.sha256(
            encoded.encode("utf-8")
        ).hexdigest()

        return f"{self.NAMESPACE}:{digest}"

    def decode(self, data, key):
        return deserialize_routes(data)

    async def get(
        self,
        key: str,
    ) -> Optional[List[RouteCandidate]]:

        try:

            data = await asyncio.wait_for(self.redis_service.get(key), 0.75)

        except (RedisError, OSError, asyncio.TimeoutError):

            self.redis_read_errors += 1

            logger.warning("Redis cache unavailable")

            data = None

        if data is not None:

            try:

                routes = self.decode(data, key)

                if not routes:
                    raise ValueError("Empty cached routes")

                self.redis_hits += 1

                return routes

            except (
                KeyError,
                TypeError,
                ValueError,
                OverflowError,
                AttributeError,
            ):

                self.invalid_entries += 1

                logger.warning("Invalid Redis cache entry")

                try:
                    if self.delete_invalid:
                        await self.redis_service.delete(key)
                except (RedisError, OSError, asyncio.TimeoutError):
                    pass

        # Local cache is used when Redis has no usable data.
        routes = self.local_cache.get((key,))

        if routes is not None:

            self.local_hits += 1

            return routes

        self.misses += 1

        return None

    async def set(
        self,
        key: str,
        routes: List[RouteCandidate],
    ) -> None:

        if not routes:
            return

        data = serialize_routes(routes)

        # Preserve only raw route data in both caches.
        self.local_cache.set(
            (key,),
            deserialize_routes(data),
        )

        try:

            success = await asyncio.wait_for(self.redis_service.set(
                key,
                data,
                ttl=self.ttl_seconds,
            ), 0.75)

            if not success:

                self.redis_write_failures += 1

                logger.warning(
                    "Redis write failed; local cache retained"
                )

        except (RedisError, OSError, asyncio.TimeoutError):

            self.redis_write_failures += 1

            logger.warning(
                "Redis unavailable; local cache retained"
            )

    def stats(self) -> dict:

        total = (
            self.redis_hits
            + self.local_hits
            + self.misses
        )

        hits = self.redis_hits + self.local_hits

        return {
            "redis_hits": self.redis_hits,
            "local_hits": self.local_hits,
            "misses": self.misses,
            "redis_read_errors": self.redis_read_errors,
            "redis_write_failures": self.redis_write_failures,
            "invalid_entries": self.invalid_entries,
            "hit_rate_percent": round(
                hits / total * 100 if total else 0,
                2,
            ),
            "local_cache": self.local_cache.stats(),
        }
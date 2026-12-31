import time

from redis.exceptions import RedisError

from app.schemas.route_request import RouteRequest

from app.schemas.routing_profile import RoutingProvider

from app.schemas.route_cache import RouteCacheConfig

from app.schemas.provider_fallback import FallbackPolicy

from app.services.route_cache import RouteCache

from app.services.cached_routing import CachedRoutingService

from app.services.provider_fallback import ProviderFallbackEngine

from scripts.demo_provider_fallback import (
    create_synthetic_response
)


class FakeRedis:

    def __init__(self):

        self.storage = {}

        self.expirations = {}

        self.available = True

    def check_connection(self):

        if not self.available:

            raise RedisError(
                "Simulated Redis connection failure"
            )

    async def get(self, key):

        self.check_connection()

        expires_at = self.expirations.get(key)

        if (
            expires_at is not None
            and time.monotonic() >= expires_at
        ):

            self.storage.pop(key, None)

            self.expirations.pop(key, None)

            return None

        return self.storage.get(key)

    async def set(self, key, value, ex=None):

        self.check_connection()

        self.storage[key] = value

        if ex is not None:

            self.expirations[key] = (
                time.monotonic() + ex
            )

        else:

            self.expirations.pop(key, None)

        return True

    async def delete(self, key):

        self.check_connection()

        existed = key in self.storage

        self.storage.pop(key, None)

        self.expirations.pop(key, None)

        return int(existed)


def make_request(**options):

    values = {
        "origin": {
            "latitude": 17.6868,
            "longitude": 83.2185
        },
        "destination": {
            "latitude": 17.7215,
            "longitude": 83.3123
        },
        "profile": "driving"
    }

    values.update(options)

    return RouteRequest(**values)


def make_routing_service(
    handlers=None,
    config=None
):

    redis_client = FakeRedis()

    provider_calls = []

    async def default_handler(
        request,
        resolution
    ):

        provider_calls.append(
            resolution.provider.value
        )

        return create_synthetic_response(
            request,
            resolution
        )

    if handlers is None:

        handlers = {
            RoutingProvider.OSRM: default_handler,
            RoutingProvider.ORS: default_handler
        }

    cache = RouteCache(
        redis_client,
        config or RouteCacheConfig()
    )

    engine = ProviderFallbackEngine(
        handlers=handlers,
        policy=FallbackPolicy(
            max_retries=0
        )
    )

    service = CachedRoutingService(
        cache=cache,
        fallback_engine=engine
    )

    return (
        service,
        cache,
        redis_client,
        provider_calls
    )
import asyncio
import os

from redis.asyncio import Redis

from app.cache.redis_client import redis_client

from app.schemas.route_request import RouteRequest

from app.schemas.routing_profile import RoutingProvider

from app.schemas.route_cache import RouteCacheConfig

from app.services.route_cache import RouteCache

from app.services.cached_routing import (
    CachedRoutingService
)

from app.services.provider_fallback import (
    ProviderFallbackEngine
)

from scripts.demo_provider_fallback import (
    create_synthetic_response
)


provider_calls = 0


async def simulated_provider(
    request,
    resolution
):

    global provider_calls

    provider_calls += 1

    await asyncio.sleep(0.3)

    return create_synthetic_response(
        request,
        resolution
    )


async def main():

    redis_url = os.getenv(
        "REDIS_URL",
        "redis://localhost:6379/0"
    )

    redis_client = Redis.from_url(
        redis_url,
        decode_responses=True,
        socket_connect_timeout=1,
        socket_timeout=1
    )

    try:

        await redis_client.ping()

        cache = RouteCache(
            redis_client,
            RouteCacheConfig(
                namespace="yellaride:route:demo:v1",
                driving_ttl_seconds=30
            )
        )

        engine = ProviderFallbackEngine(
            handlers={
                RoutingProvider.OSRM:
                    simulated_provider,

                RoutingProvider.ORS:
                    simulated_provider
            }
        )

        service = CachedRoutingService(
            cache,
            engine
        )

        request = RouteRequest(
            origin={
                "latitude": 17.6868,
                "longitude": 83.2185
            },
            destination={
                "latitude": 17.7215,
                "longitude": 83.3123
            }
        )

        key = service.prepare_cache_key(
            request,
            vehicle="car"
        )

        await cache.invalidate(key)

        cache.reset_stats()

        print("=" * 60)

        print("YellaRide Route Cache Demonstration")

        print("=" * 60)

        print("\nCache key:")

        print(key)

        for number in range(1, 4):

            response = await service.generate_route(
                request,
                vehicle="car"
            )

            print(f"\nRequest {number}")

            print(
                "Cached:",
                response.metadata.cached
            )

            print(
                "Provider:",
                response.metadata.provider
            )

            print(
                "Processing time:",
                round(
                    response.metadata.processing_time_ms,
                    2
                ),
                "ms"
            )

        print("\nRedis TTL:")

        print(
            await redis_client.ttl(key),
            "seconds"
        )

        print("\nProvider calls:", provider_calls)

        print("\nCache statistics:")

        for name, value in cache.get_stats().items():

            print(f"{name}: {value}")

        print("\nInvalidating route...")

        await service.invalidate_route(
            request,
            vehicle="car"
        )

        response = await service.generate_route(
            request,
            vehicle="car"
        )

        print(
            "Cached after invalidation:",
            response.metadata.cached
        )

        print(
            "Total provider calls:",
            provider_calls
        )

        await cache.invalidate(key)

        print("\nRoute cache demonstration completed")

    finally:

        await redis_client.aclose()


if __name__ == "__main__":

    asyncio.run(main())
import asyncio

from app.services.cache_service import cache_service
from app.cache.redis_client import redis_client


async def main():
    try:
        data = {
            "city": "Visakhapatnam",
            "latitude": 17.6868,
            "longitude": 83.2185
        }

        result = await cache_service.set(
            "yellaride:test",
            data,
            ttl=60
        )

        print("Cache stored:", result)

        cached = await cache_service.get("yellaride:test")

        print("Cached data:", cached)

        deleted = await cache_service.delete("yellaride:test")

        print("Cache deleted:", deleted)

        print(
            "After deletion:",
            await cache_service.get("yellaride:test")
        )

    finally:
        await redis_client.aclose()


asyncio.run(main())
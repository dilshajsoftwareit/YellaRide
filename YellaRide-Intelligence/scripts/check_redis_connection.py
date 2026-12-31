import asyncio

from app.cache.redis_client import redis_client


async def main():

    print("=" * 50)
    print("YellaRide Redis Connection Test")
    print("=" * 50)

    try:

        result = await asyncio.wait_for(
            redis_client.ping(),
            timeout=5
        )

        print("Redis connection:", result)

        if result:

            print("Status: Redis is connected")

    except Exception as error:

        print("Status: Connection failed")

        print("Error type:", type(error).__name__)

        print("Error:", error)

    finally:

        await redis_client.aclose()


if __name__ == "__main__":

    asyncio.run(main())

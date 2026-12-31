import json
import logging

from redis.exceptions import RedisError
from app.core.matching_monitoring import metrics
from app.cache.redis_client import redis_client

logger = logging.getLogger(__name__)


class CacheService:

    async def get(self, key: str):
        try:
            data = await redis_client.get(key)

            if data is None:
                return None

            return json.loads(data)

        except (RedisError, ValueError):
            metrics.count("redis_read_failures")
            logger.warning("Cache read failed")
            return None

    async def set(self, key: str, value, ttl: int = 3600):
        try:
            await redis_client.set(
                key,
                json.dumps(value),
                ex=ttl
            )
            return True

        except RedisError:
            metrics.count("redis_write_failures")
            logger.warning("Cache write failed")
            return False

    async def delete(self, key: str):
        try:
            await redis_client.delete(key)
            return True

        except RedisError:
            logger.warning("Cache deletion failed")
            return False


cache_service = CacheService()

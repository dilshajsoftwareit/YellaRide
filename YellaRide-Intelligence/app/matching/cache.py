import asyncio

from app.services.cache_service import cache_service
from app.core.matching_monitoring import metrics


async def cached(key, schema):
    try:
        value = await asyncio.wait_for(cache_service.get("yr:adm:" + key), 0.08)
        result = schema.model_validate(value) if value else None
        metrics.count("cache_hit" if result else "cache_miss")
        return result
    except (TimeoutError, ValueError, RuntimeError):
        metrics.count("cache_read_errors")
        return None


async def save(key, model):
    try:
        await asyncio.wait_for(
            cache_service.set("yr:adm:" + key, model.model_dump(mode="json"), ttl=30),
            0.08,
        )
    except (TimeoutError, RuntimeError):
        metrics.count("cache_write_errors")

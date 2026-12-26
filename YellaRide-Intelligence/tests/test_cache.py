import json
import pytest

from unittest.mock import AsyncMock, patch
from app.services.cache_service import cache_service


@pytest.mark.asyncio
async def test_cache_hit():

    data = {
        "city": "Visakhapatnam",
        "latitude": 17.6868,
        "longitude": 83.2185
    }

    with patch(
        "app.services.cache_service.redis_client"
    ) as mock_redis:

        mock_redis.get = AsyncMock(
            return_value=json.dumps(data)
        )

        result = await cache_service.get(
            "yellaride:test"
        )

        assert result == data

        mock_redis.get.assert_awaited_once_with(
            "yellaride:test"
        )


@pytest.mark.asyncio
async def test_cache_miss():

    with patch(
        "app.services.cache_service.redis_client"
    ) as mock_redis:

        mock_redis.get = AsyncMock(
            return_value=None
        )

        result = await cache_service.get(
            "yellaride:missing"
        )

        assert result is None

        mock_redis.get.assert_awaited_once_with(
            "yellaride:missing"
        )


@pytest.mark.asyncio
async def test_cache_set():

    data = {
        "city": "Hyderabad",
        "latitude": 17.3850,
        "longitude": 78.4867
    }

    with patch(
        "app.services.cache_service.redis_client"
    ) as mock_redis:

        mock_redis.set = AsyncMock(
            return_value=True
        )

        result = await cache_service.set(
            "yellaride:test",
            data,
            ttl=60
        )

        assert result is True

        mock_redis.set.assert_awaited_once_with(
            "yellaride:test",
            json.dumps(data),
            ex=60
        )
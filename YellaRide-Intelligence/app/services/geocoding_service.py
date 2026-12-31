import asyncio
import time
import httpx
import hashlib
import json

from app.services.cache_service import cache_service
from app.core.config import settings

from app.core.exceptions import (
    ProviderError
)

class GeocodingService:

    def __init__(self):

        self.lock = asyncio.Lock()
        self.last_request = 0.0
        self.cache = {}

    async def _request(self, endpoint, params):

        key = (
            endpoint,
            tuple(sorted(params.items()))
        )
        cache_payload = json.dumps(
            {
                "provider": "nominatim",
                "base_url": settings.NOMINATIM_BASE_URL,
                "endpoint": endpoint,
                "params": params
            },
            sort_keys=True
        )

        cache_hash = hashlib.sha256(
            cache_payload.encode()
        ).hexdigest()

        redis_key = f"yellaride:geocode:{cache_hash}"

        cached = await cache_service.get(redis_key)

        if cached is not None:
            return cached
        async with self.lock:

            if key in self.cache:
                return self.cache[key]

            elapsed = (
                time.monotonic()
                - self.last_request
            )

            if elapsed < 1:
                await asyncio.sleep(1 - elapsed)

            headers = {
                "User-Agent":
                    settings.NOMINATIM_USER_AGENT
            }

            try:

                async with httpx.AsyncClient(
                    timeout=settings.REQUEST_TIMEOUT
                ) as client:

                    response = await client.get(
                        settings.NOMINATIM_BASE_URL
                        + endpoint,
                        params=params,
                        headers=headers
                    )

                    response.raise_for_status()

                    data = response.json()

                    if len(self.cache) >= 1000:
                        self.cache.pop(
                            next(iter(self.cache))
                        )

                    self.cache[key] = data

                    await cache_service.set(
                        redis_key,
                        data,
                        settings.GEOCODING_CACHE_TTL
                    )

                    return data

            except (
                httpx.HTTPError,
                ValueError
            ) as exc:

                raise ProviderError(
                    "Geocoding provider unavailable"
                ) from exc

            finally:
                self.last_request = time.monotonic()

    async def geocode(self, address: str):

        data = await self._request(
            "/search",
            {
                "q": address,
                "format": "jsonv2",
                "limit": 5,
                "countrycodes": "in",
                "addressdetails": 1
            }
        )

        return [
            {
                "latitude": float(item["lat"]),
                "longitude": float(item["lon"]),
                "address": item["display_name"],
                "provider": "nominatim"
            }
            for item in data
        ]

    async def reverse_geocode(
        self,
        latitude: float,
        longitude: float
    ):

        data = await self._request(
            "/reverse",
            {
                "lat": latitude,
                "lon": longitude,
                "format": "jsonv2",
                "addressdetails": 1
            }
        )

        if "error" in data:
            return None

        return {
            "latitude": latitude,
            "longitude": longitude,
            "address": data.get("display_name"),
            "address_details": data.get("address", {}),
            "provider": "nominatim"
        }

geocoding_service = GeocodingService()

import logging
import time

from uuid import uuid4

from app.schemas.route_request import RouteRequest

from app.schemas.route_response import RouteResponse

from app.schemas.routing_profile import (
    RoutingProvider,
    VehicleCategory
)

from app.services.route_cache import RouteCache

from app.services.provider_fallback import (
    ProviderFallbackEngine
)

from app.services.provider_errors import (
    ProviderError,
    NoEligibleProviderError
)

from app.services.routing_profiles import (
    validate_vehicle_profile
)


logger = logging.getLogger(__name__)


class CachedRoutingService:

    def __init__(
        self,
        cache: RouteCache,
        fallback_engine: ProviderFallbackEngine
    ):

        self.cache = cache

        self.fallback_engine = fallback_engine

    def prepare_cache_key(
        self,
        request: RouteRequest,
        vehicle: str | None = None
    ) -> str:

        if vehicle is not None:

            vehicle = VehicleCategory(vehicle).value

            validate_vehicle_profile(
                vehicle,
                request.profile
            )

        providers = (
            self.fallback_engine.get_available_providers(
                request
            )
        )

        if not providers:

            raise NoEligibleProviderError(
                "No compatible registered providers"
            )

        return self.cache.generate_key(
            request=request,
            vehicle=vehicle,
            providers=tuple(
                provider.value
                for provider in providers
            )
        )

    def prepare_response(
        self,
        response: RouteResponse,
        cached: bool,
        started_at: float
    ) -> RouteResponse:

        processing_time_ms = (
            time.monotonic() - started_at
        ) * 1000

        metadata = response.metadata.model_copy(
            update={
                "cached": cached,
                "processing_time_ms": processing_time_ms
            }
        )

        return response.model_copy(
            update={
                "request_id": uuid4(),
                "metadata": metadata
            },
            deep=True
        )

    async def generate_route(
        self,
        request: RouteRequest,
        vehicle: str | None = None
    ) -> RouteResponse:

        started_at = time.monotonic()

        key = self.prepare_cache_key(
            request,
            vehicle
        )

        cached_response = await self.cache.get(key)

        if cached_response is not None:

            try:

                provider = RoutingProvider(
                    cached_response.metadata.provider
                )

                eligible_providers = (
                    self.fallback_engine
                    .get_available_providers(request)
                )

                if provider not in eligible_providers:

                    raise ValueError(
                        "Cached provider is not eligible"
                    )

                cached_response = (
                    self.fallback_engine.validate_response(
                        request,
                        cached_response,
                        provider
                    )
                )

            except (ProviderError, ValueError):

                self.cache.reject_hit()

                await self.cache.invalidate(key)

            else:

                logger.info("Route cache hit")

                return self.prepare_response(
                    cached_response,
                    cached=True,
                    started_at=started_at
                )

        logger.info(
            "Generating route through providers"
        )

        result = (
            await self.fallback_engine.generate_route(
                request,
                vehicle
            )
        )

        await self.cache.set(
            key,
            result.response
        )

        return self.prepare_response(
            result.response,
            cached=False,
            started_at=started_at
        )

    async def invalidate_route(
        self,
        request: RouteRequest,
        vehicle: str | None = None
    ) -> bool:

        key = self.prepare_cache_key(
            request,
            vehicle
        )

        return await self.cache.invalidate(key)

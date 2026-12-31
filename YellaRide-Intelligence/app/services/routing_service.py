import asyncio
import time

from app.core.config import settings
from app.core.logger import logger

from app.core.exceptions import (
    ProviderError,
    ProviderUnavailableError,
    RouteNotFoundError,
    ProviderConfigurationError
)

from app.providers.factory import ProviderFactory

from app.services.usage_tracker import (
    usage_tracker
)


class RoutingService:

    async def calculate_route(self, request):

        providers = list(dict.fromkeys([
            settings.PRIMARY_PROVIDER,
            settings.FALLBACK_PROVIDER
        ]))

        outcomes = []

        costs = {
            "osrm": settings.OSRM_COST_PER_REQUEST,
            "ors": settings.ORS_COST_PER_REQUEST
        }

        for name in providers:

            if not name:
                continue

            if name == "ors" and not settings.ORS_API_KEY:

                logger.warning(
                    "ORS skipped: missing API key"
                )

                continue

            try:

                provider = ProviderFactory.get_provider(
                    name
                )

            except ProviderConfigurationError:

                outcomes.append("unavailable")
                continue

            for attempt in range(
                settings.MAX_RETRIES + 1
            ):

                start = time.perf_counter()

                success = False

                try:

                    result = await provider.calculate_route(
                        request
                    )

                    success = True

                    logger.info(
                        "Route calculated using %s",
                        name
                    )

                    return result

                except RouteNotFoundError:

                    outcomes.append("no_route")

                    logger.warning(
                        "%s found no route",
                        name
                    )

                    break

                except ProviderConfigurationError:

                    outcomes.append("unavailable")
                    break

                except ProviderError:

                    logger.warning(
                        "%s failed on attempt %s",
                        name,
                        attempt + 1
                    )

                    if attempt >= settings.MAX_RETRIES:

                        outcomes.append("unavailable")

                finally:

                    latency = (
                        time.perf_counter() - start
                    ) * 1000

                    usage_tracker.record(
                        provider=name,
                        success=success,
                        cost=costs.get(name, 0.0),
                        latency_ms=latency
                    )

                if attempt < settings.MAX_RETRIES:

                    await asyncio.sleep(0.5)

        if outcomes and all(
            item == "no_route"
            for item in outcomes
        ):

            raise RouteNotFoundError(
                "No available road route"
            )

        raise ProviderUnavailableError(
            "All routing providers failed"
        )


routing_service = RoutingService()

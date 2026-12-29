import logging

from time import perf_counter

from .metrics import RouteOptimizationMetrics


logger = logging.getLogger(__name__)


class MonitoredRouteOptimizationService:

    def __init__(
        self,
        service,
        metrics=None,
    ):

        self.service = service

        self.metrics = (
            metrics
            if metrics is not None
            else RouteOptimizationMetrics()
        )

    @property
    def config(self):

        return self.service.config

    @property
    def route_engine(self):

        return self.service.route_engine

    @property
    def eta_engine(self):

        return self.service.eta_engine

    async def optimize(self, request):

        started = perf_counter()

        try:

            result = await self.service.optimize(
                request
            )

        except Exception as exc:

            latency_ms = (
                perf_counter() - started
            ) * 1000

            self.metrics.record_failure(
                exc,
                latency_ms,
            )

            logger.warning(
                "Route optimization failed: "
                "error=%s latency_ms=%.3f",
                type(exc).__name__,
                latency_ms,
            )

            raise

        latency_ms = (
            perf_counter() - started
        ) * 1000

        self.metrics.record_success(
            result,
            latency_ms,
        )

        logger.info(
            "Route optimization monitored: "
            "provider=%s preference=%s "
            "candidates=%s latency_ms=%.3f",
            result.selected_route.provider,
            result.preference.value,
            result.total_routes,
            latency_ms,
        )

        return result
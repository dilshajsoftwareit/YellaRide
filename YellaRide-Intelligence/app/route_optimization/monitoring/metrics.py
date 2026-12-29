from collections import Counter, deque
from math import ceil, isfinite
from threading import RLock
from time import monotonic


class RouteOptimizationMetrics:

    def __init__(self, max_samples=10000):

        if type(max_samples) is not int or max_samples <= 0:
            raise ValueError("Invalid sample capacity")

        self._lock = RLock()

        self.started_at = monotonic()

        self.total_requests = 0
        self.successful_requests = 0
        self.failed_requests = 0

        self.eta_available = 0
        self.eta_unavailable = 0

        self.total_candidates = 0

        self.total_rerouting_evaluations = 0
        self.rerouting_triggered = 0

        self.cache_statuses = Counter()
        self.duration_sources = Counter()

        self.providers = Counter()
        self.preferences = Counter()
        self.errors = Counter()
        self.rerouting_reasons = Counter()

        self.latencies = deque(
            maxlen=max_samples
        )

    def record_success(
        self,
        result,
        latency_ms,
    ):

        self._validate_latency(latency_ms)

        with self._lock:

            self.total_requests += 1
            self.successful_requests += 1

            self.latencies.append(latency_ms)

            self.total_candidates += (
                result.metadata.get("total_candidates", result.total_routes)
            )

            self.providers[
                result.selected_route.provider
            ] += 1

            self.preferences[
                result.preference.value
            ] += 1

            self.cache_statuses[
                result.metadata.get(
                    "cache_status",
                    "unknown",
                )
            ] += 1

            self.duration_sources[
                result.metadata.get(
                    "duration_source",
                    "unknown",
                )
            ] += 1

            if (
                result.selected_route.eta_seconds
                is not None
            ):

                self.eta_available += 1

            else:

                self.eta_unavailable += 1

    def record_failure(
        self,
        error,
        latency_ms,
    ):

        self._validate_latency(latency_ms)

        with self._lock:

            self.total_requests += 1
            self.failed_requests += 1

            self.latencies.append(latency_ms)

            self.errors[
                type(error).__name__
            ] += 1

    def record_rerouting(self, decision):

        with self._lock:

            self.total_rerouting_evaluations += 1

            if decision.should_reroute:

                self.rerouting_triggered += 1

            self.rerouting_reasons[
                decision.reason.value
            ] += 1

    @staticmethod
    def _validate_latency(value):

        if not isfinite(value) or value < 0:

            raise ValueError("Invalid latency")

    def latency_statistics(self):

        with self._lock:

            samples = sorted(self.latencies)

        if not samples:

            return {
                "samples": 0,
                "average_ms": 0,
                "minimum_ms": 0,
                "maximum_ms": 0,
                "p95_ms": 0,
            }

        p95_index = max(
            0,
            ceil(len(samples) * 0.95) - 1,
        )

        return {
            "samples": len(samples),
            "average_ms": round(
                sum(samples) / len(samples), 3
            ),
            "minimum_ms": round(
                samples[0], 3
            ),
            "maximum_ms": round(
                samples[-1], 3
            ),
            "p95_ms": round(
                samples[p95_index], 3
            ),
        }

    def snapshot(self):

        with self._lock:

            total = self.total_requests
            successful = self.successful_requests

            return {
                "uptime_seconds": round(
                    monotonic() - self.started_at,
                    2,
                ),

                "requests": {
                    "total": total,
                    "successful": successful,
                    "failed": self.failed_requests,
                    "success_rate_percent": round(
                        successful / total * 100
                        if total else 0,
                        2,
                    ),
                },

                "latency": (
                    self.latency_statistics()
                ),

                "routes": {
                    "total_candidates": (
                        self.total_candidates
                    ),
                    "average_candidates": round(
                        self.total_candidates
                        / successful
                        if successful else 0,
                        2,
                    ),
                },

                "eta": {
                    "available": self.eta_available,
                    "unavailable": (
                        self.eta_unavailable
                    ),
                    "availability_percent": round(
                        self.eta_available
                        / successful * 100
                        if successful else 0,
                        2,
                    ),
                },

                "providers": dict(
                    self.providers
                ),

                "preferences": dict(
                    self.preferences
                ),

                "cache_statuses": dict(self.cache_statuses),

                "duration_sources": dict(self.duration_sources),

                "errors": dict(self.errors),

                "rerouting": {
                    "evaluations": (
                        self.total_rerouting_evaluations
                    ),
                    "triggered": (
                        self.rerouting_triggered
                    ),
                    "reasons": dict(
                        self.rerouting_reasons
                    ),
                },
            }

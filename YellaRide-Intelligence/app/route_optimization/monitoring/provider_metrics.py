from threading import RLock


class ProviderAttemptMetrics:

    def __init__(self):
        self._lock = RLock()
        self._providers = {}

    def record(
        self,
        provider,
        status,
        latency_ms,
        route_count=0,
        timed_out=False,
    ):
        with self._lock:

            data = self._providers.setdefault(
                provider,
                {
                    "attempts": 0,
                    "success": 0,
                    "no_route": 0,
                    "unavailable": 0,
                    "timeouts": 0,
                    "returned_routes": 0,
                    "total_latency_ms": 0.0,
                },
            )

            data["attempts"] += 1
            data[status] += 1
            data["returned_routes"] += route_count
            data["total_latency_ms"] += latency_ms

            if timed_out:
                data["timeouts"] += 1

    def snapshot(self):
        with self._lock:

            result = {}

            for provider, data in self._providers.items():

                attempts = data["attempts"]

                result[provider] = {
                    "attempts": attempts,
                    "success": data["success"],
                    "no_route": data["no_route"],
                    "unavailable": data["unavailable"],
                    "timeouts": data["timeouts"],
                    "returned_routes": data["returned_routes"],
                    "success_rate_percent": round(
                        data["success"] / attempts * 100,
                        2,
                    ) if attempts else 0,
                    "average_latency_ms": round(
                        data["total_latency_ms"] / attempts,
                        3,
                    ) if attempts else 0,
                }

            return result
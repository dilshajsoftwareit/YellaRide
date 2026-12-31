from collections import defaultdict
from threading import Lock
from app.core.eta_monitoring import (
    record_provider_attempt,
)

class UsageTracker:

    def __init__(self):

        self.lock = Lock()

        self.data = defaultdict(
            lambda: {
                "requests": 0,
                "success": 0,
                "failed": 0,
                "estimated_cost_inr": 0.0,
                "total_latency_ms": 0.0
            }
        )

    def record(
        self,
        provider: str,
        success: bool,
        cost: float,
        latency_ms: float
    ):

        with self.lock:

            record = self.data[provider]

            record["requests"] += 1

            if success:
                record["success"] += 1
            else:
                record["failed"] += 1

            record["estimated_cost_inr"] += cost

            record["total_latency_ms"] += latency_ms

            record_provider_attempt(
                provider=provider,
                success=success,
                latency_ms=latency_ms,
            )

    def summary(self):

        result = {}

        with self.lock:

            for provider, record in self.data.items():

                requests = record["requests"]

                result[provider] = {
                    "requests": requests,
                    "success": record["success"],
                    "failed": record["failed"],

                    "estimated_cost_inr": round(
                        record["estimated_cost_inr"], 4
                    ),

                    "average_latency_ms": round(
                        record["total_latency_ms"]
                        / max(requests, 1), 2
                    )
                }

        return result


usage_tracker = UsageTracker()

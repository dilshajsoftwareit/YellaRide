"""Bounded process-local metrics. No locations, user IDs or provider payloads."""
from collections import Counter, defaultdict, deque
from math import ceil
from threading import RLock


class PickupMetrics:
    def __init__(self, enabled=True):
        self.enabled = enabled
        self.lock = RLock()
        self.counts = Counter()
        self.samples = defaultdict(lambda: deque(maxlen=1000))

    def count(self, name, value=1):
        if self.enabled:
            with self.lock:
                self.counts[name] += value

    def observe(self, name, value):
        if self.enabled and value is not None:
            with self.lock:
                self.samples[name].append(value)

    def snapshot(self):
        with self.lock:
            series = {}
            for name, values in self.samples.items():
                ordered = sorted(values)
                series[name] = {
                    "samples": len(values),
                    "average": round(sum(values) / len(values), 3),
                    "p95": round(ordered[ceil(.95 * len(values)) - 1], 3),
                }
            return {"scope": "process", "counters": dict(self.counts), "measurements": series}

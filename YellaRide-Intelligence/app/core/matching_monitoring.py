from collections import Counter, defaultdict, deque
from contextlib import contextmanager
from math import ceil
from threading import Lock
from time import perf_counter


class Metrics:
    def __init__(self):
        self.lock = Lock()
        self.counters = Counter()
        self.series = defaultdict(lambda: deque(maxlen=2000))

    def count(self, key, n=1):
        with self.lock:
            self.counters[key] += n

    def observe(self, key, value):
        with self.lock:
            self.series[key].append(value)

    @contextmanager
    def time(self, key):
        start = perf_counter()
        try:
            yield
        finally:
            self.observe(key + "_ms", (perf_counter() - start) * 1000)

    def summary(self):
        with self.lock:
            counts = dict(self.counters)
            samples = {key: tuple(values) for key, values in self.series.items()}
        # Sorting snapshots must not block concurrent request instrumentation.
        result = {}
        for key, values in samples.items():
            ordered = sorted(values)
            result[key] = {
                "mean": sum(values) / len(values),
                **{f"p{p}": ordered[ceil(p * len(values) / 100) - 1]
                   for p in (50, 95, 99)},
            }
        return {"counts": counts, "samples": result}


metrics = Metrics()

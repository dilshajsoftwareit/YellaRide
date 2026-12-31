"""CPU-only feature, scoring and rank cost; fixed synthetic road responses."""
import json
from pathlib import Path
from time import perf_counter

from app.matching.scoring import features, rank, score
from app.schemas.driver_matching import now
from scripts.benchmark_matching import stats
from tests.matching.helpers import eta, row


def measure():
    results = {}
    for size in (5, 20, 50):
        rows = [(row(str(i)), eta(0.3 + i / 10, 60 + i * 7)) for i in range(size)]
        stamp = now()
        samples = []
        for _ in range(500):
            start = perf_counter()
            ranked = rank([score(r, e, features(r, e, stamp, 1)) for r, e in rows])
            samples.append((perf_counter() - start) * 1000)
            assert len(ranked) == size
        results[size] = stats(samples)
    return results


if __name__ == "__main__":
    out = measure()
    print(out)
    Path("test-results/ranking.json").write_text(json.dumps(out, indent=2))

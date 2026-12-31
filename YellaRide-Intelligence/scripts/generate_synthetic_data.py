import json
from datetime import UTC, datetime, timedelta
from pathlib import Path
from random import Random


def generate(n=4000):
    rng = Random(7)
    for i in range(n):
        t = datetime(2024, 1, 1, tzinfo=UTC) + timedelta(minutes=10 * i)
        km = rng.uniform(0.2, 10)
        baseline = km * rng.uniform(2, 5)
        a, c = rng.uniform(0.4, 0.95), rng.uniform(0.05, 0.35)
        accepted = int(rng.random() < a)
        cancelled = int(rng.random() < c) if accepted else None
        yield dict(
            source="synthetic",
            time=t.isoformat(),
            resolved=(t + timedelta(hours=2)).isoformat(),
            hour=t.hour,
            weekday=t.weekday(),
            road=km,
            baseline=baseline,
            speed=None if i % 7 == 0 else rng.uniform(0, 40),
            vehicle=rng.choice(["BIKE", "AUTO", "CAR", "SUV"]),
            region=str(i % 3),
            tenure=rng.choice(["new", "established"]),
            acceptance=a,
            cancellation=c,
            idle=rng.random() * 60,
            utilization=rng.random(),
            accepted=accepted,
            cancelled=cancelled,
            residual=max(-baseline, rng.gauss(km * 0.2, 1)) if cancelled == 0 else None,
        )


if __name__ == "__main__":
    path = Path("datasets/synthetic/test.jsonl")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("".join(json.dumps(row) + "\n" for row in generate()))
    print("Synthetic pipeline fixtures", path)

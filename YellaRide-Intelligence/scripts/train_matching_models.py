import argparse
import json
from pathlib import Path

from app.ml.training import train

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("dataset", type=Path)
    parser.add_argument("version")
    args = parser.parse_args()
    report = train(
        [json.loads(line) for line in args.dataset.read_text().splitlines()],
        args.version,
    )
    print(report["source"], report["version"], "offline only")

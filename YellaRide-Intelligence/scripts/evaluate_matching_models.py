"""Display frozen holdout evaluation without unpickling unapproved models."""

import json
import sys
from pathlib import Path

if __name__ == "__main__":
    report = json.loads(Path(sys.argv[1]).read_text())
    print(report["source"], report["version"])
    for label, data in report["tasks"].items():
        print(label, data["selected"], data["test"])

import json
from pathlib import Path

from app.database.connection import SessionLocal
from app.matching.feedback import outcomes

if __name__ == "__main__":
    path = Path("datasets/historical.jsonl")
    path.parent.mkdir(exist_ok=True)
    with SessionLocal() as db, path.open("x") as file:
        for row in outcomes(db):
            file.write(json.dumps(row, allow_nan=False) + "\n")

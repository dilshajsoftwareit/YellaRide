"""Synthetic PostGIS and CPU benchmark. Dedicated disposable database only."""

import os
from concurrent.futures import ThreadPoolExecutor
from random import Random
from time import perf_counter
from uuid import uuid4

import numpy as np
from sqlalchemy import text

from app.core.config import settings
from app.database.connection import SessionLocal
from app.matching.optimization import assign
from app.matching.scoring import weighted
from app.repositories.driver_matching_repository import driver_matching_repository
from app.schemas.driver_matching import DriverMatchingRequest


def elapsed(fn, *args):
    t = perf_counter()
    result = fn(*args)
    return (perf_counter() - t) * 1000, result


def stats(values):
    return [round(float(x), 3) for x in np.percentile(values, [50, 95, 99])]


def run():
    if os.getenv("YR_ISOLATED_TEST") != "1" or settings.DB_NAME != "yellaride_test":
        raise RuntimeError("Requires disposable yellaride_test")
    rng = Random(7)
    requests = [
        DriverMatchingRequest(
            pickup=dict(
                latitude=17.68 + rng.uniform(-0.01, 0.01),
                longitude=83.22 + rng.uniform(-0.01, 0.01),
            ),
            destination=dict(latitude=17.72, longitude=83.31),
            vehicle_type="CAR",
        )
        for _ in range(100)
    ]
    namespace = "bench_" + uuid4().hex
    with SessionLocal.begin() as db:
        db.execute(text(f"CREATE SCHEMA {namespace}"))
        db.execute(text(f"SET LOCAL search_path TO {namespace},public"))
        for table in ("drivers", "driver_locations"):
            db.execute(
                text(
                    f"CREATE TABLE {namespace}.{table} (LIKE public.{table} INCLUDING ALL)"
                )
            )

    def query(req):
        with SessionLocal() as db:
            db.execute(text(f"SET LOCAL search_path TO {namespace},public"))
            rows = driver_matching_repository.find_candidates(db, req, 2)
            return {
                row["driver_id"]: weighted(
                    row["distance_km"] * 3, row["distance_km"] * 1.2, 0.7, 0.9, 0.4
                )[1]
                for row in rows
            }

    try:
        assign([{"warm": 1}], [0], "hungarian")
        start = 1
        # Required capacity checkpoints for the progressive matching path.
        # The service itself caps progressive retrieval at 500; larger fleets
        # verify that the indexed query remains bounded and deterministic.
        for n in (100, 500, 1000, 5000):
            with SessionLocal.begin() as db:
                db.execute(text(f"SET LOCAL search_path TO {namespace},public"))
                db.execute(
                    text("""INSERT INTO drivers(driver_id,rating,completed_rides,acceptance_rate,vehicle_type,
                  vehicle_capacity,is_active,documents_verified,state,duty)
                  SELECT 'b'||i,5,0,0.7,'CAR',4,true,true,'AVAILABLE','["INSTANT"]'
                  FROM generate_series(CAST(:start AS integer),CAST(:n AS integer)) i"""),
                    dict(start=start, n=n),
                )
                db.execute(
                    text("""INSERT INTO driver_locations(driver_id,latitude,longitude,location,h3_index,
                    is_available,accuracy,event_at)
                    SELECT 'b'||i,lat,lon,ST_SetSRID(ST_MakePoint(lon,lat),4326)::geography,'fixture',false,5,now()
                    FROM (SELECT i,17.68+0.04*sin(i*73) lat,83.22+0.04*cos(i*31) lon
                    FROM generate_series(CAST(:start AS integer),CAST(:n AS integer)) i) s"""),
                    dict(start=start, n=n),
                )
                db.execute(text("UPDATE driver_locations SET event_at=now()"))
                db.execute(text("ANALYZE drivers"))
                db.execute(text("ANALYZE driver_locations"))
            start = n + 1
            query(requests[0])
            sequential = [elapsed(query, r) for r in requests]
            started = perf_counter()
            with ThreadPoolExecutor(4) as pool:
                parallel = list(pool.map(lambda r: elapsed(query, r)[0], requests))
            throughput = len(requests) / (perf_counter() - started)
            edges = [row for _, row in sequential[:20]]
            print(
                n,
                "serial",
                stats([t for t, _ in sequential]),
                "4 workers",
                stats(parallel),
                "latency_unit=ms",
                "percentiles=p50,p95,p99",
                "requests/s", round(throughput, 2),
                "mean candidates",
                sum(len(row) for _, row in sequential) / len(requests),
            )
            for name in ("greedy", "hungarian", "hungarian_coverage"):
                times, pairs = zip(
                    *(elapsed(assign, edges, [0] * 20, name) for _ in range(100))
                )
                print(
                    name,
                    stats(times),
                    "matched", sum(d is not None for d in pairs[0]),
                    "score",
                    round(sum(r.get(d, 0) for r, d in zip(edges, pairs[0])), 3),
                )
    finally:
        with SessionLocal.begin() as db:
            for table in ("drivers", "driver_locations"):
                db.execute(text(f"DROP TABLE {namespace}.{table}"))
            db.execute(text(f"DROP SCHEMA {namespace}"))


if __name__ == "__main__":
    run()

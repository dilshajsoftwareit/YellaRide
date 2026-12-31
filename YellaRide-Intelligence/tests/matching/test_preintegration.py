"""Isolated API checks; never promote synthetic models to the runtime registry."""
from concurrent.futures import ThreadPoolExecutor
from math import ceil
from os import getenv
from threading import Barrier
from time import perf_counter, process_time, sleep

import pytest

from .helpers import payload


def test_gps_accuracy_cutoff(api):
    api.driver("boundary")
    api.driver("imprecise")
    api.sql("UPDATE driver_locations SET accuracy = CASE WHEN driver_id='boundary' "
            "THEN 50 ELSE 51 END WHERE driver_id IN ('boundary','imprecise')")
    result = api.match(payload())
    assert [row["driver_id"] for row in result["matches"]] == ["boundary"]


def test_trained_fixture_through_matching(api, tmp_path, monkeypatch):
    import joblib
    from app.ml import registry
    from app.ml.training import train
    from scripts.generate_synthetic_data import generate

    train(list(generate(1400)), "fixture", tmp_path)
    models = joblib.load(tmp_path / "fixture" / "model.joblib")
    monkeypatch.setattr(registry.settings, "ML_INFERENCE_ENABLED", True)
    monkeypatch.setattr(registry.settings, "MODEL_VERSION", "fixture")
    monkeypatch.setattr(registry, "load", lambda version: models if version == "fixture" else None)
    api.driver("fixture1")
    result = api.match(payload())
    assert result["prediction_mode"] == "ML"
    assert result["recommended_driver"]["driver_id"] == "fixture1"


def test_concurrent_recommendations(api, record_testsuite_property):
    for i in range(5):
        api.driver(f"load{i}")

    def request(i):
        body = payload(passenger_id=f"passenger{i}")
        start = perf_counter()
        result = api.match(body)
        assert result["ride_id"] == body["ride_id"]
        assert result["status"] == "DRIVER_RECOMMENDED"
        return (perf_counter() - start) * 1000

    with ThreadPoolExecutor(max_workers=4) as pool:
        times = sorted(pool.map(request, range(100)))
    record_testsuite_property("matching_p95_ms", round(times[94], 2))


@pytest.mark.parametrize("workers", [50, 100])
def test_matching_burst(api, workers, record_testsuite_property):
    for i in range(5):
        api.driver(f"burst{i}")
    gate = Barrier(workers, timeout=30)

    def send(i):
        gate.wait()
        return timed_match(api, i)

    with ThreadPoolExecutor(max_workers=workers) as pool:
        times = sorted(pool.map(send, range(workers)))
    record_testsuite_property(f"burst_{workers}_p95_ms", round(times[ceil(.95 * workers)-1], 2))


def timed_match(api, i):
    body = payload(passenger_id=f"p{i}")
    start = perf_counter()
    result = api.match(body)
    assert result["ride_id"] == body["ride_id"]
    assert result["status"] == "DRIVER_RECOMMENDED"
    return (perf_counter() - start) * 1000


if getenv("YR_MATCHING_SOAK") == "1":
    def test_matching_soak(api, record_testsuite_property):
        import tracemalloc

        api.driver("soak")
        times = []
        tracemalloc.start()
        try:
            start, cpu = perf_counter(), process_time()
            refresh = start + 20
            while perf_counter() - start < 600:
                if perf_counter() >= refresh:
                    api.sql("UPDATE driver_locations SET event_at=now() WHERE driver_id='soak'")
                    refresh = perf_counter() + 20
                times.append(timed_match(api, len(times)))
                sleep(max(0, start + len(times) / 5 - perf_counter()))
            record_testsuite_property("soak_requests", len(times))
            record_testsuite_property("soak_cpu_seconds", round(process_time() - cpu, 2))
            record_testsuite_property("soak_peak_python_bytes", tracemalloc.get_traced_memory()[1])
            record_testsuite_property("soak_p95_ms", round(sorted(times)[ceil(.95 * len(times))-1], 2))
        finally:
            tracemalloc.stop()



def test_search_beyond_first_twenty(api, router):
    from .helpers import route

    for i in range(21):
        api.driver(f"deep{i}", 17.681 + i * .0001, profile={"rejected_rides": 100000 if i < 20 else 0})

    async def answer(request):
        return route(19, 45) if request.pickup.latitude < 17.68295 else route(1, 2)

    router.side_effect = answer
    result = api.match(payload(limit=1))
    assert result["recommended_driver"]["driver_id"] == "deep20"
    assert result["total_candidates"] == 21


def test_reject_expire_accept(api):
    from uuid import uuid4
    from .test_dispatch_and_events import Spring, recommended

    body, path = recommended(api, Spring(), "abc")
    offered = set()
    for attempt, kind in enumerate(("DRIVER_REJECTED", "OFFER_EXPIRED", "DRIVER_ACCEPTED")):
        offer = api.post(path + "/dispatch", {"attempt": attempt})
        assert offer["driver_id"] not in offered
        offered.add(offer["driver_id"])
        if kind == "OFFER_EXPIRED":
            api.sql("UPDATE ride_requests SET expires_at=now()-interval '1 second' WHERE ride_id=:r",
                    r=body["ride_id"])
        event = dict(event_id=uuid4().hex, ride_id=body["ride_id"],
                     driver_id=offer["driver_id"], offer_id=offer["offer_id"])
        status = api.post("/matching/events", dict(event, kind=kind))
        if attempt < 2:
            assert status["status"] == "RETRY_REQUIRED"
            assert api.post(path + "/reassign", {"attempt": attempt})["attempt"] == attempt + 1
    assert status["status"] == "ACCEPTED"
    for kind in ("RIDE_CONFIRMED", "PICKED_UP", "COMPLETED"):
        event.update(event_id=uuid4().hex, kind=kind)
        if kind == "PICKED_UP":
            event["actual_pickup_minutes"] = 3
        status = api.post("/matching/events", event)
        event.pop("actual_pickup_minutes", None)
    assert status["status"] == "COMPLETED"


def test_shared_budget(api, monkeypatch):
    if getenv("RUN_REDIS_TESTS") != "1":
        pytest.skip("requires test Redis")
    from uuid import uuid4
    from app.core import matching_access as access
    from fastapi import HTTPException

    bucket = uuid4().hex
    access._shared_check(bucket, 1)
    access._shared_client.cache_clear()
    with pytest.raises(HTTPException) as exc:
        access._shared_check(bucket, 1)
    assert exc.value.status_code == 429
    access._shared_check(bucket + "gps", 1)


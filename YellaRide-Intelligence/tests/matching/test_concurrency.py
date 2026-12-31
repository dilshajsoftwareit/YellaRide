"""Races that happen for real: retries, double taps and competing rides."""

from concurrent.futures import ThreadPoolExecutor

from app.matching.dispatch import authority

from .helpers import payload
from .test_dispatch_and_events import Spring


def race(n, fn):
    with ThreadPoolExecutor(n) as pool:
        return list(pool.map(fn, range(n)))


def post(api, path, body):
    return api.client.post("/api/v1" + path, json=body)


def test_simultaneous_identical_requests_get_one_answer(api):
    api.driver("a")
    body = payload()
    replies = race(8, lambda _: post(api, "/matching/drivers", body))
    assert {r.status_code for r in replies} == {200}
    assert len({r.text for r in replies}) == 1
    assert api.sql("SELECT count(*) FROM driver_match_results")[0][0] == 1
    assert api.sql("SELECT count(*) FROM ride_requests")[0][0] == 1


def test_simultaneous_dispatch_sends_one_offer(api):
    from app.main import app

    api.driver("a")
    spring = Spring()
    app.dependency_overrides[authority] = lambda: spring
    body = payload()
    api.match(body)
    path = f"/matching/{body['ride_id']}/dispatch"
    replies = race(6, lambda _: post(api, path, {"attempt": 0}))
    assert {r.status_code for r in replies} == {200}
    assert [op for op, _ in spring.calls] == ["reserve", "dispatch"]


def test_simultaneous_reassign_counts_one_attempt(api):
    api.driver("a")
    body = payload()
    api.match(body)
    api.sql("UPDATE ride_requests SET status='RETRY_REQUIRED'")
    path = f"/matching/{body['ride_id']}/reassign"
    replies = race(6, lambda _: post(api, path, {"attempt": 0}))
    assert {r.status_code for r in replies} <= {200, 409}
    assert any(r.status_code == 200 for r in replies)
    assert api.sql("SELECT attempt FROM ride_requests")[0][0] == 1
    rows = api.sql("SELECT count(*) FROM driver_match_results WHERE attempt=1")
    assert rows[0][0] == 1


def test_two_rides_cannot_win_the_same_driver(api):
    from app.main import app

    api.driver("a")
    spring = Spring()
    app.dependency_overrides[authority] = lambda: spring
    bodies = [payload(), payload()]
    for body in bodies:
        api.match(body)
    replies = race(
        2,
        lambda i: post(
            api, f"/matching/{bodies[i]['ride_id']}/dispatch", {"attempt": 0}
        ),
    )
    assert sorted(r.json()["status"] for r in replies) == [
        "OFFERED",
        "RETRY_REQUIRED",
    ]


def test_cancel_during_matching_wins(api, router):
    import asyncio

    from .helpers import route

    api.driver("a")
    body = payload()

    async def slow(_):
        await asyncio.sleep(0.8)
        return route()

    router.side_effect = slow
    with ThreadPoolExecutor(1) as pool:
        matching = pool.submit(post, api, "/matching/drivers", body)
        for _ in range(100):
            if api.sql("SELECT count(*) FROM ride_requests")[0][0]:
                break
        api.post(
            "/matching/events",
            dict(event_id="c", ride_id=body["ride_id"], kind="PASSENGER_CANCELLED"),
        )
        assert matching.result().status_code == 409
    assert api.sql("SELECT status FROM ride_requests")[0][0] == "CANCELLED"
    assert api.sql("SELECT count(*) FROM driver_match_results")[0][0] == 0

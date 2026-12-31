"""The OSRM /table path, against a local HTTP server that mimics its contract."""

import json
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.parse import parse_qs, urlsplit

import pytest

from app.core.config import settings
from app.matching import eta_adapter as adapter
from app.services.usage_tracker import usage_tracker

from .helpers import booking, row


class Osrm:
    def __init__(self):
        self.requests, self.status, self.body, self.delay = [], 200, None, 0

    def table(self, path):
        url = urlsplit(path)
        points = url.path.rsplit("/", 1)[1].split(";")
        query = parse_qs(url.query.replace(";", "%3B"))
        sources = [int(i) for i in query["sources"][0].split(";")]
        assert query["destinations"] == [str(len(points) - 1)]
        assert query["annotations"] == ["duration,distance"]
        return {
            "code": "Ok",
            "durations": [[240.0] for _ in sources],
            "distances": [[2000.0] for _ in sources],
        }


@pytest.fixture
def osrm(monkeypatch):
    fake = Osrm()

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            fake.requests.append(self.path)
            time.sleep(fake.delay)
            body = fake.body if fake.body is not None else fake.table(self.path)
            data = body if isinstance(body, bytes) else json.dumps(body).encode()
            self.send_response(fake.status)
            self.end_headers()
            self.wfile.write(data)

        def log_message(self, *_):
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    server.daemon_threads = True
    Thread(target=server.serve_forever, daemon=True).start()
    monkeypatch.setattr(settings, "MATCHING_ROUTE_TABLE", True)
    monkeypatch.setattr(settings, "PRIMARY_PROVIDER", "osrm")
    monkeypatch.setattr(
        settings, "OSRM_BASE_URL", f"http://127.0.0.1:{server.server_port}/"
    )
    yield fake
    server.shutdown()
    server.server_close()


def drivers(n=20):
    return [row(f"d{i}", 17.69 + i * 1e-3) for i in range(n)]


async def test_twenty_drivers_cost_one_request(router, osrm):
    before = usage_tracker.summary().get("osrm", {}).get("requests", 0)
    result = await adapter.pickup_routes(drivers(), booking(), 2)
    assert len(result) == 20 and len(osrm.requests) == 1 and router.await_count == 0
    assert usage_tracker.summary()["osrm"]["requests"] == before + 1
    # Longitude comes first in OSRM coordinates.
    assert osrm.requests[0].startswith("/table/v1/driving/83.22,17.69;")


async def test_table_applies_the_same_traffic_rules(router, osrm):
    result = await adapter.pickup_routes(
        drivers(3), booking(traffic_level="heavy"), 2
    )
    assert {r.duration_minutes for r in result.values()} == {6.0}


async def test_unreachable_cell_uses_per_pair_path(router, osrm):
    osrm.body = {
        "code": "Ok",
        "durations": [[240.0], [None]],
        "distances": [[2000.0], [None]],
    }
    result = await adapter.pickup_routes(drivers(2), booking(), 2)
    assert set(result) == {"d0", "d1"} and router.await_count == 1


@pytest.mark.parametrize("bad", [{"seconds": 60}, [True], [-0.01], [10, 20]])
async def test_bad_cell_only_retries_affected_driver(router, osrm, bad):
    osrm.body = {
        "code": "Ok",
        "durations": [[240], bad],
        "distances": [[2000], [2000]],
    }
    result = await adapter.pickup_routes(drivers(2), booking(), 2)
    assert set(result) == {"d0", "d1"}
    assert router.await_count == 1


@pytest.mark.parametrize(
    "status,body",
    [
        (500, {"code": "Error"}),
        (404, b"not found"),
        (200, b"<html>"),
        (200, {"code": "NoSegment"}),
        (200, {"code": "Ok"}),
        (200, {"code": "Ok", "durations": [[1]], "distances": [[1]]}),
        (200, {"code": "Ok", "durations": [[], []], "distances": [[], []]}),
        (200, {"code": "Ok", "durations": [["x"], ["x"]], "distances": [[1], [1]]}),
        (200, {"code": "Ok", "durations": [[-5], [-5]], "distances": [[1], [1]]}),
        (200, [1, 2]),
        (200, None),
    ],
)
async def test_bad_table_answers_fall_back(router, osrm, status, body):
    osrm.status = status
    osrm.body = b"null" if body is None else body
    result = await adapter.pickup_routes(drivers(2), booking(), 2)
    assert set(result) == {"d0", "d1"} and router.await_count == 2


async def test_hung_table_leaves_time_for_fallback(router, osrm):
    osrm.delay = 1.0
    result = await adapter.pickup_routes(drivers(3), booking(), 0.6)
    assert len(result) == 3 and router.await_count == 3


async def test_single_driver_and_other_providers_skip_table(
    router, osrm, monkeypatch
):
    await adapter.pickup_routes(drivers(1), booking(), 2)
    monkeypatch.setattr(settings, "PRIMARY_PROVIDER", "ors")
    await adapter.pickup_routes(drivers(3), booking(), 2)
    assert osrm.requests == []

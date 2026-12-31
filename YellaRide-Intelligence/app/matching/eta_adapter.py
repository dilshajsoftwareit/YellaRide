"""Pickup ETAs for matching candidates.

Order of work: Redis cache, then one OSRM table request for everything still
missing, then the existing per-pair pipeline (retries and provider fallback) for
anything the table could not answer. A failure affects only its own driver.
"""

import asyncio
import logging
import math
from hashlib import sha256
from time import perf_counter

import httpx

from app.core.config import settings
from app.core.exceptions import RouteNotFoundError
from app.core.matching_monitoring import metrics
from app.matching.cache import cached, save
from app.schemas.eta import ETACoordinate, ETAProvider, ETARequest, ETAResponse
from app.services.distance_engine import DistanceEngine
from app.services.eta_engine import ETAEngine, ETAEngineError, RouteETAResult
from app.services.eta_factory import create_production_eta_engine
from app.services.routing_limiter import get_provider_semaphore
from app.services.usage_tracker import usage_tracker

logger = logging.getLogger(__name__)

PAIR_CONCURRENCY = 8
# Loading CA certificates costs ~15 ms of blocked event loop per new client.
_SSL = httpx.create_ssl_context()


async def pickup_routes(rows, request, budget, failures=None):
    """Return {driver_id: ETAResponse} for every driver routed within budget.

    IDs that failed because routing was slow or broken (as opposed to there
    being no road) are added to ``failures`` so the caller can tell an outage
    apart from a genuine lack of drivers.
    """
    if not rows:
        return {}
    failures = set() if failures is None else failures
    results = {}
    with metrics.time("eta"):
        try:
            await asyncio.wait_for(
                _route(rows, request, budget, results, failures), budget
            )
        except TimeoutError:
            metrics.count("routing_timeouts")
            failures.update(
                r["driver_id"] for r in rows if r["driver_id"] not in results
            )
    return results


def usable(eta):
    """Accept road routes, including traffic-adjusted ones.

    ``is_estimated`` is also set when a traffic or correction factor changed a
    real road duration, so it must not be used to reject a route. A FALLBACK
    provider is only trustworthy for the exact "already at pickup" case.
    """
    values = (
        eta.distance_meters,
        eta.distance_km,
        eta.duration_seconds,
        eta.duration_minutes,
    )
    if not all(math.isfinite(n) and n >= 0 for n in values):
        return False
    if (eta.distance_meters > 0 and eta.duration_seconds == 0) or (
        eta.duration_seconds > 0 and eta.duration_minutes == 0
    ):
        return False
    if eta.provider != ETAProvider.FALLBACK:
        return True
    return eta.distance_meters == 0 and not eta.is_estimated


def _eta_request(row, request):
    return ETARequest(
        origin=ETACoordinate(
            latitude=row["latitude"], longitude=row["longitude"]
        ),
        destination=ETACoordinate(
            latitude=request.pickup.latitude, longitude=request.pickup.longitude
        ),
        vehicle_type=row["vehicle_type"].lower(),
        traffic_level=request.traffic_level,
    )


def _cache_key(row, request):
    material = (
        (row["latitude"], row["longitude"]),
        (request.pickup.latitude, request.pickup.longitude),
        row["vehicle_type"],
        request.traffic_level.value,
        settings.OSRM_BASE_URL,
        settings.PRIMARY_PROVIDER,
        settings.FALLBACK_PROVIDER,
        settings.ORS_BASE_URL,
    )
    return "eta:" + sha256(str(material).encode()).hexdigest()


async def _route(rows, request, budget, results, failures):
    loop = asyncio.get_running_loop()
    end = loop.time() + budget
    keys = {r["driver_id"]: _cache_key(r, request) for r in rows}
    hits = await asyncio.gather(*(cached(k, ETAResponse) for k in keys.values()))
    results.update({k: v for k, v in zip(keys, hits) if v and usable(v)})
    hit_ids = set(results)

    def missing():
        return [r for r in rows if r["driver_id"] not in results]

    # One request for many drivers. Skipped for a single driver.
    if (
        settings.MATCHING_ROUTE_TABLE
        and settings.PRIMARY_PROVIDER == "osrm"
        and len(missing()) > 1
    ):
        # Leave at least half of the remaining time for the per-pair fallback.
        limit = min(settings.PAIR_TIMEOUT, (end - loop.time()) / 2)
        try:
            # Queueing for the shared provider semaphore also spends the budget.
            results.update(await asyncio.wait_for(_table(missing(), request, limit), limit))
        except TimeoutError:
            metrics.count("route_table_failures")

    pending_rows = missing()
    if pending_rows:
        engine = create_production_eta_engine(allow_fallback=False)
        gate = asyncio.Semaphore(PAIR_CONCURRENCY)
        await asyncio.gather(
            *(_pair(engine, gate, r, request, results, failures) for r in pending_rows)
        )

    await asyncio.gather(
        *(
            save(keys[k], v)
            for k, v in results.items()
            if k not in hit_ids and v.provider != ETAProvider.FALLBACK
        )
    )


async def _pair(engine, gate, row, request, results, failures):
    driver_id = row["driver_id"]
    async with gate:
        try:
            eta = await asyncio.wait_for(
                engine.calculate(_eta_request(row, request)), settings.PAIR_TIMEOUT
            )
        except TimeoutError:
            failures.add(driver_id)
        except ETAEngineError as exc:
            if not _is_no_route(exc):
                failures.add(driver_id)
        except Exception:
            # One bad response must not take down matching for every driver.
            logger.exception("Unexpected routing error")
            failures.add(driver_id)
        else:
            if usable(eta):
                results[driver_id] = eta
                return
            failures.add(driver_id)
    metrics.count("routing_failures")


def _is_no_route(exc):
    while exc is not None:
        if isinstance(exc, RouteNotFoundError):
            return True
        exc = exc.__cause__
    return False


async def _table(rows, request, timeout):
    """OSRM /table many-to-one lookup. Any problem returns what is usable."""
    if timeout <= 0:
        return {}
    pickup = request.pickup
    points = [(r["longitude"], r["latitude"]) for r in rows]
    points.append((pickup.longitude, pickup.latitude))
    url = (
        f"{settings.OSRM_BASE_URL.rstrip('/')}/table/v1/driving/"
        + ";".join(f"{lon},{lat}" for lon, lat in points)
        + "?sources="
        + ";".join(map(str, range(len(rows))))
        + f"&destinations={len(rows)}&annotations=duration,distance"
    )
    start, success = perf_counter(), False
    try:
        async with get_provider_semaphore():
            async with httpx.AsyncClient(timeout=timeout, verify=_SSL) as client:
                response = await asyncio.wait_for(client.get(url), timeout)
        response.raise_for_status()
        data = response.json()
        if data["code"] != "Ok":
            return {}
        durations, distances = data["durations"], data["distances"]
        if not all(
            isinstance(matrix, list) and len(matrix) == len(rows)
            for matrix in (durations, distances)
        ):
            return {}
        success = True
    except (httpx.HTTPError, TimeoutError, ValueError, KeyError, TypeError):
        metrics.count("route_table_failures")
        return {}
    finally:
        usage_tracker.record(
            provider="osrm",
            success=success,
            cost=settings.OSRM_COST_PER_REQUEST,
            latency_ms=(perf_counter() - start) * 1000,
        )

    results = {}
    for row, duration, distance in zip(rows, durations, distances):
        # The table request has exactly one destination per driver.
        if not all(isinstance(cell, list) and len(cell) == 1 for cell in (distance, duration)):
            continue
        try:
            eta = await _table_eta(row, request, distance[0], duration[0])
        except (ETAEngineError, ValueError, TypeError, IndexError, OverflowError):
            continue  # Unreachable or invalid cell: the per-pair path decides.
        results[row["driver_id"]] = eta
    return results


async def _table_eta(row, request, meters, seconds):
    """Apply the same traffic and correction rules as a single route."""
    if not all(
        type(value) in (int, float) and math.isfinite(value) and value >= 0
        for value in (meters, seconds)
    ):
        raise ValueError("invalid or unreachable route")

    async def resolve(_):
        return RouteETAResult(
            # Same rounding as OSRMProvider so both paths agree.
            distance_meters=round(meters / 1000, 2) * 1000,
            duration_seconds=round(seconds / 60, 2) * 60,
            provider=ETAProvider.OSRM,
        )

    engine = ETAEngine(
        distance_engine=DistanceEngine(allow_fallback=False),
        route_resolver=resolve,
        allow_fallback=False,
    )
    return await engine.calculate(_eta_request(row, request))

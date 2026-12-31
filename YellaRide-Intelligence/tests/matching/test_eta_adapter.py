import asyncio
from unittest.mock import AsyncMock

import pytest

from app.core.config import settings
from app.core.exceptions import ProviderUnavailableError, RouteNotFoundError
from app.matching import eta_adapter as adapter
from app.services.cache_service import cache_service
from app.services.routing_service import routing_service

from .helpers import PICKUP, booking, route, row


async def routes(rows, request=None, budget=2.0):
    failures = set()
    result = await adapter.pickup_routes(
        rows, request or booking(), budget, failures
    )
    return result, failures


@pytest.mark.parametrize(
    "level,minutes",
    [("normal", 4), ("moderate", 5), ("heavy", 6), ("severe", 8)],
)
async def test_every_traffic_level_keeps_drivers(router, level, minutes):
    result, failures = await routes([row("a")], booking(traffic_level=level))
    assert result["a"].duration_minutes == pytest.approx(minutes)
    assert not failures


async def test_traffic_aware_provider_is_not_multiplied_twice(router):
    router.return_value = route(traffic_aware=True)
    result, _ = await routes([row("a")], booking(traffic_level="severe"))
    assert result["a"].duration_minutes == pytest.approx(4)


async def test_driver_standing_at_pickup_is_eligible(router):
    result, failures = await routes([row("a", **PICKUP)])
    assert result["a"].distance_km == 0 and result["a"].duration_seconds == 0
    assert not failures and router.await_count == 0


async def test_empty_input(router):
    assert await routes([]) == ({}, set())


async def test_slow_driver_does_not_discard_finished_ones(router):
    async def slow(request):
        await asyncio.sleep(5 if request.pickup.latitude > 17.695 else 0)
        return route()

    router.side_effect = slow
    result, failures = await routes([row("fast"), row("slow", 17.7)], budget=0.3)
    assert list(result) == ["fast"] and failures == {"slow"}


async def test_pair_timeout(router, monkeypatch):
    monkeypatch.setattr(settings, "PAIR_TIMEOUT", 0.05)

    async def hang(_):
        await asyncio.sleep(5)

    router.side_effect = hang
    assert await routes([row("a")]) == ({}, {"a"})


@pytest.mark.parametrize("budget", [0, -1, 0.000001])
async def test_exhausted_budget_is_a_failure_not_an_absence(router, budget):
    async def slow(_):
        await asyncio.sleep(0.2)
        return route()

    router.side_effect = slow
    assert await routes([row("a")], budget=budget) == ({}, {"a"})


async def test_no_road_is_not_an_outage(router):
    router.side_effect = RouteNotFoundError("island")
    assert await routes([row("a")]) == ({}, set())


@pytest.mark.parametrize(
    "error",
    [ProviderUnavailableError("down"), RuntimeError("bug"), KeyError("distance")],
)
async def test_one_broken_route_is_isolated(router, error):
    async def answer(request):
        if request.pickup.latitude > 17.695:
            raise error
        return route()

    router.side_effect = answer
    result, failures = await routes([row("good"), row("bad", 17.7)])
    assert list(result) == ["good"] and failures == {"bad"}


@pytest.mark.parametrize(
    "bad",
    [
        route(km=-1),
        route(minutes=-1),
        route(km=float("nan")),
        route(minutes=float("inf")),
        route(km=3, minutes=0),
        route(provider="mystery"),
        route(provider="fallback"),
    ],
)
async def test_invalid_provider_answers_are_rejected(router, bad):
    router.return_value = bad
    assert await routes([row("a")]) == ({}, {"a"})


async def test_cache_hit_avoids_routing_and_rewrites(router, monkeypatch):
    first, _ = await routes([row("a")])
    stored = cache_service.set.await_args.args[1]
    monkeypatch.setattr(cache_service, "get", AsyncMock(return_value=stored))
    monkeypatch.setattr(cache_service, "set", AsyncMock())
    router.reset_mock()
    second, _ = await routes([row("a")])
    assert second["a"].distance_km == first["a"].distance_km
    assert router.await_count == 0 and cache_service.set.await_count == 0


@pytest.mark.parametrize("garbage", [{"nope": 1}, "text", 5, [1]])
async def test_corrupt_cache_entry_is_ignored(router, monkeypatch, garbage):
    monkeypatch.setattr(cache_service, "get", AsyncMock(return_value=garbage))
    result, _ = await routes([row("a")])
    assert "a" in result and router.await_count == 1


async def test_cache_outage_is_harmless(router, monkeypatch):
    async def hang(*_, **__):
        await asyncio.sleep(5)

    monkeypatch.setattr(cache_service, "get", hang)
    monkeypatch.setattr(cache_service, "set", hang)
    result, failures = await routes([row("a")])
    assert "a" in result and not failures


def test_cache_key_separates_everything_that_changes_an_eta():
    base = adapter._cache_key(row("a"), booking())
    variants = [
        adapter._cache_key(row("a", 17.6901), booking()),
        adapter._cache_key(row("a", vehicle_type="CAR"), booking()),
        adapter._cache_key(row("a"), booking(traffic_level="heavy")),
        adapter._cache_key(
            row("a"), booking(pickup=dict(latitude=17.6801, longitude=83.22))
        ),
    ]
    assert len({base, *variants}) == 5
    # Same position reported by a different driver is the same route.
    assert adapter._cache_key(row("b"), booking()) == base


async def test_fanout_is_bounded(monkeypatch):
    active = peak = 0

    async def track(_):
        nonlocal active, peak
        active += 1
        peak = max(peak, active)
        await asyncio.sleep(0.01)
        active -= 1
        return route()

    monkeypatch.setattr(routing_service, "calculate_route", track)
    result, _ = await routes([row(f"d{i}", 17.69 + i * 1e-4) for i in range(50)])
    assert len(result) == 50 and peak <= adapter.PAIR_CONCURRENCY

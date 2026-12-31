import time

import pytest

from app.schemas.route_cache import RouteCacheConfig

from tests.routing_test_helpers import (
    make_request,
    make_routing_service
)


def test_cache_default_configuration():

    config = RouteCacheConfig()

    assert config.enabled is True

    assert config.driving_ttl_seconds == 300

    assert config.cycling_ttl_seconds == 600

    assert config.walking_ttl_seconds == 600


def test_cache_key_deterministic():

    _, cache, _, _ = make_routing_service()

    request = make_request()

    assert cache.generate_key(request) == (
        cache.generate_key(request)
    )


def test_cache_key_namespace():

    _, cache, _, _ = make_routing_service()

    key = cache.generate_key(
        make_request()
    )

    assert key.startswith(
        "yellaride:route:v1:"
    )


def test_cache_key_different_destination():

    _, cache, _, _ = make_routing_service()

    first = make_request()

    second = make_request(
        destination={
            "latitude": 17.8000,
            "longitude": 83.4000
        }
    )

    assert cache.generate_key(first) != (
        cache.generate_key(second)
    )


@pytest.mark.parametrize(
    "options",
    [
        {"profile": "walking"},
        {"profile": "cycling"},
        {"alternatives": True},
        {"geometry_format": "polyline"},
        {"geometry_format": "polyline6"},
        {"include_steps": False},
        {"preference": "shortest"}
    ]
)
def test_cache_key_request_options(options):

    _, cache, _, _ = make_routing_service()

    original = make_request()

    modified = make_request(**options)

    assert cache.generate_key(original) != (
        cache.generate_key(modified)
    )


def test_cache_key_vehicle():

    _, cache, _, _ = make_routing_service()

    request = make_request()

    assert cache.generate_key(
        request,
        vehicle="car"
    ) != cache.generate_key(
        request,
        vehicle="bike"
    )


def test_cache_key_provider_order():

    _, cache, _, _ = make_routing_service()

    request = make_request()

    assert cache.generate_key(
        request,
        providers=("osrm", "ors")
    ) != cache.generate_key(
        request,
        providers=("ors", "osrm")
    )


@pytest.mark.parametrize(
    "profile,expected",
    [
        ("driving", 300),
        ("cycling", 600),
        ("walking", 600)
    ]
)
def test_cache_ttl(profile, expected):

    _, cache, _, _ = make_routing_service()

    assert cache.get_ttl(profile) == expected


@pytest.mark.asyncio
async def test_cache_miss():

    _, cache, _, _ = make_routing_service()

    result = await cache.get(
        "missing-key"
    )

    assert result is None

    assert cache.stats.misses == 1


@pytest.mark.asyncio
async def test_first_route_request():

    service, cache, _, calls = (
        make_routing_service()
    )

    response = await service.generate_route(
        make_request()
    )

    assert response.metadata.cached is False

    assert len(calls) == 1

    assert cache.stats.writes == 1


@pytest.mark.asyncio
async def test_repeated_route_request():

    service, cache, _, calls = (
        make_routing_service()
    )

    request = make_request()

    first = await service.generate_route(
        request
    )

    second = await service.generate_route(
        request
    )

    assert first.metadata.cached is False

    assert second.metadata.cached is True

    assert len(calls) == 1

    assert cache.stats.hits == 1


@pytest.mark.asyncio
async def test_unique_request_ids():

    service, _, _, _ = (
        make_routing_service()
    )

    request = make_request()

    first = await service.generate_route(
        request
    )

    second = await service.generate_route(
        request
    )

    assert first.request_id != second.request_id

    assert first.route.route_id == (
        second.route.route_id
    )


@pytest.mark.asyncio
async def test_cache_invalidation():

    service, _, _, calls = (
        make_routing_service()
    )

    request = make_request()

    await service.generate_route(request)

    deleted = await service.invalidate_route(
        request
    )

    assert deleted is True

    response = await service.generate_route(
        request
    )

    assert response.metadata.cached is False

    assert len(calls) == 2


@pytest.mark.asyncio
async def test_cache_expiration():

    service, _, redis_client, calls = (
        make_routing_service()
    )

    request = make_request()

    await service.generate_route(request)

    key = service.prepare_cache_key(
        request
    )

    redis_client.expirations[key] = (
        time.monotonic() - 1
    )

    response = await service.generate_route(
        request
    )

    assert response.metadata.cached is False

    assert len(calls) == 2


@pytest.mark.asyncio
async def test_corrupted_cache_entry():

    service, cache, redis_client, calls = (
        make_routing_service()
    )

    request = make_request()

    key = service.prepare_cache_key(
        request
    )

    redis_client.storage[key] = (
        "invalid-json"
    )

    response = await service.generate_route(
        request
    )

    assert response.metadata.cached is False

    assert cache.stats.corrupted_entries == 1

    assert len(calls) == 1


@pytest.mark.asyncio
async def test_redis_unavailable():

    service, cache, redis_client, calls = (
        make_routing_service()
    )

    redis_client.available = False

    response = await service.generate_route(
        make_request()
    )

    assert response.metadata.cached is False

    assert len(calls) == 1

    assert cache.stats.errors >= 1


@pytest.mark.asyncio
async def test_cache_disabled():

    config = RouteCacheConfig(
        enabled=False
    )

    service, cache, _, calls = (
        make_routing_service(
            config=config
        )
    )

    request = make_request()

    await service.generate_route(request)

    response = await service.generate_route(
        request
    )

    assert response.metadata.cached is False

    assert len(calls) == 2

    assert cache.stats.writes == 0


@pytest.mark.asyncio
async def test_cache_statistics():

    service, cache, _, _ = (
        make_routing_service()
    )

    request = make_request()

    await service.generate_route(request)

    await service.generate_route(request)

    await service.generate_route(request)

    stats = cache.get_stats()

    assert stats["hits"] == 2

    assert stats["misses"] == 1

    assert stats["writes"] == 1

    assert stats["hit_rate"] == 66.67


def test_reset_statistics():

    _, cache, _, _ = make_routing_service()

    cache.stats.hits = 10

    cache.stats.misses = 5

    cache.reset_stats()

    assert cache.stats.hits == 0

    assert cache.stats.misses == 0


@pytest.mark.asyncio
async def test_missing_cache_invalidation():

    _, cache, _, _ = make_routing_service()

    result = await cache.invalidate(
        "missing-key"
    )

    assert result is False
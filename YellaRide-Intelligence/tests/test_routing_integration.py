import pytest

from pydantic import ValidationError

from app.schemas.routing_profile import RoutingProvider

from app.schemas.provider_fallback import FailureType

from app.services.provider_errors import (
    ProviderError,
    AllProvidersFailedError
)

from app.services.route_validator import RouteValidator

from scripts.demo_provider_fallback import (
    create_synthetic_response
)

from tests.routing_test_helpers import (
    make_request,
    make_routing_service
)


@pytest.mark.asyncio
async def test_complete_routing_workflow():

    service, cache, _, calls = (
        make_routing_service()
    )

    request = make_request()

    response = await service.generate_route(
        request,
        vehicle="car"
    )

    report = RouteValidator().validate_response(
        request,
        response
    )

    assert report.is_valid is True

    assert response.status == "success"

    assert response.metadata.provider == "osrm"

    assert response.metadata.cached is False

    assert len(calls) == 1

    assert cache.stats.writes == 1


@pytest.mark.asyncio
async def test_complete_cache_hit_workflow():

    service, _, _, calls = (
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

    assert first.route.route_id == (
        second.route.route_id
    )

    assert len(calls) == 1


@pytest.mark.asyncio
async def test_different_destination_generates_route():

    service, _, _, calls = (
        make_routing_service()
    )

    first_request = make_request()

    second_request = make_request(
        destination={
            "latitude": 17.8000,
            "longitude": 83.4000
        }
    )

    first = await service.generate_route(
        first_request
    )

    second = await service.generate_route(
        second_request
    )

    assert first.route.route_id != (
        second.route.route_id
    )

    assert second.metadata.cached is False

    assert len(calls) == 2


@pytest.mark.asyncio
async def test_provider_failure_recovery():

    async def primary(request, resolution):

        raise ProviderError(
            FailureType.SERVER_ERROR,
            retryable=True
        )

    async def secondary(request, resolution):

        return create_synthetic_response(
            request,
            resolution
        )

    service, _, _, _ = make_routing_service(
        handlers={
            RoutingProvider.OSRM: primary,
            RoutingProvider.ORS: secondary
        }
    )

    response = await service.generate_route(
        make_request()
    )

    assert response.metadata.provider == "ors"


@pytest.mark.asyncio
async def test_invalid_primary_route_recovery():

    async def primary(request, resolution):

        response = create_synthetic_response(
            request,
            resolution
        )

        response.route.summary.duration_seconds = 1

        return response

    async def secondary(request, resolution):

        return create_synthetic_response(
            request,
            resolution
        )

    service, cache, _, _ = make_routing_service(
        handlers={
            RoutingProvider.OSRM: primary,
            RoutingProvider.ORS: secondary
        }
    )

    response = await service.generate_route(
        make_request()
    )

    assert response.metadata.provider == "ors"

    assert cache.stats.writes == 1


@pytest.mark.asyncio
async def test_all_providers_unavailable():

    async def unavailable(request, resolution):

        raise ProviderError(
            FailureType.SERVER_ERROR
        )

    service, cache, _, _ = make_routing_service(
        handlers={
            RoutingProvider.OSRM: unavailable,
            RoutingProvider.ORS: unavailable
        }
    )

    with pytest.raises(AllProvidersFailedError):

        await service.generate_route(
            make_request()
        )

    assert cache.stats.writes == 0


@pytest.mark.asyncio
async def test_cache_failure_does_not_stop_routing():

    service, cache, redis_client, _ = (
        make_routing_service()
    )

    redis_client.available = False

    response = await service.generate_route(
        make_request()
    )

    assert response.status == "success"

    assert response.metadata.cached is False

    assert cache.stats.errors >= 1


@pytest.mark.asyncio
async def test_invalid_cached_route_regeneration():

    service, cache, redis_client, calls = (
        make_routing_service()
    )

    request = make_request()

    first = await service.generate_route(
        request
    )

    key = service.prepare_cache_key(
        request
    )

    invalid_response = first.model_copy(
        deep=True
    )

    invalid_response.route.summary.duration_seconds = 1

    redis_client.storage[key] = (
        invalid_response.model_dump_json()
    )

    second = await service.generate_route(
        request
    )

    assert second.metadata.cached is False

    assert cache.stats.corrupted_entries == 1

    assert len(calls) == 2

    assert second.route.summary.duration_seconds > 1


@pytest.mark.asyncio
async def test_multi_stop_routing_workflow():

    service, _, _, _ = (
        make_routing_service()
    )

    request = make_request(
        waypoints=[
            {
                "latitude": 17.7000,
                "longitude": 83.2500
            },
            {
                "latitude": 17.7100,
                "longitude": 83.2800
            }
        ]
    )

    response = await service.generate_route(
        request
    )

    assert len(response.route.legs) == 3

    report = RouteValidator().validate_response(
        request,
        response
    )

    assert report.is_valid is True


@pytest.mark.parametrize(
    "profile,expected_provider",
    [
        ("driving", "osrm"),
        ("cycling", "ors"),
        ("walking", "ors")
    ]
)
@pytest.mark.asyncio
async def test_routing_profile_workflow(
    profile,
    expected_provider
):

    service, _, _, _ = (
        make_routing_service()
    )

    request = make_request(
        profile=profile
    )

    response = await service.generate_route(
        request
    )

    assert response.metadata.profile == profile

    assert response.metadata.provider == (
        expected_provider
    )

    assert RouteValidator().validate_response(
        request,
        response
    ).is_valid


@pytest.mark.parametrize(
    "geometry_format",
    ["geojson", "polyline", "polyline6"]
)
@pytest.mark.asyncio
async def test_geometry_format_workflow(
    geometry_format
):

    service, _, _, _ = (
        make_routing_service()
    )

    request = make_request(
        geometry_format=geometry_format
    )

    response = await service.generate_route(
        request
    )

    assert response.route.geometry.format == (
        geometry_format
    )

    assert RouteValidator().validate_response(
        request,
        response
    ).is_valid


@pytest.mark.asyncio
async def test_fallback_response_is_cached():

    calls = []

    async def primary(request, resolution):

        calls.append("osrm")

        raise ProviderError(
            FailureType.SERVER_ERROR
        )

    async def secondary(request, resolution):

        calls.append("ors")

        return create_synthetic_response(
            request,
            resolution
        )

    service, _, _, _ = make_routing_service(
        handlers={
            RoutingProvider.OSRM: primary,
            RoutingProvider.ORS: secondary
        }
    )

    request = make_request()

    first = await service.generate_route(
        request
    )

    second = await service.generate_route(
        request
    )

    assert first.metadata.provider == "ors"

    assert second.metadata.provider == "ors"

    assert second.metadata.cached is True

    assert calls == ["osrm", "ors"]


@pytest.mark.asyncio
async def test_request_not_modified():

    service, _, _, _ = (
        make_routing_service()
    )

    request = make_request()

    original = request.model_dump()

    await service.generate_route(
        request
    )

    assert request.model_dump() == original


@pytest.mark.asyncio
async def test_route_invalidation_workflow():

    service, _, _, calls = (
        make_routing_service()
    )

    request = make_request()

    first = await service.generate_route(
        request
    )

    await service.invalidate_route(
        request
    )

    second = await service.generate_route(
        request
    )

    assert first.route.route_id != (
        second.route.route_id
    )

    assert second.metadata.cached is False

    assert len(calls) == 2


def test_invalid_coordinates_rejected():

    with pytest.raises(ValidationError):

        make_request(
            origin={
                "latitude": 100,
                "longitude": 83.2185
            }
        )
        
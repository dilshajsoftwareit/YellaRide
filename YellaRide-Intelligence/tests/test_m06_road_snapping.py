import asyncio

import httpx
import pytest

from app.route_optimization.models import Coordinate

from app.pickup_optimization.config import (
    PickupOptimizationConfig,
)

from app.pickup_optimization.road_snapping import (
    SnappedRoadPoint,
    OSRMRoadSnappingProvider,
)

from app.pickup_optimization.exceptions import (
    PickupProviderError,
    PickupTimeoutError,
)


LOCATION = Coordinate(17.6868, 83.2185)


def waypoint(
    latitude=17.6869,
    longitude=83.2186,
    distance=15,
    name="Main Road",
):

    return {
        "location": [longitude, latitude],
        "distance": distance,
        "name": name,
    }


def response_data(*waypoints):

    return {
        "code": "Ok",
        "waypoints": list(waypoints),
    }


def parse(data, radius=150, limit=5):

    return OSRMRoadSnappingProvider.parse_response(
        data=data,
        radius_meters=radius,
        limit=limit,
    )


def test_valid_snapped_point():

    point = SnappedRoadPoint(
        location=LOCATION,
        distance_meters=20,
        road_name="Main Road",
    )

    assert point.distance_meters == 20
    assert point.provider == "osrm"


@pytest.mark.parametrize(
    "distance",
    [-1, float("nan"), float("inf")],
)
def test_invalid_snapped_distance(distance):

    with pytest.raises(ValueError):

        SnappedRoadPoint(
            location=LOCATION,
            distance_meters=distance,
        )


def test_coordinate_conversion():

    result = parse(
        response_data(
            waypoint(
                latitude=17.6869,
                longitude=83.2186,
            )
        )
    )

    assert len(result) == 1

    assert result[0].location.latitude == 17.6869

    assert result[0].location.longitude == 83.2186


def test_road_name_extraction():

    result = parse(
        response_data(
            waypoint(name="Beach Road")
        )
    )

    assert result[0].road_name == "Beach Road"


def test_distance_filter():

    result = parse(
        response_data(
            waypoint(distance=20),
            waypoint(
                latitude=17.6875,
                distance=200,
            ),
        )
    )

    assert len(result) == 1
    assert result[0].distance_meters == 20


def test_distance_sorting():

    result = parse(
        response_data(
            waypoint(distance=80),
            waypoint(
                latitude=17.6870,
                distance=10,
            ),
        )
    )

    assert result[0].distance_meters == 10
    assert result[1].distance_meters == 80


def test_duplicate_removal():

    result = parse(
        response_data(
            waypoint(distance=20),
            waypoint(distance=10),
        )
    )

    assert len(result) == 1
    assert result[0].distance_meters == 10


def test_candidate_limit():

    result = parse(
        response_data(
            waypoint(latitude=17.6869),
            waypoint(latitude=17.6870),
            waypoint(latitude=17.6871),
        ),
        limit=2,
    )

    assert len(result) == 2


def test_no_segment():

    result = parse({
        "code": "NoSegment",
    })

    assert result == []


def test_empty_waypoints():

    assert parse(response_data()) == []


def test_invalid_provider_code():

    with pytest.raises(PickupProviderError):

        parse({"code": "InvalidQuery"})


def test_invalid_waypoint_collection():

    with pytest.raises(PickupProviderError):

        parse({
            "code": "Ok",
            "waypoints": None,
        })


def test_malformed_waypoint():

    result = parse(
        response_data(
            {"name": "Invalid"},
            waypoint(),
        )
    )

    assert len(result) == 1


def test_missing_road_name():

    data = waypoint()

    del data["name"]

    result = parse(
        response_data(data)
    )

    assert result[0].road_name == ""


def test_successful_provider_request():

    async def run():

        def handler(request):

            assert (
                "/nearest/v1/driving/"
                "83.2185,17.6868"
                in request.url.path
            )

            assert request.url.params["number"] == "5"

            return httpx.Response(
                200,
                json=response_data(waypoint()),
            )

        transport = httpx.MockTransport(handler)

        async with httpx.AsyncClient(
            transport=transport
        ) as client:

            provider = OSRMRoadSnappingProvider(
                base_url="https://osrm.test",
                client=client,
            )

            result = await provider.find_nearest_roads(
                LOCATION
            )

            assert len(result) == 1

    asyncio.run(run())


def test_provider_timeout():

    async def run():

        def handler(request):

            raise httpx.ReadTimeout(
                "Timeout",
                request=request,
            )

        transport = httpx.MockTransport(handler)

        async with httpx.AsyncClient(
            transport=transport
        ) as client:

            provider = OSRMRoadSnappingProvider(
                base_url="https://osrm.test",
                client=client,
            )

            with pytest.raises(PickupTimeoutError):

                await provider.find_nearest_roads(
                    LOCATION
                )

    asyncio.run(run())


def test_provider_http_failure():

    async def run():

        def handler(request):

            return httpx.Response(
                503,
                json={
                    "code": "ServiceUnavailable"
                },
            )

        transport = httpx.MockTransport(handler)

        async with httpx.AsyncClient(
            transport=transport
        ) as client:

            provider = OSRMRoadSnappingProvider(
                base_url="https://osrm.test",
                client=client,
            )

            with pytest.raises(PickupProviderError):

                await provider.find_nearest_roads(
                    LOCATION
                )

    asyncio.run(run())


def test_provider_no_segment():

    async def run():

        def handler(request):

            return httpx.Response(
                400,
                json={"code": "NoSegment"},
            )

        transport = httpx.MockTransport(handler)

        async with httpx.AsyncClient(
            transport=transport
        ) as client:

            provider = OSRMRoadSnappingProvider(
                base_url="https://osrm.test",
                client=client,
            )

            result = await provider.find_nearest_roads(
                LOCATION
            )

            assert result == []

    asyncio.run(run())


def test_custom_search_radius():

    async def run():

        def handler(request):

            return httpx.Response(
                200,
                json=response_data(
                    waypoint(distance=100)
                ),
            )

        transport = httpx.MockTransport(handler)

        async with httpx.AsyncClient(
            transport=transport
        ) as client:

            config = PickupOptimizationConfig(
                search_radius_meters=50,
            )

            provider = OSRMRoadSnappingProvider(
                config=config,
                base_url="https://osrm.test",
                client=client,
            )

            result = await provider.find_nearest_roads(
                LOCATION
            )

            assert result == []

    asyncio.run(run())


@pytest.mark.parametrize(
    "number",
    [0, -1, 11, 2.5],
)
def test_invalid_candidate_count(number):

    provider = OSRMRoadSnappingProvider()

    with pytest.raises(ValueError):

        asyncio.run(
            provider.find_nearest_roads(
                LOCATION,
                number=number,
            )
        )


@pytest.mark.parametrize(
    "radius",
    [0, -10, float("nan")],
)
def test_invalid_search_radius(radius):

    provider = OSRMRoadSnappingProvider()

    with pytest.raises(ValueError):

        asyncio.run(
            provider.find_nearest_roads(
                LOCATION,
                radius_meters=radius,
            )
        )
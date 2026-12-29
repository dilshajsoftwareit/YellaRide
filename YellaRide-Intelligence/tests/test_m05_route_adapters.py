import pytest

from app.route_optimization.adapters import (
    OSRMRouteAdapter,
    ORSRouteAdapter,
)
from app.route_optimization.adapters.utils import (
    parse_geometry,
)
from app.route_optimization.engine import (
    RouteOptimizationEngine,
)
from app.route_optimization.models import (
    Coordinate,
    RouteOptimizationRequest,
)
from app.route_optimization.exceptions import (
    InvalidRouteError,
    RouteProviderError,
)


GEOMETRY = {
    "type": "LineString",
    "coordinates": [
        [83.2185, 17.6868],
        [83.2500, 17.7200],
        [83.3500, 17.7750],
    ],
}


@pytest.fixture
def route_request():

    return RouteOptimizationRequest(
        origin=Coordinate(17.6868, 83.2185),
        destination=Coordinate(17.7750, 83.3500),
        alternatives=3,
    )


async def mock_osrm_fetch(coordinates, params):

    return {
        "code": "Ok",
        "routes": [
            {
                "distance": 8500,
                "duration": 1080,
                "geometry": GEOMETRY,
            },
            {
                "distance": 7200,
                "duration": 1320,
                "geometry": GEOMETRY,
            },
        ],
    }


async def mock_ors_fetch(payload):

    return {
        "type": "FeatureCollection",
        "features": [
            {
                "properties": {
                    "summary": {
                        "distance": 9000,
                        "duration": 1100,
                    }
                },
                "geometry": GEOMETRY,
            }
        ],
    }


def test_geometry_conversion():

    points = parse_geometry(GEOMETRY)

    assert len(points) == 3
    assert points[0].latitude == 17.6868
    assert points[0].longitude == 83.2185


def test_invalid_geometry():

    with pytest.raises(InvalidRouteError):
        parse_geometry({})


def test_empty_geometry():

    with pytest.raises(InvalidRouteError):
        parse_geometry({
            "type": "LineString",
            "coordinates": [],
        })


@pytest.mark.asyncio
async def test_osrm_alternatives(route_request):

    adapter = OSRMRouteAdapter(mock_osrm_fetch)

    routes = await adapter.get_routes(route_request)

    assert len(routes) == 2


@pytest.mark.asyncio
async def test_osrm_distance(route_request):

    adapter = OSRMRouteAdapter(mock_osrm_fetch)

    routes = await adapter.get_routes(route_request)

    assert routes[0].distance_meters == 8500


@pytest.mark.asyncio
async def test_osrm_duration(route_request):

    adapter = OSRMRouteAdapter(mock_osrm_fetch)

    routes = await adapter.get_routes(route_request)

    assert routes[0].duration_seconds == 1080


@pytest.mark.asyncio
async def test_osrm_geometry(route_request):

    adapter = OSRMRouteAdapter(mock_osrm_fetch)

    routes = await adapter.get_routes(route_request)

    assert len(routes[0].geometry) == 3


@pytest.mark.asyncio
async def test_ors_route_generation(route_request):

    adapter = ORSRouteAdapter(mock_ors_fetch)

    routes = await adapter.get_routes(route_request)

    assert len(routes) == 1
    assert routes[0].provider == "ors"


@pytest.mark.asyncio
async def test_ors_distance(route_request):

    adapter = ORSRouteAdapter(mock_ors_fetch)

    routes = await adapter.get_routes(route_request)

    assert routes[0].distance_meters == 9000


def test_osrm_error_response():

    adapter = OSRMRouteAdapter(mock_osrm_fetch)

    with pytest.raises(RouteProviderError):
        adapter.parse_response({
            "code": "InvalidQuery"
        })


def test_ors_error_response():

    adapter = ORSRouteAdapter(mock_ors_fetch)

    with pytest.raises(RouteProviderError):
        adapter.parse_response({
            "error": "Provider unavailable"
        })


@pytest.mark.asyncio
async def test_osrm_engine_integration(route_request):

    adapter = OSRMRouteAdapter(mock_osrm_fetch)

    engine = RouteOptimizationEngine(adapter)

    routes = await engine.generate_routes(
        route_request
    )

    assert len(routes) == 2
    assert routes[0].provider == "osrm"


@pytest.mark.asyncio
async def test_ors_engine_integration(route_request):

    adapter = ORSRouteAdapter(mock_ors_fetch)

    engine = RouteOptimizationEngine(adapter)

    routes = await engine.generate_routes(
        route_request
    )

    assert len(routes) == 1
    assert routes[0].provider == "ors"


@pytest.mark.asyncio
async def test_osrm_request_parameters(route_request):

    async def fetch(coordinates, params):

        assert coordinates == (
            "83.2185,17.6868;83.35,17.775"
        )

        assert params["alternatives"] == "2"
        assert params["geometries"] == "geojson"

        return await mock_osrm_fetch(
            coordinates,
            params,
        )

    adapter = OSRMRouteAdapter(fetch)

    await adapter.get_routes(route_request)


@pytest.mark.asyncio
async def test_ors_request_parameters(route_request):

    async def fetch(payload):

        assert payload["coordinates"][0] == [
            83.2185, 17.6868
        ]

        assert payload[
            "alternative_routes"
        ]["target_count"] == 3

        return await mock_ors_fetch(payload)

    adapter = ORSRouteAdapter(fetch)

    await adapter.get_routes(route_request)
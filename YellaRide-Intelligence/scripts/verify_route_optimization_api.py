import asyncio
import sys
from pathlib import Path

from fastapi import FastAPI

# Direct execution puts scripts/ on the import path instead of the project root.
PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from app.route_optimization.api_router import router  # noqa: E402
from app.route_optimization.factory import create_route_optimization_service  # noqa: E402
from app.route_optimization.models import Coordinate, RouteCandidate  # noqa: E402
from app.route_optimization.visualization_router import router as visualization_router  # noqa: E402


def get_route_paths(application):
    """Return concrete paths from direct and included FastAPI routes."""

    paths = []

    for route in application.routes:

        if hasattr(route, "path"):
            paths.append(route.path)
            continue

        original_router = getattr(
            route,
            "original_router",
            None,
        )

        if original_router is None:
            continue

        paths.extend(
            nested_route.path
            for nested_route in original_router.routes
            if hasattr(nested_route, "path")
        )

    return paths


class DemoRoutingProvider:

    name = "demo_provider"

    async def get_routes(self, request):

        origin = request.origin
        destination = request.destination

        def create_geometry(offset):

            points = [origin]

            for fraction in (0.25, 0.50, 0.75):

                latitude = (
                    origin.latitude
                    + (
                        destination.latitude
                        - origin.latitude
                    ) * fraction
                )

                longitude = (
                    origin.longitude
                    + (
                        destination.longitude
                        - origin.longitude
                    ) * fraction
                )

                longitude += offset

                points.append(
                    Coordinate(
                        latitude=latitude,
                        longitude=longitude,
                    )
                )

            points.append(destination)

            return points

        return [
            RouteCandidate(
                route_id="route_a",
                distance_meters=8500,
                duration_seconds=1080,
                provider=self.name,
                geometry=create_geometry(0.0),
            ),
            RouteCandidate(
                route_id="route_b",
                distance_meters=7200,
                duration_seconds=1320,
                provider=self.name,
                geometry=create_geometry(-0.008),
            ),
            RouteCandidate(
                route_id="route_c",
                distance_meters=10100,
                duration_seconds=1500,
                provider=self.name,
                geometry=create_geometry(0.008),
            ),
        ]


class DemoETAProvider:

    async def predict_eta(
        self,
        route,
        request,
    ):

        predictions = {
            "route_a": 1140,
            "route_b": 1380,
            "route_c": 1560,
        }

        return predictions[route.route_id]


app = FastAPI(
    title="YellaRide Route Optimization Demo",
    version="1.0.0",
    description=(
        "M05 development API using simulated routes"
    ),
)


app.state.route_optimization_service = (
    create_route_optimization_service(
        primary_provider=DemoRoutingProvider(),
        eta_provider=DemoETAProvider(),
        use_redis=False,
    )
)


app.include_router(router)

app.include_router(visualization_router)


async def verify_api():
    """Exercise the demo in process without starting a server."""
    from httpx import ASGITransport, AsyncClient

    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://testserver"
    ) as client:
        response = await client.post(
            "/api/v1/routes/optimize",
            json={
                "origin": {"latitude": 17.6868, "longitude": 83.2185},
                "destination": {"latitude": 17.775, "longitude": 83.35},
                "preference": "balanced",
            },
        )
        response.raise_for_status()
        selected = response.json()["selected_route"]
        if selected["provider"] != DemoRoutingProvider.name or selected["eta_seconds"] <= 0:
            raise RuntimeError(f"Unexpected demo route: {selected}")
        print(f"Optimization passed: {selected['route_id']}, ETA {selected['eta_seconds']}s")

        page = await client.get("/api/v1/routes/visualization")
        page.raise_for_status()
        print("Visualization passed")


if __name__ == "__main__":
    asyncio.run(verify_api())

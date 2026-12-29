import asyncio
import json

from dataclasses import asdict

from app.route_optimization import (
    Coordinate,
    RouteCandidate,
    RoutePreference,
    RouteOptimizationRequest,
    RouteOptimizationService,
)


class DemoRoutingProvider:

    name = "demo"

    async def get_routes(self, request):

        return [
            RouteCandidate(
                route_id="route_a",
                distance_meters=8500,
                duration_seconds=1080,
                provider=self.name,
            ),
            RouteCandidate(
                route_id="route_b",
                distance_meters=7200,
                duration_seconds=1320,
                provider=self.name,
            ),
            RouteCandidate(
                route_id="route_c",
                distance_meters=10100,
                duration_seconds=1500,
                provider=self.name,
            ),
        ]


async def main():

    service = RouteOptimizationService(
        provider=DemoRoutingProvider()
    )

    print("=" * 65)
    print("YELLARIDE - ROUTE OPTIMIZATION VERIFICATION")
    print("=" * 65)

    for preference in RoutePreference:

        request = RouteOptimizationRequest(
            origin=Coordinate(17.6868, 83.2185),
            destination=Coordinate(17.7750, 83.3500),
            preference=preference,
            alternatives=3,
        )

        response = await service.optimize(request)

        selected = response.selected_route

        print(f"\nPreference: {preference.value.upper()}")
        print("-" * 65)

        print("Selected route:", selected.route_id)
        print("Distance:", selected.distance_km, "km")
        print("Duration:", selected.duration_minutes, "min")
        print("Score:", round(selected.score, 4))
        print("Provider:", selected.provider)
        print("Total routes:", response.total_routes)

        print(
            "Processing time:",
            response.processing_time_ms,
            "ms",
        )

        print("\nAlternative routes:")

        for route in response.alternative_routes:

            print(
                f"- {route.route_id} | "
                f"{route.distance_km} km | "
                f"{route.duration_minutes} min | "
                f"Score: {route.score:.4f}"
            )

    print("\nFINAL RESPONSE SAMPLE")
    print(json.dumps(asdict(response), indent=2))

    print("\nVERIFICATION COMPLETED")


if __name__ == "__main__":
    asyncio.run(main())
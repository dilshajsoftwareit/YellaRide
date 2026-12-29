from app.route_optimization.models import (
    RouteCandidate,
    RoutePreference,
)
from app.route_optimization.scoring import (
    RouteScoringEngine,
)


def main():

    routes = [
        RouteCandidate(
            route_id="route_a",
            distance_meters=8500,
            duration_seconds=1080,
            provider="osrm",
        ),
        RouteCandidate(
            route_id="route_b",
            distance_meters=7200,
            duration_seconds=1320,
            provider="osrm",
        ),
        RouteCandidate(
            route_id="route_c",
            distance_meters=10100,
            duration_seconds=1500,
            provider="osrm",
        ),
    ]

    engine = RouteScoringEngine()

    print("=" * 65)
    print("YELLARIDE - ROUTE SCORING VERIFICATION")
    print("=" * 65)

    for preference in RoutePreference:

        ranked_routes = engine.score_routes(
            routes,
            preference,
        )

        print(f"\nPreference: {preference.value.upper()}")
        print("-" * 65)

        for rank, route in enumerate(
            ranked_routes,
            start=1,
        ):

            print(
                f"{rank}. {route.route_id} | "
                f"{route.distance_km} km | "
                f"{route.duration_minutes} min | "
                f"Score: {route.score:.4f}"
            )

        print(
            "Recommended:",
            ranked_routes[0].route_id,
        )

    print("\nVERIFICATION COMPLETED")


if __name__ == "__main__":
    main()
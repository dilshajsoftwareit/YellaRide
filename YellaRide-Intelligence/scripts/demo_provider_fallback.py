import asyncio
import logging

from app.utils.route_geometry import convert_geometry

from app.schemas.route_request import RouteRequest

from app.schemas.route_response import (
    Route,
    RouteMetadata
)

from app.schemas.routing_profile import RoutingProvider

from app.schemas.provider_fallback import (
    FallbackPolicy,
    FailureType
)

from app.services.provider_fallback import (
    ProviderFallbackEngine
)

from app.services.provider_errors import ProviderError

from app.services.alternative_routes import (
    build_route_response
)

from app.services.waypoint_manager import (
    build_waypoint_plan,
    format_ors_coordinates
)


def create_synthetic_response(
    request,
    resolution
):
    speed_mapping = {
        "driving": 8.0,
        "cycling": 4.0,
        "walking": 1.4
    }

    speed_mps = speed_mapping[request.profile]

    plan = build_waypoint_plan(request)

    legs = []

    for leg in plan.legs:

        distance = (
            leg.straight_line_distance_meters * 1.3
        )

        duration = distance / speed_mps

        legs.append({
            "leg_index": leg.leg_index,
            "origin": leg.origin,
            "destination": leg.destination,
            "distance_meters": distance,
            "duration_seconds": duration
        })

    route = Route(
        summary={
            "distance_meters": sum(
                leg["distance_meters"]
                for leg in legs
            ),
            "duration_seconds": sum(
                leg["duration_seconds"]
                for leg in legs
            )
        },
        geometry={
            "format": "geojson",
            "data": {
                "type": "LineString",
                "coordinates": format_ors_coordinates(
                    request
                )
            }
        },
        legs=legs
    )
    route.geometry = convert_geometry(
        route.geometry,
        request.geometry_format
    )
    
    metadata = RouteMetadata(
        provider=resolution.provider.value,
        profile=request.profile,
        processing_time_ms=0
    )

    return build_route_response(
        request,
        [route],
        metadata
    )


async def simulated_osrm(
    request,
    resolution
):

    print("Calling simulated OSRM...")

    await asyncio.sleep(0.1)

    raise ProviderError(
        FailureType.SERVER_ERROR,
        retryable=True
    )


async def simulated_ors(
    request,
    resolution
):

    print("Calling simulated OpenRouteService...")

    await asyncio.sleep(0.2)

    return create_synthetic_response(
        request,
        resolution
    )


async def main():

    logging.basicConfig(
        level=logging.INFO,
        format="%(levelname)s | %(message)s"
    )

    request = RouteRequest(
        origin={
            "latitude": 17.6868,
            "longitude": 83.2185
        },
        destination={
            "latitude": 17.7215,
            "longitude": 83.3123
        },
        profile="driving"
    )

    engine = ProviderFallbackEngine(
        handlers={
            RoutingProvider.OSRM: simulated_osrm,
            RoutingProvider.ORS: simulated_ors
        },
        policy=FallbackPolicy(
            timeout_seconds=3,
            max_retries=1,
            total_timeout_seconds=10
        )
    )

    print("=" * 60)
    print("YellaRide Provider Fallback Engine")
    print("=" * 60)

    result = await engine.generate_route(
        request,
        vehicle="car"
    )

    print("\nSelected provider:")

    print(result.selected_provider.value)

    print("\nFallback used:", result.fallback_used)

    print("Total attempts:", result.total_attempts)

    print("Failed attempts:", result.failed_attempts)

    print(
        "Total duration:",
        round(result.total_duration_ms, 2),
        "ms"
    )

    print("\nAttempt history:")

    for attempt in result.attempts:

        print(
            attempt.provider.value,
            attempt.attempt_number,
            attempt.status.value,
            attempt.failure_type
        )

    print("\nFinal route response:")

    print(
        result.response.model_dump_json(
            indent=2
        )
    )

    print("\nProvider fallback successful")


if __name__ == "__main__":

    asyncio.run(main())

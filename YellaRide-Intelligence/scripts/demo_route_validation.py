import asyncio
import json

from app.schemas.route_request import RouteRequest

from app.schemas.routing_profile import RoutingProvider

from app.services.routing_profiles import (
    resolve_routing_profile
)

from app.services.route_validator import RouteValidator

from app.services.provider_fallback import (
    ProviderFallbackEngine
)

from app.schemas.provider_fallback import FallbackPolicy

from scripts.demo_provider_fallback import (
    create_synthetic_response
)


def make_request():

    return RouteRequest(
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


def print_report(title, report):

    print("\n" + "=" * 60)

    print(title)

    print("=" * 60)

    print(
        json.dumps(
            report.to_dict(),
            indent=2
        )
    )


async def invalid_provider(
    request,
    resolution
):

    response = create_synthetic_response(
        request,
        resolution
    )

    response.route.summary.duration_seconds = 1

    return response


async def valid_provider(
    request,
    resolution
):

    return create_synthetic_response(
        request,
        resolution
    )


async def main():

    request = make_request()

    validator = RouteValidator()

    resolution = resolve_routing_profile(
        request,
        RoutingProvider.OSRM,
        "car"
    )

    valid_response = create_synthetic_response(
        request,
        resolution
    )

    valid_report = validator.validate_response(
        request,
        valid_response
    )

    print_report(
        "Scenario 1 - Valid route",
        valid_report
    )

    invalid_distance = valid_response.model_copy(
        deep=True
    )

    invalid_distance.route.summary.distance_meters *= 2

    print_report(
        "Scenario 2 - Incorrect distance",
        validator.validate_response(
            request,
            invalid_distance
        )
    )

    invalid_speed = valid_response.model_copy(
        deep=True
    )

    invalid_speed.route.summary.duration_seconds = 1

    print_report(
        "Scenario 3 - Unrealistic speed",
        validator.validate_response(
            request,
            invalid_speed
        )
    )

    invalid_origin = valid_response.model_copy(
        deep=True
    )

    invalid_origin.route.geometry.data.coordinates[0] = (
        80.0,
        15.0
    )

    print_report(
        "Scenario 4 - Incorrect geometry origin",
        validator.validate_response(
            request,
            invalid_origin
        )
    )

    print("\n" + "=" * 60)

    print("Scenario 5 - Validation and provider fallback")

    print("=" * 60)

    engine = ProviderFallbackEngine(
        handlers={
            RoutingProvider.OSRM: invalid_provider,
            RoutingProvider.ORS: valid_provider
        },
        policy=FallbackPolicy(
            max_retries=0
        ),
        validator=validator
    )

    result = await engine.generate_route(
        request,
        vehicle="car"
    )

    print(
        "Selected provider:",
        result.selected_provider.value
    )

    print(
        "Fallback used:",
        result.fallback_used
    )

    print(
        "Total attempts:",
        result.total_attempts
    )

    print("\nRoute validation demonstration completed")


if __name__ == "__main__":

    asyncio.run(main())

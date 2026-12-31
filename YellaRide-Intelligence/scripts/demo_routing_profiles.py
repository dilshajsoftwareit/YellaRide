from app.schemas.route_request import RouteRequest

from app.schemas.routing_profile import (
    VehicleCategory,
    RoutingProvider
)

from app.services.routing_profiles import (
    get_vehicle_profile,
    get_supported_profiles,
    get_eligible_providers,
    check_provider_capabilities,
    resolve_routing_profile,
    validate_vehicle_profile,
    UnsupportedProfileError
)


ORIGIN = {
    "latitude": 17.6868,
    "longitude": 83.2185
}

DESTINATION = {
    "latitude": 17.7215,
    "longitude": 83.3123
}


def main():

    print("=" * 60)
    print("YellaRide Routing Profile Management")
    print("=" * 60)

    print("\nVehicle profile mappings:")

    for vehicle in VehicleCategory:

        configuration = get_vehicle_profile(
            vehicle
        )

        print(
            f"{vehicle.value:12} -> "
            f"{configuration.profile:10} | "
            f"Approximate: "
            f"{configuration.is_approximate}"
        )

    print("\nProvider supported profiles:")

    for provider in RoutingProvider:

        print(
            provider.value,
            get_supported_profiles(provider)
        )

    request = RouteRequest(
        origin=ORIGIN,
        destination=DESTINATION,
        profile="driving",
        alternatives=True
    )

    print("\nEligible driving providers:")

    for provider in get_eligible_providers(
        request
    ):

        print(provider.value)

    resolution = resolve_routing_profile(
        request=request,
        provider="osrm",
        vehicle="bike"
    )

    print("\nBike taxi routing configuration:")

    print(
        resolution.model_dump_json(indent=2)
    )

    cycling_request = RouteRequest(
        origin=ORIGIN,
        destination=DESTINATION,
        profile="cycling"
    )

    print("\nCycling provider eligibility:")

    for provider in RoutingProvider:

        result = check_provider_capabilities(
            cycling_request,
            provider
        )

        print(
            provider.value,
            result.supported,
            result.reasons
        )

    multi_stop_request = RouteRequest(
        origin=ORIGIN,
        destination=DESTINATION,
        profile="driving",
        alternatives=True,
        waypoints=[
            {
                "latitude": 17.7000,
                "longitude": 83.2500
            }
        ]
    )

    print("\nMulti-stop alternative providers:")

    print(
        get_eligible_providers(
            multi_stop_request
        )
    )

    print("\nInvalid vehicle profile test:")

    try:

        validate_vehicle_profile(
            "bike",
            "cycling"
        )

    except UnsupportedProfileError as error:

        print("Correctly rejected:", error)

    print("\nRouting profile management successful")


if __name__ == "__main__":

    main()

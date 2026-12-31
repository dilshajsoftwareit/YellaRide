from enum import Enum

from types import MappingProxyType

from app.schemas.route_request import RouteRequest

from app.schemas.routing_profile import (
    VehicleCategory,
    RoutingProvider,
    VehicleProfile,
    ProviderCapability,
    ProfileResolution,
    CapabilityResult
)


class UnsupportedProfileError(ValueError):

    pass


class UnsupportedCapabilityError(ValueError):

    pass


VEHICLE_PROFILES = MappingProxyType({

    VehicleCategory.BIKE: VehicleProfile(
        vehicle=VehicleCategory.BIKE,
        profile="driving",
        is_approximate=True,
        description="Motorcycle using car routing"
    ),

    VehicleCategory.AUTO: VehicleProfile(
        vehicle=VehicleCategory.AUTO,
        profile="driving",
        is_approximate=True,
        description="Auto rickshaw using car routing"
    ),

    VehicleCategory.MINI: VehicleProfile(
        vehicle=VehicleCategory.MINI,
        profile="driving",
        description="Compact passenger car"
    ),

    VehicleCategory.SEDAN: VehicleProfile(
        vehicle=VehicleCategory.SEDAN,
        profile="driving",
        description="Sedan passenger car"
    ),

    VehicleCategory.CAR: VehicleProfile(
        vehicle=VehicleCategory.CAR,
        profile="driving",
        description="Standard passenger car"
    ),

    VehicleCategory.SUV: VehicleProfile(
        vehicle=VehicleCategory.SUV,
        profile="driving",
        description="SUV passenger vehicle"
    ),

    VehicleCategory.BICYCLE: VehicleProfile(
        vehicle=VehicleCategory.BICYCLE,
        profile="cycling",
        description="Non-motorized bicycle"
    ),

    VehicleCategory.PEDESTRIAN: VehicleProfile(
        vehicle=VehicleCategory.PEDESTRIAN,
        profile="walking",
        description="Pedestrian navigation"
    )

})


PROVIDER_CAPABILITIES = MappingProxyType({

    (RoutingProvider.OSRM, "driving"):
        ProviderCapability(
            provider=RoutingProvider.OSRM,
            profile="driving",
            provider_profile="driving",
            max_waypoints=10,
            supports_alternatives=True,
            supports_steps=True,
            supports_multi_stop_alternatives=False
        ),

    (RoutingProvider.ORS, "driving"):
        ProviderCapability(
            provider=RoutingProvider.ORS,
            profile="driving",
            provider_profile="driving-car",
            max_waypoints=10,
            supports_alternatives=True,
            supports_steps=True,
            supports_multi_stop_alternatives=False
        ),

    (RoutingProvider.ORS, "cycling"):
        ProviderCapability(
            provider=RoutingProvider.ORS,
            profile="cycling",
            provider_profile="cycling-regular",
            max_waypoints=10,
            supports_alternatives=True,
            supports_steps=True,
            supports_multi_stop_alternatives=False
        ),

    (RoutingProvider.ORS, "walking"):
        ProviderCapability(
            provider=RoutingProvider.ORS,
            profile="walking",
            provider_profile="foot-walking",
            max_waypoints=10,
            supports_alternatives=True,
            supports_steps=True,
            supports_multi_stop_alternatives=False
        )

})


DEFAULT_PROVIDER_ORDER = (
    RoutingProvider.OSRM,
    RoutingProvider.ORS
)


def normalize_profile(profile: str | Enum) -> str:

    if isinstance(profile, Enum):

        profile = profile.value

    if not isinstance(profile, str):

        raise UnsupportedProfileError(
            "Routing profile must be a string"
        )

    normalized = profile.strip().lower()

    supported_profiles = {
        "driving",
        "cycling",
        "walking"
    }

    if normalized not in supported_profiles:

        raise UnsupportedProfileError(
            f"Unsupported routing profile: {profile}"
        )

    return normalized


def get_vehicle_profile(
    vehicle: VehicleCategory | str
) -> VehicleProfile:

    vehicle = VehicleCategory(vehicle)

    return VEHICLE_PROFILES[vehicle]


def resolve_vehicle_profile(
    vehicle: VehicleCategory | str
) -> str:

    configuration = get_vehicle_profile(vehicle)

    return configuration.profile


def validate_vehicle_profile(
    vehicle: VehicleCategory | str,
    profile: str
) -> None:

    configuration = get_vehicle_profile(vehicle)

    profile = normalize_profile(profile)

    if configuration.profile != profile:

        raise UnsupportedProfileError(
            f"Vehicle '{configuration.vehicle.value}' "
            f"requires profile '{configuration.profile}', "
            f"not '{profile}'"
        )


def get_provider_capability(
    provider: RoutingProvider | str,
    profile: str
) -> ProviderCapability:

    provider = RoutingProvider(provider)

    profile = normalize_profile(profile)

    capability = PROVIDER_CAPABILITIES.get(
        (provider, profile)
    )

    if capability is None:

        raise UnsupportedProfileError(
            f"Provider '{provider.value}' does not "
            f"support profile '{profile}'"
        )

    return capability


def map_provider_profile(
    provider: RoutingProvider | str,
    profile: str
) -> str:

    capability = get_provider_capability(
        provider,
        profile
    )

    return capability.provider_profile


def get_supported_profiles(
    provider: RoutingProvider | str
) -> list[str]:

    provider = RoutingProvider(provider)

    return sorted(
        profile
        for current_provider, profile
        in PROVIDER_CAPABILITIES
        if current_provider == provider
    )


def check_provider_capabilities(
    request: RouteRequest,
    provider: RoutingProvider | str
) -> CapabilityResult:

    provider = RoutingProvider(provider)

    reasons = []

    try:

        capability = get_provider_capability(
            provider,
            request.profile
        )

    except UnsupportedProfileError as error:

        return CapabilityResult(
            provider=provider,
            supported=False,
            reasons=(str(error),)
        )

    waypoint_count = len(request.waypoints)

    alternatives_requested = (
        request.alternatives
        and request.max_alternatives > 0
    )

    if waypoint_count > capability.max_waypoints:

        reasons.append(
            f"Maximum supported waypoints: "
            f"{capability.max_waypoints}"
        )

    if (
        alternatives_requested
        and not capability.supports_alternatives
    ):

        reasons.append(
            "Alternative routes are not supported"
        )

    if (
        alternatives_requested
        and waypoint_count > 0
        and not capability.supports_multi_stop_alternatives
    ):

        reasons.append(
            "Alternative routes with intermediate "
            "waypoints are not enabled"
        )

    if (
        request.include_steps
        and not capability.supports_steps
    ):

        reasons.append(
            "Navigation steps are not supported"
        )

    return CapabilityResult(
        provider=provider,
        supported=not reasons,
        reasons=tuple(reasons)
    )


def validate_provider_request(
    request: RouteRequest,
    provider: RoutingProvider | str
) -> None:

    result = check_provider_capabilities(
        request,
        provider
    )

    if not result.supported:

        raise UnsupportedCapabilityError(
            "; ".join(result.reasons)
        )


def get_eligible_providers(
    request: RouteRequest
) -> list[RoutingProvider]:

    eligible_providers = []

    for provider in DEFAULT_PROVIDER_ORDER:

        result = check_provider_capabilities(
            request,
            provider
        )

        if result.supported:

            eligible_providers.append(provider)

    return eligible_providers


def resolve_routing_profile(
    request: RouteRequest,
    provider: RoutingProvider | str,
    vehicle: VehicleCategory | str | None = None
) -> ProfileResolution:

    provider = RoutingProvider(provider)

    profile = normalize_profile(
        request.profile
    )

    warnings = []

    approximate = False

    if vehicle is not None:

        vehicle = VehicleCategory(vehicle)

        validate_vehicle_profile(
            vehicle,
            profile
        )

        vehicle_configuration = get_vehicle_profile(
            vehicle
        )

        approximate = (
            vehicle_configuration.is_approximate
        )

        if approximate:

            warnings.append(
                f"{vehicle.value} uses car-based routing. "
                "Vehicle-specific road restrictions "
                "may not be represented."
            )

    validate_provider_request(
        request,
        provider
    )

    provider_profile = map_provider_profile(
        provider,
        profile
    )

    return ProfileResolution(
        vehicle=vehicle,
        provider=provider,
        profile=profile,
        provider_profile=provider_profile,
        is_approximate=approximate,
        waypoint_count=len(request.waypoints),
        alternatives_requested=(
            request.alternatives
            and request.max_alternatives > 0
        ),
        warnings=tuple(warnings)
    )

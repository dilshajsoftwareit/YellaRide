import pytest

from app.schemas.route_request import RouteRequest

from app.schemas.routing_profile import (
    RoutingProvider,
    VehicleCategory
)

from app.services.routing_profiles import (
    normalize_profile,
    get_vehicle_profile,
    resolve_vehicle_profile,
    validate_vehicle_profile,
    get_provider_capability,
    map_provider_profile,
    get_supported_profiles,
    check_provider_capabilities,
    validate_provider_request,
    get_eligible_providers,
    resolve_routing_profile,
    UnsupportedProfileError,
    UnsupportedCapabilityError
)


ORIGIN = {
    "latitude": 17.6868,
    "longitude": 83.2185
}

DESTINATION = {
    "latitude": 17.7215,
    "longitude": 83.3123
}

WAYPOINT = {
    "latitude": 17.7000,
    "longitude": 83.2500
}


def make_request(**options):

    return RouteRequest(
        origin=ORIGIN,
        destination=DESTINATION,
        **options
    )


@pytest.mark.parametrize(
    "vehicle,expected",
    [
        ("bike", "driving"),
        ("auto", "driving"),
        ("mini", "driving"),
        ("sedan", "driving"),
        ("car", "driving"),
        ("suv", "driving"),
        ("bicycle", "cycling"),
        ("pedestrian", "walking")
    ]
)
def test_vehicle_profile_mapping(
    vehicle,
    expected
):

    assert resolve_vehicle_profile(
        vehicle
    ) == expected


@pytest.mark.parametrize(
    "vehicle",
    ["bike", "auto"]
)
def test_approximate_vehicle_profiles(vehicle):

    configuration = get_vehicle_profile(
        vehicle
    )

    assert configuration.is_approximate is True


def test_standard_car_profile():

    configuration = get_vehicle_profile("car")

    assert configuration.is_approximate is False


def test_invalid_vehicle():

    with pytest.raises(ValueError):

        get_vehicle_profile("unknown")


def test_profile_normalization():

    assert normalize_profile(
        " DRIVING "
    ) == "driving"


def test_invalid_profile():

    with pytest.raises(UnsupportedProfileError):

        normalize_profile("flying")


def test_valid_vehicle_profile():

    validate_vehicle_profile(
        "car",
        "driving"
    )


@pytest.mark.parametrize(
    "vehicle,profile",
    [
        ("bike", "cycling"),
        ("auto", "walking"),
        ("bicycle", "driving"),
        ("pedestrian", "driving")
    ]
)
def test_invalid_vehicle_profile(
    vehicle,
    profile
):

    with pytest.raises(UnsupportedProfileError):

        validate_vehicle_profile(
            vehicle,
            profile
        )


@pytest.mark.parametrize(
    "provider,profile,expected",
    [
        ("osrm", "driving", "driving"),
        ("ors", "driving", "driving-car"),
        ("ors", "cycling", "cycling-regular"),
        ("ors", "walking", "foot-walking")
    ]
)
def test_provider_profile_mapping(
    provider,
    profile,
    expected
):

    assert map_provider_profile(
        provider,
        profile
    ) == expected


@pytest.mark.parametrize(
    "profile",
    ["cycling", "walking"]
)
def test_unsupported_osrm_profiles(profile):

    with pytest.raises(UnsupportedProfileError):

        get_provider_capability(
            "osrm",
            profile
        )


def test_invalid_provider():

    with pytest.raises(ValueError):

        get_provider_capability(
            "unknown",
            "driving"
        )


def test_osrm_supported_profiles():

    assert get_supported_profiles(
        "osrm"
    ) == ["driving"]


def test_ors_supported_profiles():

    assert get_supported_profiles(
        "ors"
    ) == [
        "cycling",
        "driving",
        "walking"
    ]


def test_driving_provider_capability():

    request = make_request(
        profile="driving"
    )

    result = check_provider_capabilities(
        request,
        "osrm"
    )

    assert result.supported is True

    assert result.reasons == ()


def test_unsupported_provider_capability():

    request = make_request(
        profile="cycling"
    )

    result = check_provider_capabilities(
        request,
        "osrm"
    )

    assert result.supported is False

    assert len(result.reasons) > 0


def test_direct_route_alternatives():

    request = make_request(
        alternatives=True
    )

    result = check_provider_capabilities(
        request,
        "osrm"
    )

    assert result.supported is True


def test_multi_stop_without_alternatives():

    request = make_request(
        alternatives=False,
        waypoints=[WAYPOINT]
    )

    result = check_provider_capabilities(
        request,
        "osrm"
    )

    assert result.supported is True


@pytest.mark.parametrize(
    "provider",
    ["osrm", "ors"]
)
def test_multi_stop_with_alternatives(provider):

    request = make_request(
        alternatives=True,
        waypoints=[WAYPOINT]
    )

    result = check_provider_capabilities(
        request,
        provider
    )

    assert result.supported is False


def test_zero_alternative_limit():

    request = make_request(
        alternatives=True,
        max_alternatives=0,
        waypoints=[WAYPOINT]
    )

    result = check_provider_capabilities(
        request,
        "osrm"
    )

    assert result.supported is True


def test_validate_provider_request():

    request = make_request()

    validate_provider_request(
        request,
        "osrm"
    )


def test_invalid_provider_request():

    request = make_request(
        profile="walking"
    )

    with pytest.raises(
        UnsupportedCapabilityError
    ):

        validate_provider_request(
            request,
            "osrm"
        )


def test_driving_eligible_providers():

    request = make_request(
        profile="driving"
    )

    providers = get_eligible_providers(
        request
    )

    assert providers == [
        RoutingProvider.OSRM,
        RoutingProvider.ORS
    ]


@pytest.mark.parametrize(
    "profile",
    ["cycling", "walking"]
)
def test_non_driving_eligible_providers(profile):

    request = make_request(
        profile=profile
    )

    providers = get_eligible_providers(
        request
    )

    assert providers == [
        RoutingProvider.ORS
    ]


def test_no_eligible_providers():

    request = make_request(
        alternatives=True,
        waypoints=[WAYPOINT]
    )

    assert get_eligible_providers(
        request
    ) == []


def test_resolve_car_profile():

    request = make_request()

    result = resolve_routing_profile(
        request,
        "osrm",
        "car"
    )

    assert result.vehicle == VehicleCategory.CAR

    assert result.profile == "driving"

    assert result.provider_profile == "driving"

    assert result.is_approximate is False

    assert result.warnings == ()


def test_resolve_bike_profile():

    request = make_request()

    result = resolve_routing_profile(
        request,
        "ors",
        "bike"
    )

    assert result.is_approximate is True

    assert result.provider_profile == "driving-car"

    assert len(result.warnings) == 1


def test_resolve_without_vehicle():

    request = make_request()

    result = resolve_routing_profile(
        request,
        "osrm"
    )

    assert result.vehicle is None

    assert result.profile == "driving"


def test_resolution_preserves_waypoint_count():

    request = make_request(
        waypoints=[WAYPOINT]
    )

    result = resolve_routing_profile(
        request,
        "osrm",
        "car"
    )

    assert result.waypoint_count == 1


def test_resolution_invalid_vehicle_profile():

    request = make_request(
        profile="cycling"
    )

    with pytest.raises(UnsupportedProfileError):

        resolve_routing_profile(
            request,
            "ors",
            "bike"
        )


def test_resolution_does_not_modify_request():

    request = make_request(
        alternatives=True
    )

    original = request.model_dump()

    resolve_routing_profile(
        request,
        "osrm",
        "car"
    )

    assert request.model_dump() == original
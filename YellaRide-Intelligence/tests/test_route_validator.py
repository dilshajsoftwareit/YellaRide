import asyncio

import pytest

from uuid import uuid4

from app.utils.route_geometry import convert_geometry

from app.schemas.route_request import RouteRequest

from app.schemas.routing_profile import RoutingProvider

from app.schemas.route_validation import (
    ValidationCode,
    ValidationSeverity,
    ValidationIssue,
    ValidationReport,
    RouteValidationConfig
)

from app.schemas.provider_fallback import (
    FallbackPolicy,
    FailureType
)

from app.services.route_validator import RouteValidator

from app.services.routing_profiles import (
    resolve_routing_profile
)

from app.services.provider_fallback import (
    ProviderFallbackEngine
)

from app.services.provider_errors import (
    AllProvidersFailedError
)

from app.utils.route_geometry import convert_geometry

from scripts.demo_provider_fallback import (
    create_synthetic_response
)

def test_geometry_format_mismatch():

    request = make_request(
        geometry_format="polyline"
    )

    response = make_response(request)

    # Deliberately introduce a geometry format mismatch.
    response.route.geometry = convert_geometry(
        response.route.geometry,
        "geojson"
    )

    report = RouteValidator().validate_response(
        request,
        response
    )

    assert report.is_valid is False

    assert ValidationCode.GEOMETRY_FORMAT_MISMATCH in (
        get_codes(report)
    )
def make_request(**options):

    values = {
        "origin": {
            "latitude": 17.6868,
            "longitude": 83.2185
        },
        "destination": {
            "latitude": 17.7215,
            "longitude": 83.3123
        }
    }

    values.update(options)

    return RouteRequest(**values)


def make_response(
    request=None,
    provider=RoutingProvider.OSRM
):

    request = request or make_request()

    resolution = resolve_routing_profile(
        request,
        provider
    )

    return create_synthetic_response(
        request,
        resolution
    )


def get_codes(report):

    return {
        issue.code
        for issue in report.issues
    }


def test_default_configuration():

    config = RouteValidationConfig()

    assert config.endpoint_tolerance_meters == 100

    assert config.max_driving_speed_kmh == 160


def test_valid_route():

    request = make_request()

    response = make_response(request)

    report = RouteValidator().validate_response(
        request,
        response
    )

    assert report.is_valid is True

    assert report.error_count == 0


def test_distance_mismatch():

    request = make_request()

    response = make_response(request)

    response.route.summary.distance_meters *= 2

    report = RouteValidator().validate_response(
        request,
        response
    )

    assert report.is_valid is False

    assert ValidationCode.DISTANCE_MISMATCH in (
        get_codes(report)
    )


def test_duration_mismatch():

    request = make_request()

    response = make_response(request)

    response.route.summary.duration_seconds *= 2

    report = RouteValidator().validate_response(
        request,
        response
    )

    assert ValidationCode.DURATION_MISMATCH in (
        get_codes(report)
    )


def test_distance_rounding_tolerance():

    request = make_request()

    response = make_response(request)

    response.route.summary.distance_meters += 1

    report = RouteValidator().validate_response(
        request,
        response
    )

    assert ValidationCode.DISTANCE_MISMATCH not in (
        get_codes(report)
    )


def test_duration_rounding_tolerance():

    request = make_request()

    response = make_response(request)

    response.route.summary.duration_seconds += 1

    report = RouteValidator().validate_response(
        request,
        response
    )

    assert ValidationCode.DURATION_MISMATCH not in (
        get_codes(report)
    )


def test_origin_mismatch():

    request = make_request()

    response = make_response(request)

    response.route.geometry.data.coordinates[0] = (
        80.0,
        15.0
    )

    report = RouteValidator().validate_response(
        request,
        response
    )

    assert ValidationCode.ORIGIN_MISMATCH in (
        get_codes(report)
    )


def test_destination_mismatch():

    request = make_request()

    response = make_response(request)

    response.route.geometry.data.coordinates[-1] = (
        80.0,
        15.0
    )

    report = RouteValidator().validate_response(
        request,
        response
    )

    assert ValidationCode.DESTINATION_MISMATCH in (
        get_codes(report)
    )



@pytest.mark.parametrize(
    "geometry_format",
    ["geojson", "polyline", "polyline6"]
)
def test_supported_geometry_formats(geometry_format):

    request = make_request(
        geometry_format=geometry_format
    )

    response = make_response(request)

    response.route.geometry = convert_geometry(
        response.route.geometry,
        request.geometry_format
    )

    report = RouteValidator().validate_response(
        request,
        response
    )

    assert report.is_valid is True

    assert response.route.geometry.format == geometry_format

    request = make_request(
        geometry_format=geometry_format
    )

    response = make_response(request)

    response.route.geometry = convert_geometry(
        response.route.geometry,
        request.geometry_format
    )

    report = RouteValidator().validate_response(
        request,
        response
    )

    assert report.is_valid is True


def test_invalid_polyline():

    request = make_request(
        geometry_format="polyline"
    )

    response = make_response(request)

    response.route.geometry = (
        response.route.geometry.model_copy(
            update={
                "format": request.geometry_format,
                "data": "!"
            }
        )
    )

    report = RouteValidator().validate_response(
        request,
        response
    )

    assert ValidationCode.INVALID_GEOMETRY in (
        get_codes(report)
    )


def test_speed_calculation():

    validator = RouteValidator()

    assert validator.calculate_speed(
        1000,
        60
    ) == pytest.approx(60)


@pytest.mark.parametrize(
    "profile,expected",
    [
        ("driving", 160),
        ("cycling", 60),
        ("walking", 15)
    ]
)
def test_profile_speed_limits(
    profile,
    expected
):

    assert RouteValidator().get_speed_limit(
        profile
    ) == expected


def test_unrealistic_route_speed():

    request = make_request()

    response = make_response(request)

    response.route.summary.duration_seconds = 1

    report = RouteValidator().validate_response(
        request,
        response
    )

    assert ValidationCode.UNREALISTIC_SPEED in (
        get_codes(report)
    )


def test_unrealistic_leg_speed():

    request = make_request()

    response = make_response(request)

    response.route.legs[0].duration_seconds = 1

    report = RouteValidator().validate_response(
        request,
        response
    )

    assert ValidationCode.UNREALISTIC_SPEED in (
        get_codes(report)
    )


def test_zero_duration():

    request = make_request()

    response = make_response(request)

    response.route.summary.duration_seconds = 0

    report = RouteValidator().validate_response(
        request,
        response
    )

    assert ValidationCode.INVALID_DURATION in (
        get_codes(report)
    )


def test_impossible_leg_distance():

    request = make_request()

    response = make_response(request)

    response.route.legs[0].distance_meters = 1

    response.route.summary.distance_meters = 1

    report = RouteValidator().validate_response(
        request,
        response
    )

    assert ValidationCode.IMPOSSIBLE_DISTANCE in (
        get_codes(report)
    )


def test_geometry_length_warning():

    request = make_request()

    response = make_response(request)

    response.route.summary.distance_meters *= 3

    response.route.legs[0].distance_meters *= 3

    response.route.summary.duration_seconds *= 3

    response.route.legs[0].duration_seconds *= 3

    report = RouteValidator().validate_response(
        request,
        response
    )

    assert ValidationCode.GEOMETRY_LENGTH_MISMATCH in (
        get_codes(report)
    )

    assert report.warning_count >= 1

    assert report.is_valid is True


def test_invalid_leg_count():

    request = make_request()

    response = make_response(request)

    response.route.legs = []

    report = RouteValidator().validate_response(
        request,
        response
    )

    assert ValidationCode.INVALID_ROUTE_LEGS in (
        get_codes(report)
    )


def test_valid_waypoints():

    request = make_request(
        waypoints=[
            {
                "latitude": 17.7000,
                "longitude": 83.2500
            },
            {
                "latitude": 17.7100,
                "longitude": 83.2800
            }
        ]
    )

    response = make_response(request)

    report = RouteValidator().validate_response(
        request,
        response
    )

    assert report.is_valid is True


def test_disconnected_waypoint():

    request = make_request(
        waypoints=[
            {
                "latitude": 17.7000,
                "longitude": 83.2500
            }
        ]
    )

    response = make_response(request)

    response.route.legs[1].origin = (
        request.destination
    )

    report = RouteValidator().validate_response(
        request,
        response
    )

    assert ValidationCode.INVALID_ROUTE_LEGS in (
        get_codes(report)
    )


def test_duplicate_alternative():

    request = make_request(
        alternatives=True
    )

    response = make_response(request)

    duplicate = response.route.model_copy(
        deep=True
    )

    duplicate.route_id = uuid4()

    response.alternatives.append(
        duplicate
    )

    report = RouteValidator().validate_response(
        request,
        response
    )

    assert ValidationCode.DUPLICATE_ROUTE in (
        get_codes(report)
    )


def test_alternative_limit():

    request = make_request(
        alternatives=False
    )

    response = make_response(request)

    alternative = response.route.model_copy(
        deep=True
    )

    alternative.route_id = uuid4()

    response.alternatives.append(
        alternative
    )

    report = RouteValidator().validate_response(
        request,
        response
    )

    assert ValidationCode.ALTERNATIVE_LIMIT_EXCEEDED in (
        get_codes(report)
    )


def test_profile_mismatch():

    request = make_request()

    response = make_response(request)

    response.metadata.profile = "walking"

    report = RouteValidator().validate_response(
        request,
        response
    )

    assert ValidationCode.PROFILE_MISMATCH in (
        get_codes(report)
    )


def test_quality_score_without_issues():

    report = ValidationReport()

    assert report.quality_score == 100

    assert report.is_valid is True


def test_quality_score_with_warning():

    report = ValidationReport(
        issues=[
            ValidationIssue(
                code=(
                    ValidationCode.GEOMETRY_LENGTH_MISMATCH
                ),
                severity=ValidationSeverity.WARNING,
                message="Geometry warning"
            )
        ]
    )

    assert report.quality_score == 95

    assert report.is_valid is True


def test_quality_score_with_error():

    report = ValidationReport(
        issues=[
            ValidationIssue(
                code=ValidationCode.DISTANCE_MISMATCH,
                severity=ValidationSeverity.ERROR,
                message="Distance mismatch"
            )
        ]
    )

    assert report.quality_score == 75

    assert report.is_valid is False


def test_quality_score_minimum():

    issue = ValidationIssue(
        code=ValidationCode.UNREALISTIC_SPEED,
        severity=ValidationSeverity.ERROR,
        message="Invalid speed"
    )

    report = ValidationReport(
        issues=[issue] * 10
    )

    assert report.quality_score == 0


def test_report_serialization():

    report = ValidationReport()

    result = report.to_dict()

    assert result["is_valid"] is True

    assert result["quality_score"] == 100

    assert result["error_count"] == 0


def test_validation_preserves_response():

    request = make_request()

    response = make_response(request)

    original = response.model_dump()

    RouteValidator().validate_response(
        request,
        response
    )

    assert response.model_dump() == original


def test_invalid_provider_response_triggers_fallback():

    async def primary(request, resolution):

        response = create_synthetic_response(
            request,
            resolution
        )

        response.route.summary.duration_seconds = 1

        return response

    async def secondary(request, resolution):

        return create_synthetic_response(
            request,
            resolution
        )

    engine = ProviderFallbackEngine(
        handlers={
            RoutingProvider.OSRM: primary,
            RoutingProvider.ORS: secondary
        },
        policy=FallbackPolicy(
            max_retries=0
        )
    )

    result = asyncio.run(
        engine.generate_route(make_request())
    )

    assert result.selected_provider == (
        RoutingProvider.ORS
    )

    assert result.fallback_used is True

    assert result.attempts[0].failure_type == (
        FailureType.INVALID_RESPONSE
    )


def test_all_invalid_providers_fail():

    async def invalid_handler(
        request,
        resolution
    ):

        response = create_synthetic_response(
            request,
            resolution
        )

        response.route.summary.duration_seconds = 1

        return response

    engine = ProviderFallbackEngine(
        handlers={
            RoutingProvider.OSRM: invalid_handler,
            RoutingProvider.ORS: invalid_handler
        },
        policy=FallbackPolicy(
            max_retries=0
        )
    )

    with pytest.raises(AllProvidersFailedError):

        asyncio.run(
            engine.generate_route(make_request())
        )
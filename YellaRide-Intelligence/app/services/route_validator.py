import math

from app.schemas.route_request import RouteRequest

from app.schemas.route_response import (
    Route,
    RouteResponse
)

from app.schemas.route_validation import (
    ValidationCode,
    ValidationSeverity,
    ValidationIssue,
    ValidationReport,
    RouteValidationConfig
)

from app.services.waypoint_manager import (
    haversine_distance,
    validate_route_legs
)

from app.services.alternative_routes import (
    generate_route_fingerprint
)

from app.utils.route_geometry import (
    geometry_to_coordinates
)


class RouteValidator:

    def __init__(
        self,
        config: RouteValidationConfig | None = None
    ):

        self.config = config or RouteValidationConfig()

    def add_issue(
        self,
        report: ValidationReport,
        code: ValidationCode,
        message: str,
        route: Route | None = None,
        severity: ValidationSeverity = (
            ValidationSeverity.ERROR
        ),
        expected: float | None = None,
        actual: float | None = None
    ) -> None:

        report.issues.append(
            ValidationIssue(
                code=code,
                severity=severity,
                message=message,
                route_id=(
                    str(route.route_id)
                    if route is not None
                    else None
                ),
                expected=expected,
                actual=actual
            )
        )

    def calculate_speed(
        self,
        distance_meters: float,
        duration_seconds: float
    ) -> float:

        if duration_seconds <= 0:

            return 0.0

        return (
            distance_meters
            / duration_seconds
            * 3.6
        )

    def get_speed_limit(
        self,
        profile
    ) -> float:

        limits = {
            "driving":
                self.config.max_driving_speed_kmh,

            "cycling":
                self.config.max_cycling_speed_kmh,

            "walking":
                self.config.max_walking_speed_kmh
        }

        return limits[profile]

    def validate_geometry(
        self,
        request: RouteRequest,
        route: Route,
        report: ValidationReport
    ) -> bool:

        if route.geometry.format != request.geometry_format:

            self.add_issue(
                report,
                ValidationCode.GEOMETRY_FORMAT_MISMATCH,
                "Route geometry format does not match request",
                route
            )

        try:

            coordinates = geometry_to_coordinates(
                route.geometry
            )

        except ValueError:

            self.add_issue(
                report,
                ValidationCode.INVALID_GEOMETRY,
                "Route geometry could not be decoded",
                route
            )

            return False

        origin_difference = haversine_distance(
            request.origin,
            coordinates[0]
        )

        destination_difference = haversine_distance(
            request.destination,
            coordinates[-1]
        )

        tolerance = (
            self.config.endpoint_tolerance_meters
        )

        if origin_difference > tolerance:

            self.add_issue(
                report,
                ValidationCode.ORIGIN_MISMATCH,
                "Geometry origin is too far from pickup",
                route,
                expected=tolerance,
                actual=origin_difference
            )

        if destination_difference > tolerance:

            self.add_issue(
                report,
                ValidationCode.DESTINATION_MISMATCH,
                "Geometry destination is too far from drop-off",
                route,
                expected=tolerance,
                actual=destination_difference
            )

        geometry_distance = math.fsum(
            haversine_distance(first, second)
            for first, second in zip(
                coordinates,
                coordinates[1:]
            )
        )

        route_distance = (
            route.summary.distance_meters
        )

        allowed_difference = max(
            self.config.geometry_length_tolerance_meters,
            route_distance
            * self.config.geometry_length_tolerance_ratio
        )

        if abs(
            geometry_distance - route_distance
        ) > allowed_difference:

            self.add_issue(
                report,
                ValidationCode.GEOMETRY_LENGTH_MISMATCH,
                "Geometry length differs from reported distance",
                route,
                severity=ValidationSeverity.WARNING,
                expected=route_distance,
                actual=geometry_distance
            )

        return True

    def validate_leg_connectivity(
        self,
        request: RouteRequest,
        route: Route,
        report: ValidationReport
    ) -> None:

        try:

            validate_route_legs(
                request,
                route,
                snap_tolerance_meters=(
                    self.config.waypoint_tolerance_meters
                )
            )

        except ValueError as error:

            self.add_issue(
                report,
                ValidationCode.INVALID_ROUTE_LEGS,
                str(error),
                route
            )

    def validate_summary(
        self,
        route: Route,
        report: ValidationReport
    ) -> None:

        expected_distance = math.fsum(
            leg.distance_meters
            for leg in route.legs
        )

        expected_duration = math.fsum(
            leg.duration_seconds
            for leg in route.legs
        )

        actual_distance = (
            route.summary.distance_meters
        )

        actual_duration = (
            route.summary.duration_seconds
        )

        distance_tolerance = max(
            self.config.distance_tolerance_meters,
            expected_distance
            * self.config.distance_tolerance_ratio
        )

        duration_tolerance = max(
            self.config.duration_tolerance_seconds,
            expected_duration
            * self.config.duration_tolerance_ratio
        )

        if abs(
            expected_distance - actual_distance
        ) > distance_tolerance:

            self.add_issue(
                report,
                ValidationCode.DISTANCE_MISMATCH,
                "Route distance does not match leg totals",
                route,
                expected=expected_distance,
                actual=actual_distance
            )

        if abs(
            expected_duration - actual_duration
        ) > duration_tolerance:

            self.add_issue(
                report,
                ValidationCode.DURATION_MISMATCH,
                "Route duration does not match leg totals",
                route,
                expected=expected_duration,
                actual=actual_duration
            )

    def validate_geographical_distance(
        self,
        route: Route,
        report: ValidationReport
    ) -> None:

        for leg in route.legs:

            minimum_distance = haversine_distance(
                leg.origin,
                leg.destination
            )

            tolerance = max(
                self.config.minimum_distance_tolerance_meters,
                minimum_distance
                * self.config.minimum_distance_tolerance_ratio
            )

            if (
                leg.distance_meters + tolerance
                < minimum_distance
            ):

                self.add_issue(
                    report,
                    ValidationCode.IMPOSSIBLE_DISTANCE,
                    (
                        f"Leg {leg.leg_index} distance "
                        "is below geographical distance"
                    ),
                    route,
                    expected=minimum_distance,
                    actual=leg.distance_meters
                )

    def validate_speed(
        self,
        request: RouteRequest,
        route: Route,
        report: ValidationReport
    ) -> None:

        maximum_speed = self.get_speed_limit(
            request.profile
        )

        segments = [
            (
                "Route summary",
                route.summary.distance_meters,
                route.summary.duration_seconds
            )
        ]

        segments.extend(
            (
                f"Leg {leg.leg_index}",
                leg.distance_meters,
                leg.duration_seconds
            )
            for leg in route.legs
        )

        for name, distance, duration in segments:

            if distance > 0 and duration <= 0:

                self.add_issue(
                    report,
                    ValidationCode.INVALID_DURATION,
                    f"{name} has distance but no duration",
                    route,
                    actual=duration
                )

                continue

            speed = self.calculate_speed(
                distance,
                duration
            )

            if speed > maximum_speed:

                self.add_issue(
                    report,
                    ValidationCode.UNREALISTIC_SPEED,
                    f"{name} exceeds maximum average speed",
                    route,
                    expected=maximum_speed,
                    actual=speed
                )

    def validate_route(
        self,
        request: RouteRequest,
        route: Route
    ) -> ValidationReport:

        report = ValidationReport(
            checked_routes=1
        )

        self.validate_geometry(
            request,
            route,
            report
        )

        self.validate_leg_connectivity(
            request,
            route,
            report
        )

        self.validate_summary(
            route,
            report
        )

        self.validate_geographical_distance(
            route,
            report
        )

        self.validate_speed(
            request,
            route,
            report
        )

        return report

    def validate_response(
        self,
        request: RouteRequest,
        response: RouteResponse
    ) -> ValidationReport:

        report = ValidationReport()

        if response.metadata.profile != request.profile:

            self.add_issue(
                report,
                ValidationCode.PROFILE_MISMATCH,
                "Response routing profile does not match request"
            )

        allowed_alternatives = (
            request.max_alternatives
            if request.alternatives
            else 0
        )

        if len(response.alternatives) > allowed_alternatives:

            self.add_issue(
                report,
                ValidationCode.ALTERNATIVE_LIMIT_EXCEEDED,
                "Response contains too many alternatives",
                expected=allowed_alternatives,
                actual=len(response.alternatives)
            )

        routes = [
            response.route,
            *response.alternatives
        ]

        fingerprints = set()

        for route in routes:

            route_report = self.validate_route(
                request,
                route
            )

            report.checked_routes += 1

            report.issues.extend(
                route_report.issues
            )

            invalid_geometry = any(
                issue.code == ValidationCode.INVALID_GEOMETRY
                for issue in route_report.issues
            )

            if invalid_geometry:

                continue

            fingerprint = generate_route_fingerprint(
                route
            )

            if fingerprint in fingerprints:

                self.add_issue(
                    report,
                    ValidationCode.DUPLICATE_ROUTE,
                    "Duplicate route geometry detected",
                    route
                )

            fingerprints.add(fingerprint)

        return report

from dataclasses import dataclass
from enum import Enum
from math import (
    radians,
    sin,
    cos,
    sqrt,
    asin,
    isfinite,
)
from typing import Optional, Tuple

from app.route_optimization.models import Coordinate

from app.pickup_optimization.config import (
    PickupOptimizationConfig,
    DEFAULT_PICKUP_CONFIG,
)

from app.pickup_optimization.models import (
    PickupOptimizationRequest,
)

from app.pickup_optimization.exceptions import (
    InvalidPickupLocationError,
)


class GPSAccuracyLevel(str, Enum):

    EXCELLENT = "excellent"
    GOOD = "good"
    MODERATE = "moderate"
    POOR = "poor"
    UNRELIABLE = "unreliable"
    UNKNOWN = "unknown"


@dataclass(frozen=True)
class PickupValidationResult:

    is_valid: bool
    optimization_allowed: bool

    gps_accuracy_level: GPSAccuracyLevel

    direct_distance_meters: float
    effective_walking_limit_meters: float

    warnings: Tuple[str, ...] = ()

    @property
    def direct_distance_km(self) -> float:

        return round(
            self.direct_distance_meters / 1000,
            3,
        )


class PickupLocationValidator:

    EARTH_RADIUS_METERS = 6371000.0

    def __init__(
        self,
        config: Optional[
            PickupOptimizationConfig
        ] = None,
    ):

        self.config = (
            config or DEFAULT_PICKUP_CONFIG
        )

    @staticmethod
    def validate_coordinate(
        coordinate: Coordinate,
    ) -> None:

        if not isinstance(coordinate, Coordinate):

            raise InvalidPickupLocationError(
                "Invalid coordinate object"
            )

        latitude = coordinate.latitude
        longitude = coordinate.longitude

        if (
            isinstance(latitude, bool)
            or isinstance(longitude, bool)
            or not isinstance(latitude, (int, float))
            or not isinstance(longitude, (int, float))
        ):

            raise InvalidPickupLocationError(
                "Coordinates must be numeric"
            )

        if (
            not isfinite(latitude)
            or not isfinite(longitude)
        ):

            raise InvalidPickupLocationError(
                "Coordinates must be finite"
            )

        if not -90 <= latitude <= 90:

            raise InvalidPickupLocationError(
                "Latitude is outside valid range"
            )

        if not -180 <= longitude <= 180:

            raise InvalidPickupLocationError(
                "Longitude is outside valid range"
            )

    def classify_gps_accuracy(
        self,
        accuracy_meters: Optional[float],
    ) -> GPSAccuracyLevel:

        if accuracy_meters is None:

            return GPSAccuracyLevel.UNKNOWN

        if (
            isinstance(accuracy_meters, bool)
            or not isinstance(
                accuracy_meters, (int, float)
            )
            or not isfinite(accuracy_meters)
            or accuracy_meters < 0
        ):

            raise InvalidPickupLocationError(
                "Invalid GPS accuracy"
            )

        if (
            accuracy_meters
            > self.config.max_gps_accuracy_meters
        ):

            return GPSAccuracyLevel.UNRELIABLE

        if accuracy_meters <= 10:

            return GPSAccuracyLevel.EXCELLENT

        if accuracy_meters <= 30:

            return GPSAccuracyLevel.GOOD

        if accuracy_meters <= 50:

            return GPSAccuracyLevel.MODERATE

        if accuracy_meters <= 100:

            return GPSAccuracyLevel.POOR

        return GPSAccuracyLevel.UNRELIABLE

    @classmethod
    def calculate_direct_distance(
        cls,
        origin: Coordinate,
        destination: Coordinate,
    ) -> float:

        cls.validate_coordinate(origin)
        cls.validate_coordinate(destination)

        lat1 = radians(origin.latitude)
        lon1 = radians(origin.longitude)

        lat2 = radians(destination.latitude)
        lon2 = radians(destination.longitude)

        delta_lat = lat2 - lat1
        delta_lon = lon2 - lon1

        a = (
            sin(delta_lat / 2) ** 2
            + cos(lat1)
            * cos(lat2)
            * sin(delta_lon / 2) ** 2
        )

        a = min(1.0, max(0.0, a))

        distance = (
            2
            * cls.EARTH_RADIUS_METERS
            * asin(sqrt(a))
        )

        return round(distance, 2)

    def validate(
        self,
        request: PickupOptimizationRequest,
    ) -> PickupValidationResult:

        if not isinstance(
            request, PickupOptimizationRequest
        ):

            raise InvalidPickupLocationError(
                "Invalid pickup optimization request"
            )

        self.validate_coordinate(
            request.driver_location
        )

        self.validate_coordinate(
            request.passenger_location
        )

        accuracy_level = self.classify_gps_accuracy(
            request.gps_accuracy_meters
        )

        warnings = []

        optimization_allowed = (
            request.allow_alternative_pickup
        )

        walking_limit = min(
            request.max_walking_distance_meters,
            self.config.max_walking_distance_meters,
        )

        if not request.allow_alternative_pickup:

            warnings.append(
                "Passenger disabled alternative pickup"
            )

        if accuracy_level == GPSAccuracyLevel.UNKNOWN:

            optimization_allowed = False

            warnings.append(
                "Passenger GPS accuracy is unavailable"
            )

        elif accuracy_level in (
            GPSAccuracyLevel.POOR,
            GPSAccuracyLevel.UNRELIABLE,
        ):

            optimization_allowed = False

            warnings.append(
                "Passenger GPS accuracy is insufficient"
            )

        elif accuracy_level == GPSAccuracyLevel.MODERATE:

            warnings.append(
                "Passenger GPS accuracy is moderate"
            )

        if walking_limit <= 0:

            optimization_allowed = False

            warnings.append(
                "Passenger walking limit is zero"
            )

        if (
            request.max_walking_distance_meters
            > self.config.max_walking_distance_meters
        ):

            warnings.append(
                "Walking limit reduced to system maximum"
            )

        direct_distance = self.calculate_direct_distance(
            request.driver_location,
            request.passenger_location,
        )

        return PickupValidationResult(
            is_valid=True,
            optimization_allowed=optimization_allowed,
            gps_accuracy_level=accuracy_level,
            direct_distance_meters=direct_distance,
            effective_walking_limit_meters=walking_limit,
            warnings=tuple(warnings),
        )
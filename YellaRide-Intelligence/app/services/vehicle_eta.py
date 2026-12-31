
import math

from dataclasses import dataclass
from types import MappingProxyType
from typing import Mapping, Optional, Union

from app.schemas.eta import VehicleType


# ==========================================================
# Vehicle Speed Profile
# ==========================================================

@dataclass(frozen=True)
class VehicleSpeedProfile:

    vehicle_type: VehicleType
    average_speed_kmh: float
    description: str

    def __post_init__(self):

        if not isinstance(
            self.vehicle_type,
            VehicleType,
        ):
            raise ValueError("Invalid vehicle type")

        if (
            not math.isfinite(self.average_speed_kmh)
            or self.average_speed_kmh <= 0
        ):
            raise ValueError(
                "Average speed must be finite "
                "and greater than zero"
            )


# ==========================================================
# Default Vehicle Profiles
# ==========================================================

DEFAULT_VEHICLE_PROFILES = MappingProxyType({

    VehicleType.BIKE: VehicleSpeedProfile(
        vehicle_type=VehicleType.BIKE,
        average_speed_kmh=35.0,
        description="Urban two-wheeler",
    ),

    VehicleType.AUTO: VehicleSpeedProfile(
        vehicle_type=VehicleType.AUTO,
        average_speed_kmh=25.0,
        description="Auto rickshaw",
    ),

    VehicleType.CAR: VehicleSpeedProfile(
        vehicle_type=VehicleType.CAR,
        average_speed_kmh=30.0,
        description="Standard passenger car",
    ),

    VehicleType.SUV: VehicleSpeedProfile(
        vehicle_type=VehicleType.SUV,
        average_speed_kmh=30.0,
        description="Sport utility vehicle",
    ),
})


# ==========================================================
# Vehicle ETA Configuration
# ==========================================================

class VehicleETAService:

    def __init__(
        self,
        speed_overrides: Optional[
            Mapping[VehicleType, float]
        ] = None,
    ):

        self._profiles = dict(
            DEFAULT_VEHICLE_PROFILES
        )

        if speed_overrides is not None:

            for vehicle, speed in speed_overrides.items():

                vehicle_type = VehicleType(vehicle)

                current_profile = self._profiles[
                    vehicle_type
                ]

                self._profiles[vehicle_type] = (
                    VehicleSpeedProfile(
                        vehicle_type=vehicle_type,
                        average_speed_kmh=speed,
                        description=(
                            current_profile.description
                        ),
                    )
                )

    # ------------------------------------------------------
    # Get Vehicle Profile
    # ------------------------------------------------------

    def get_profile(
        self,
        vehicle_type: Union[VehicleType, str],
    ) -> VehicleSpeedProfile:

        vehicle = VehicleType(vehicle_type)

        return self._profiles[vehicle]

    # ------------------------------------------------------
    # Get Average Speed
    # ------------------------------------------------------

    def get_average_speed(
        self,
        vehicle_type: Union[VehicleType, str],
    ) -> float:

        profile = self.get_profile(vehicle_type)

        return profile.average_speed_kmh

    # ------------------------------------------------------
    # List All Vehicle Profiles
    # ------------------------------------------------------

    def list_profiles(
        self,
    ) -> Mapping[VehicleType, VehicleSpeedProfile]:

        return MappingProxyType(
            dict(self._profiles)
        )

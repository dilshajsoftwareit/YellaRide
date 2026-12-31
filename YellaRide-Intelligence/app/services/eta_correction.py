
import math

from dataclasses import dataclass
from typing import Iterable, Mapping, Optional, Union

from app.schemas.eta import VehicleType

# ==========================================================
# Correction Configuration
# ==========================================================

@dataclass(frozen=True)
class CorrectionConfig:

    default_factor: float = 1.0
    minimum_factor: float = 0.8
    maximum_factor: float = 1.5
    minimum_samples: int = 5

    def __post_init__(self):

        factors = (
            self.default_factor,
            self.minimum_factor,
            self.maximum_factor,
        )

        if not all(
            math.isfinite(value) for value in factors
        ):
            raise ValueError(
                "Correction factors must be finite"
            )

        if self.minimum_factor <= 0:
            raise ValueError(
                "Minimum factor must be positive"
            )

        if not (
            self.minimum_factor <= 1.0
            <= self.maximum_factor
        ):
            raise ValueError(
                "Correction limits must include 1.0"
            )

        if not (
            self.minimum_factor
            <= self.default_factor
            <= self.maximum_factor
        ):
            raise ValueError(
                "Default correction factor is out of range"
            )

        if (
            type(self.minimum_samples) is not int
            or self.minimum_samples < 1
        ):
            raise ValueError(
                "Minimum samples must be a positive integer"
            )

# ==========================================================
# Historical Journey Record
# ==========================================================

@dataclass(frozen=True)
class HistoricalETARecord:

    predicted_duration_seconds: float
    actual_duration_seconds: float

    def __post_init__(self):

        durations = (
            self.predicted_duration_seconds,
            self.actual_duration_seconds,
        )

        if not all(
            math.isfinite(value) and value > 0
            for value in durations
        ):
            raise ValueError(
                "Historical durations must be "
                "finite and positive"
            )

# ==========================================================
# Correction Result
# ==========================================================

@dataclass(frozen=True)
class ETACorrectionResult:

    original_duration_seconds: float
    corrected_duration_seconds: float
    correction_seconds: float
    correction_factor: float
    correction_applied: bool

# ==========================================================
# Historical Calibration Result
# ==========================================================

@dataclass(frozen=True)
class CalibrationResult:

    sample_count: int
    raw_factor: float
    correction_factor: float
    sufficient_data: bool
    was_clamped: bool

# ==========================================================
# ETA Correction Service
# ==========================================================

class ETACorrectionService:

    def __init__(
        self,
        config: Optional[CorrectionConfig] = None,
        vehicle_factors: Optional[
            Mapping[VehicleType, float]
        ] = None,
    ):

        self.config = (
            config
            if config is not None
            else CorrectionConfig()
        )

        self._vehicle_factors = {}

        if vehicle_factors is not None:

            for vehicle, factor in (
                vehicle_factors.items()
            ):

                vehicle_type = VehicleType(vehicle)

                self._validate_factor(factor)

                self._vehicle_factors[
                    vehicle_type
                ] = factor

    # ------------------------------------------------------
    # Validate Correction Factor
    # ------------------------------------------------------

    def _validate_factor(
        self,
        factor: float,
    ) -> None:

        if not math.isfinite(factor):
            raise ValueError(
                "Correction factor must be finite"
            )

        if not (
            self.config.minimum_factor
            <= factor
            <= self.config.maximum_factor
        ):
            raise ValueError(
                "Correction factor is out of range"
            )

    # ------------------------------------------------------
    # Restrict Historical Correction Factor
    # ------------------------------------------------------

    def clamp_factor(
        self,
        factor: float,
    ) -> float:

        if (
            not math.isfinite(factor)
            or factor <= 0
        ):
            raise ValueError(
                "Invalid historical correction factor"
            )

        return max(
            self.config.minimum_factor,
            min(
                factor,
                self.config.maximum_factor,
            ),
        )

    # ------------------------------------------------------
    # Resolve Vehicle Correction Factor
    # ------------------------------------------------------

    def get_factor(
        self,
        vehicle_type: Union[VehicleType, str],
    ) -> float:

        vehicle = VehicleType(vehicle_type)

        return self._vehicle_factors.get(
            vehicle,
            self.config.default_factor,
        )

    # ------------------------------------------------------
    # Apply ETA Correction
    # ------------------------------------------------------

    def correct_duration(
        self,
        duration_seconds: float,
        vehicle_type: Union[VehicleType, str],
        correction_factor: Optional[float] = None,
    ) -> ETACorrectionResult:

        if (
            not math.isfinite(duration_seconds)
            or duration_seconds < 0
        ):
            raise ValueError(
                "Duration must be finite and non-negative"
            )

        vehicle = VehicleType(vehicle_type)

        factor = (
            correction_factor
            if correction_factor is not None
            else self.get_factor(vehicle)
        )

        self._validate_factor(factor)

        # Zero-distance journeys need no correction.
        if duration_seconds == 0:
            factor = 1.0

        corrected_duration = (
            duration_seconds * factor
        )

        if not math.isfinite(corrected_duration):
            raise ValueError(
                "Corrected duration is too large"
            )

        difference = (
            corrected_duration - duration_seconds
        )

        return ETACorrectionResult(
            original_duration_seconds=duration_seconds,
            corrected_duration_seconds=corrected_duration,
            correction_seconds=difference,
            correction_factor=factor,
            correction_applied=difference != 0,
        )

    # ------------------------------------------------------
    # Historical Journey Calibration
    # ------------------------------------------------------

    def calibrate(
        self,
        records: Iterable[HistoricalETARecord],
    ) -> CalibrationResult:

        samples = list(records)

        sample_count = len(samples)

        if sample_count < self.config.minimum_samples:

            return CalibrationResult(
                sample_count=sample_count,
                raw_factor=1.0,
                correction_factor=(
                    self.config.default_factor
                ),
                sufficient_data=False,
                was_clamped=False,
            )

        predicted_total = math.fsum(
            record.predicted_duration_seconds
            for record in samples
        )

        actual_total = math.fsum(
            record.actual_duration_seconds
            for record in samples
        )

        raw_factor = (
            actual_total / predicted_total
        )

        bounded_factor = self.clamp_factor(
            raw_factor
        )

        return CalibrationResult(
            sample_count=sample_count,
            raw_factor=raw_factor,
            correction_factor=bounded_factor,
            sufficient_data=True,
            was_clamped=bounded_factor != raw_factor,
        )

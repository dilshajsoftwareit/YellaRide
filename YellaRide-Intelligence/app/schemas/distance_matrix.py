
from datetime import datetime
from enum import Enum
from typing import List, Optional

from pydantic import BaseModel, Field, model_validator

from app.schemas.eta import (
    ETACoordinate,
    ETAResponse,
    TrafficLevel,
    VehicleType,
)


MAX_ORIGINS = 50
MAX_DESTINATIONS = 50
MAX_MATRIX_PAIRS = 400


# ==========================================================
# Matrix Cell Status
# ==========================================================

class MatrixCellStatus(str, Enum):

    SUCCESS = "success"
    FAILED = "failed"


# ==========================================================
# Matrix Origin
# ==========================================================

class MatrixOrigin(BaseModel):

    origin_id: str = Field(
        min_length=1,
        max_length=100,
        pattern=r"^\S+$",
    )

    location: ETACoordinate

    vehicle_type: VehicleType = VehicleType.CAR

    traffic_level: TrafficLevel = TrafficLevel.NORMAL


# ==========================================================
# Matrix Destination
# ==========================================================

class MatrixDestination(BaseModel):

    destination_id: str = Field(
        min_length=1,
        max_length=100,
        pattern=r"^\S+$",
    )

    location: ETACoordinate


# ==========================================================
# Distance Matrix Request
# ==========================================================

class DistanceMatrixRequest(BaseModel):

    origins: List[MatrixOrigin] = Field(
        min_length=1,
        max_length=MAX_ORIGINS,
    )

    destinations: List[MatrixDestination] = Field(
        min_length=1,
        max_length=MAX_DESTINATIONS,
    )

    departure_time: Optional[datetime] = None

    @model_validator(mode="after")
    def validate_matrix(self):

        total_pairs = (
            len(self.origins)
            * len(self.destinations)
        )

        if total_pairs > MAX_MATRIX_PAIRS:

            raise ValueError(
                f"Matrix cannot exceed "
                f"{MAX_MATRIX_PAIRS} pairs"
            )

        origin_ids = [
            origin.origin_id
            for origin in self.origins
        ]

        destination_ids = [
            destination.destination_id
            for destination in self.destinations
        ]

        if len(origin_ids) != len(set(origin_ids)):

            raise ValueError(
                "Duplicate origin identifiers"
            )

        if (
            len(destination_ids)
            != len(set(destination_ids))
        ):

            raise ValueError(
                "Duplicate destination identifiers"
            )

        if self.departure_time is not None:

            if self.departure_time.utcoffset() is None:

                raise ValueError(
                    "Departure time must include timezone"
                )

        return self

    @property
    def total_pairs(self) -> int:

        return (
            len(self.origins)
            * len(self.destinations)
        )


# ==========================================================
# Individual Matrix Cell
# ==========================================================

class MatrixCell(BaseModel):

    origin_id: str

    destination_id: str

    status: MatrixCellStatus

    eta: Optional[ETAResponse] = None

    error_code: Optional[str] = None

    @model_validator(mode="after")
    def validate_cell(self):

        if self.status == MatrixCellStatus.SUCCESS:

            if self.eta is None:

                raise ValueError(
                    "Successful cell requires ETA"
                )

            if self.error_code is not None:

                raise ValueError(
                    "Successful cell cannot contain error"
                )

        else:

            if self.eta is not None:

                raise ValueError(
                    "Failed cell cannot contain ETA"
                )

            if not self.error_code:

                raise ValueError(
                    "Failed cell requires error code"
                )

        return self


# ==========================================================
# Matrix Response
# ==========================================================

class DistanceMatrixResponse(BaseModel):

    origin_ids: List[str]

    destination_ids: List[str]

    matrix: List[List[MatrixCell]]

    total_pairs: int = Field(ge=1)

    successful_pairs: int = Field(ge=0)

    failed_pairs: int = Field(ge=0)

    estimated_pairs: int = Field(ge=0)

    cached_pairs: int = Field(ge=0)

    processing_time_ms: float = Field(ge=0)

    departure_time: datetime

    @property
    def success_rate(self) -> float:

        return (
            self.successful_pairs
            / self.total_pairs
        ) * 100

    @property
    def distance_matrix_meters(
        self,
    ) -> List[List[Optional[float]]]:

        return [
            [
                cell.eta.distance_meters
                if cell.eta is not None
                else None

                for cell in row
            ]
            for row in self.matrix
        ]

    @property
    def duration_matrix_seconds(
        self,
    ) -> List[List[Optional[float]]]:

        return [
            [
                cell.eta.duration_seconds
                if cell.eta is not None
                else None

                for cell in row
            ]
            for row in self.matrix
        ]

from typing import Optional

from pydantic import BaseModel, Field, AwareDatetime


class GPSPoint(BaseModel):

    latitude: float = Field(ge=-90, le=90)

    longitude: float = Field(ge=-180, le=180)

    accuracy: float = Field(
        ge=0,
        allow_inf_nan=False
    )

    timestamp: AwareDatetime


class GPSFilterRequest(BaseModel):

    current: GPSPoint

    previous: Optional[GPSPoint] = None

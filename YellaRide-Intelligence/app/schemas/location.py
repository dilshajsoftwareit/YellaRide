from pydantic import BaseModel, Field

class Coordinates(BaseModel):

    latitude: float = Field(
        ge=-90,
        le=90,
        allow_inf_nan=False
    )

    longitude: float = Field(
        ge=-180,
        le=180,
        allow_inf_nan=False
    )

class LocationRequest(Coordinates):

    accuracy: float | None = Field(
        default=None,
        ge=0,
        allow_inf_nan=False
    )

class LocationValidationResponse(BaseModel):

    valid: bool
    accuracy_status: str
    recommended_action: str

class GeocodingRequest(BaseModel):

    address: str = Field(
        min_length=3,
        max_length=300
    )

class DistanceRequest(BaseModel):

    pickup: Coordinates
    destination: Coordinates

class H3Request(Coordinates):

    resolution: int = Field(
        default=9,
        ge=0,
        le=15
    )

from pydantic import BaseModel, Field


class Location(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


class RouteRequest(BaseModel):
    pickup: Location
    destination: Location


class RouteResponse(BaseModel):
    provider: str
    distance_km: float
    eta_minutes: float
    geometry: dict
    traffic_aware: bool
    

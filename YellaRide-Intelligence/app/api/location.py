from fastapi import (
    APIRouter,
    HTTPException,
    Query
)

from app.schemas.location import (
    Coordinates,
    LocationRequest,
    GeocodingRequest,
    DistanceRequest,
    H3Request
)

from app.services.location_service import (
    location_service
)

from app.services.geocoding_service import (
    geocoding_service
)

from app.services.snapping_service import (
    snapping_service
)

from app.services.spatial_service import (
    spatial_service
)

from app.utils.geo_utils import (
    haversine_distance
)

from app.core.exceptions import (
    ProviderError,
    RouteNotFoundError
)

router = APIRouter(
    prefix="/api/v1/location",
    tags=["Location Intelligence"]
)

@router.post("/validate")
def validate_location(
    request: LocationRequest
):

    return location_service.validate_location(
        request
    )

@router.post("/distance")
def calculate_distance(
    request: DistanceRequest
):

    distance = haversine_distance(
        request.pickup.latitude,
        request.pickup.longitude,
        request.destination.latitude,
        request.destination.longitude
    )

    return {
        "distance_km": distance,
        "method": "haversine",
        "road_distance": False
    }

@router.post("/geocode")
async def geocode(
    request: GeocodingRequest
):

    try:

        results = await geocoding_service.geocode(
            request.address
        )

        if not results:

            raise HTTPException(
                status_code=404,
                detail="Address not found"
            )

        return {
            "results": results,
            "attribution": "OpenStreetMap contributors"
        }

    except ProviderError:

        raise HTTPException(
            status_code=503,
            detail="Geocoding unavailable"
        )

@router.post("/reverse-geocode")
async def reverse_geocode(
    request: Coordinates
):

    try:

        result = await (
            geocoding_service.reverse_geocode(
                request.latitude,
                request.longitude
            )
        )

        if not result:

            raise HTTPException(
                status_code=404,
                detail="Address not found"
            )

        result["attribution"] = (
            "OpenStreetMap contributors"
        )

        return result

    except ProviderError:

        raise HTTPException(
            status_code=503,
            detail="Reverse geocoding unavailable"
        )

@router.post("/snap-to-road")
async def snap_to_road(
    request: Coordinates
):

    try:

        return await snapping_service.snap_to_road(
            request.latitude,
            request.longitude
        )

    except RouteNotFoundError:

        raise HTTPException(
            status_code=404,
            detail="No nearby road found"
        )

    except ProviderError:

        raise HTTPException(
            status_code=503,
            detail="Road snapping unavailable"
        )

@router.post("/h3-index")
def get_h3_index(
    request: H3Request
):

    return spatial_service.get_cell(
        request.latitude,
        request.longitude,
        request.resolution
    )

@router.post("/nearby-cells")
def get_nearby_cells(
    request: H3Request,
    radius: int = Query(
        default=1,
        ge=0,
        le=5
    )
):

    return spatial_service.get_nearby_cells(
        request.latitude,
        request.longitude,
        request.resolution,
        radius
    )

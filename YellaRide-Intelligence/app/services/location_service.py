from app.schemas.location import (
    LocationRequest,
    LocationValidationResponse
)

class LocationService:

    def validate_location(
        self,
        location: LocationRequest
    ) -> LocationValidationResponse:

        accuracy = location.accuracy

        if accuracy is None:
            status = "unknown"
            action = "Confirm pickup location"

        elif accuracy <= 10:
            status = "excellent"
            action = "Accept location"

        elif accuracy <= 25:
            status = "good"
            action = "Accept location"

        elif accuracy <= 50:
            status = "moderate"
            action = "Confirm pickup location"

        elif accuracy <= 100:
            status = "poor"
            action = "Refresh GPS location"

        else:
            status = "very_poor"
            action = "Select location manually"

        return LocationValidationResponse(
            valid=True,
            accuracy_status=status,
            recommended_action=action
        )

location_service = LocationService()

from app.schemas.route_response import RouteResponse


response = RouteResponse(
    route={
        "summary": {
            "distance_meters": 12500,
            "duration_seconds": 1080
        },
        "geometry": {
            "format": "geojson",
            "data": {
                "type": "LineString",
                "coordinates": [
                    [83.2185, 17.6868],
                    [83.2500, 17.7000],
                    [83.3123, 17.7215]
                ]
            }
        },
        "legs": [
            {
                "leg_index": 0,
                "origin": {
                    "latitude": 17.6868,
                    "longitude": 83.2185
                },
                "destination": {
                    "latitude": 17.7215,
                    "longitude": 83.3123
                },
                "distance_meters": 12500,
                "duration_seconds": 1080,
                "steps": [
                    {
                        "instruction": "Head straight",
                        "distance_meters": 12500,
                        "duration_seconds": 1080
                    }
                ]
            }
        ]
    },
    alternatives=[],
    metadata={
        "provider": "osrm",
        "profile": "driving",
        "processing_time_ms": 145.5,
        "cached": False
    }
)


print("=" * 55)
print("YellaRide Route Response Schema")
print("=" * 55)

print(response.model_dump_json(indent=4))

print("=" * 55)

print(
    "Distance:",
    response.route.summary.distance_km,
    "km"
)

print(
    "Duration:",
    response.route.summary.duration_minutes,
    "minutes"
)

print("Provider:", response.metadata.provider)
print("Validation successful")
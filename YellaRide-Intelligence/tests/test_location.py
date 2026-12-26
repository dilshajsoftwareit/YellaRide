
from fastapi.testclient import TestClient

from app.main import app

from unittest.mock import AsyncMock, patch

client = TestClient(app)

def test_valid_location():

    response = client.post(
        "/api/v1/location/validate",
        json={
            "latitude": 17.385,
            "longitude": 78.4867,
            "accuracy": 8
        }
    )

    assert response.status_code == 200

    assert response.json()[
        "accuracy_status"
    ] == "excellent"

def test_invalid_latitude():

    response = client.post(
        "/api/v1/location/validate",
        json={
            "latitude": 100,
            "longitude": 78.4867
        }
    )

    assert response.status_code == 422

def test_poor_gps_accuracy():

    response = client.post(
        "/api/v1/location/validate",
        json={
            "latitude": 17.385,
            "longitude": 78.4867,
            "accuracy": 80
        }
    )

    assert response.status_code == 200

    assert response.json()[
        "accuracy_status"
    ] == "poor"

def test_haversine_distance():

    response = client.post(
        "/api/v1/location/distance",
        json={
            "pickup": {
                "latitude": 0,
                "longitude": 0
            },
            "destination": {
                "latitude": 0,
                "longitude": 1
            }
        }
    )

    assert response.status_code == 200

    distance = response.json()["distance_km"]

    assert abs(distance - 111.195) < 0.1

def test_same_location_distance():

    response = client.post(
        "/api/v1/location/distance",
        json={
            "pickup": {
                "latitude": 17.385,
                "longitude": 78.4867
            },
            "destination": {
                "latitude": 17.385,
                "longitude": 78.4867
            }
        }
    )

    assert response.status_code == 200

    assert response.json()["distance_km"] == 0

def test_h3_index():

    response = client.post(
        "/api/v1/location/h3-index",
        json={
            "latitude": 17.385,
            "longitude": 78.4867,
            "resolution": 9
        }
    )

    assert response.status_code == 200

    assert "h3_index" in response.json()

    assert response.json()["resolution"] == 9

def test_nearby_cells():

    response = client.post(
        "/api/v1/location/nearby-cells?radius=1",
        json={
            "latitude": 17.385,
            "longitude": 78.4867,
            "resolution": 9
        }
    )

    assert response.status_code == 200

    assert response.json()["total_cells"] == 7

def test_geocoding():

    with patch(
        "app.api.location.geocoding_service.geocode",
        new_callable=AsyncMock
    ) as mock:

        mock.return_value = [
            {
                "latitude": 17.3616,
                "longitude": 78.4747,
                "address": "Charminar, Hyderabad",
                "provider": "nominatim"
            }
        ]

        response = client.post(
            "/api/v1/location/geocode",
            json={
                "address": "Charminar Hyderabad"
            }
        )

        assert response.status_code == 200

        assert len(response.json()["results"]) == 1

def test_reverse_geocoding():

    with patch(
        "app.api.location.geocoding_service.reverse_geocode",
        new_callable=AsyncMock
    ) as mock:

        mock.return_value = {
            "address": "Charminar, Hyderabad"
        }

        response = client.post(
            "/api/v1/location/reverse-geocode",
            json={
                "latitude": 17.3616,
                "longitude": 78.4747
            }
        )

        assert response.status_code == 200

        assert "address" in response.json()

def test_road_snapping():

    with patch(
        "app.api.location.snapping_service.snap_to_road",
        new_callable=AsyncMock
    ) as mock:

        mock.return_value = {
            "snap_distance_meters": 12,
            "requires_confirmation": False
        }

        response = client.post(
            "/api/v1/location/snap-to-road",
            json={
                "latitude": 17.385,
                "longitude": 78.4867
            }
        )

        assert response.status_code == 200

        assert (
            response.json()["snap_distance_meters"]
            == 12
        )
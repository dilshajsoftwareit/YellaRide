
from fastapi.testclient import TestClient
from app.main import app


client = TestClient(app)


def test_health():
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


def test_usage_summary():
    response = client.get("/api/v1/usage/summary")

    assert response.status_code == 200
    assert "providers" in response.json()
    assert response.json()["currency"] == "INR"


def test_invalid_coordinates():
    response = client.post(
        "/api/v1/routes/calculate",
        json={
            "pickup": {
                "latitude": 100,
                "longitude": 78.4867
            },
            "destination": {
                "latitude": 17.4435,
                "longitude": 78.3772
            }
        }
    )

    assert response.status_code == 422


import pytest

from fastapi.testclient import TestClient
from sqlalchemy import text

from app.main import app

from app.database.connection import engine


client = TestClient(app)


@pytest.mark.integration
def test_database_connection():

    with engine.connect() as connection:

        result = connection.execute(
            text("SELECT 1")
        ).scalar()

        assert result == 1


@pytest.mark.integration
def test_postgis_extension():

    with engine.connect() as connection:

        result = connection.execute(
            text("SELECT PostGIS_Version()")
        ).scalar()

        assert result is not None


@pytest.mark.integration
def test_database_tables():

    with engine.connect() as connection:

        result = connection.execute(
            text("""
                SELECT table_name
                FROM information_schema.tables
                WHERE table_schema = 'public'
            """)
        ).scalars().all()

        assert "driver_locations" in result
        assert "location_history" in result
        assert "service_areas" in result


def test_invalid_driver_location():

    response = client.post(
        "/api/v1/drivers/location",
        json={
            "driver_id": "TEST001",
            "latitude": 120,
            "longitude": 78.4867
        }
    )

    assert response.status_code == 422


def test_invalid_search_radius():

    response = client.post(
        "/api/v1/drivers/nearby",
        json={
            "latitude": 17.385,
            "longitude": 78.4867,
            "radius_km": -1
        }
    )

    assert response.status_code == 422


def test_invalid_service_area_location():

    response = client.post(
        "/api/v1/service-areas/validate",
        json={
            "latitude": 200,
            "longitude": 78.4867
        }
    )

    assert response.status_code == 422

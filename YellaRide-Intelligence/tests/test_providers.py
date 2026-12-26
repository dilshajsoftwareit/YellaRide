from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

from app.main import app

from app.providers.factory import ProviderFactory

from app.core.exceptions import ProviderError


client = TestClient(app)


PAYLOAD = {
    "pickup": {
        "latitude": 17.3850,
        "longitude": 78.4867
    },
    "destination": {
        "latitude": 17.4435,
        "longitude": 78.3772
    }
}


MOCK_ROUTE = {
    "provider": "ors",
    "distance_km": 15.2,
    "eta_minutes": 28.5,
    "geometry": {
        "type": "LineString",
        "coordinates": [
            [78.4867, 17.3850],
            [78.3772, 17.4435]
        ]
    },
    "traffic_aware": False
}


def test_osrm_factory():

    provider = ProviderFactory.get_provider(
        "osrm"
    )

    assert provider.name == "osrm"


def test_ors_factory():

    provider = ProviderFactory.get_provider(
        "ors"
    )

    assert provider.name == "ors"


def test_usage_endpoint():

    response = client.get(
        "/api/v1/usage/summary"
    )

    assert response.status_code == 200
    assert "providers" in response.json()


def test_provider_fallback():

    with patch(
        "app.services.routing_service.settings"
    ) as config:

        config.PRIMARY_PROVIDER = "osrm"
        config.FALLBACK_PROVIDER = "ors"
        config.ORS_API_KEY = "test-key"
        config.MAX_RETRIES = 0
        config.OSRM_COST_PER_REQUEST = 0
        config.ORS_COST_PER_REQUEST = 0

        with patch(
            "app.providers.osrm.OSRMProvider.calculate_route",
            new_callable=AsyncMock
        ) as osrm:

            osrm.side_effect = ProviderError(
                "Mock OSRM failure"
            )

            with patch(
                "app.providers.ors.ORSProvider.calculate_route",
                new_callable=AsyncMock
            ) as ors:

                ors.return_value = MOCK_ROUTE

                response = client.post(
                    "/api/v1/routes/calculate",
                    json=PAYLOAD
                )

                assert response.status_code == 200

                assert response.json()[
                    "provider"
                ] == "ors"

                osrm.assert_awaited_once()
                ors.assert_awaited_once()
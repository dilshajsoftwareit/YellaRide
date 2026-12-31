import pytest

from app.core.config import settings


@pytest.fixture(autouse=True)
def no_live_route_table(monkeypatch):
    """Tests mock the router, so a locally running OSRM must not answer instead.

    Tests of the table path turn it on again and point it at their own server.
    """
    monkeypatch.setattr(settings, "MATCHING_ROUTE_TABLE", False)

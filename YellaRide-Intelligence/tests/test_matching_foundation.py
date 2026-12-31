from datetime import timedelta

import pytest

from app.core.matching_config import MatchingSettings
from app.schemas.driver import Availability, Profile
from app.schemas.driver_matching import Booking, now


def booking():
    return dict(
        ride_id="r1",
        passenger_id="p1",
        requested_at=now().isoformat(),
        vehicle_type=" auto ",
        pickup=dict(latitude=17.68, longitude=83.22),
        destination=dict(latitude=17.71, longitude=83.31),
    )


def test_validation():
    assert Booking(**booking()).vehicle_type == "AUTO"
    for change in [
        dict(ride_id=" "),
        dict(vehicle_type="jet"),
        dict(ride_type="SCHEDULED"),
        dict(requested_at="2026-01-01T00:00:00"),
        dict(scheduled_at=now()),
        dict(requested_at=now() + timedelta(hours=2)),
    ]:
        with pytest.raises(ValueError):
            Booking(**(booking() | change))
    with pytest.raises(ValueError):
        Availability(state="AVAILABLE", active_ride_id="r", state_version=1)
    with pytest.raises(ValueError):
        MatchingSettings(ETA_WEIGHT=0.9)
    with pytest.raises(ValueError):
        Profile(
            profile_version=1,
            vehicle_type="CAR",
            vehicle_capacity=1,
            documents_verified=True,
            is_active=True,
            active_seconds=1,
        )


@pytest.mark.parametrize("url", ["https://user@spring.test", "https://spring.test/?x=y",
                                 "https://spring.test/#fragment", "http://spring.test"])
def test_invalid_authority_endpoint(url):
    with pytest.raises(ValueError):
        MatchingSettings(SPRING_URL=url, SPRING_TOKEN="s"*32)


def test_separate_service_tokens():
    with pytest.raises(ValueError):
        MatchingSettings(SPRING_URL="https://spring.test", SPRING_TOKEN="s"*32,
                         MATCHING_TOKEN="s"*32)


@pytest.mark.parametrize("provider", ["ors", "osrm"])
@pytest.mark.parametrize("bad", [True, -0.01, float("nan"), float("inf")])
async def test_invalid_road_measurements(monkeypatch, provider, bad):
    import httpx
    from unittest.mock import AsyncMock, Mock
    from app.core.config import settings
    from app.core.exceptions import ProviderError
    from app.providers.factory import ProviderFactory
    from app.schemas.route import RouteRequest

    monkeypatch.setattr(settings, "ORS_API_KEY", "fixture")
    summary = dict(distance=bad, duration=60)
    response = Mock()
    response.json.return_value = dict(
        code="Ok", routes=[dict(**summary, geometry={})],
        features=[dict(properties=dict(summary=summary), geometry={})],
    )
    method = "get" if provider == "osrm" else "post"
    monkeypatch.setattr(httpx.AsyncClient, method, AsyncMock(return_value=response))
    with pytest.raises(ProviderError):
        await ProviderFactory.get_provider(provider).calculate_route(
            RouteRequest(**booking())
        )

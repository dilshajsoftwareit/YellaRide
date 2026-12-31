from unittest.mock import AsyncMock

from app.core.exceptions import RouteNotFoundError
from app.matching import eta_adapter as adapter
from app.schemas.driver_matching import Booking
from app.schemas.route import RouteResponse
from app.services.cache_service import cache_service
from app.services.routing_service import routing_service


async def test_matrix(monkeypatch):
    from app.schemas.driver_matching import now

    req = Booking(
        ride_id="r",
        passenger_id="p",
        requested_at=now(),
        vehicle_type="AUTO",
        pickup=dict(latitude=17, longitude=83),
        destination=dict(latitude=18, longitude=84),
    )
    monkeypatch.setattr(cache_service, "get", AsyncMock(side_effect=TimeoutError()))
    monkeypatch.setattr(cache_service, "set", AsyncMock())
    route = AsyncMock(
        side_effect=[
            RouteResponse(
                provider="osrm",
                distance_km=2,
                eta_minutes=4,
                geometry={},
                traffic_aware=False,
            ),
            RouteNotFoundError("none"),
        ]
    )
    monkeypatch.setattr(routing_service, "calculate_route", route)
    rows = [
        dict(driver_id=i, vehicle_type="AUTO", latitude=16, longitude=83)
        for i in ("a", "b")
    ]
    result = await adapter.pickup_routes(rows, req, 2)
    assert list(result) == ["a"]
    assert result["a"].distance_km == 2
    call = route.call_args.args[0]
    assert call.pickup.latitude == 16 and call.destination.latitude == 17
    assert await adapter.pickup_routes([], req, 1) == {}

"""Shared builders for the matching test suite."""

from types import SimpleNamespace
from uuid import uuid4

from app.schemas.driver_matching import Booking, now
from app.schemas.route import RouteResponse

PICKUP = dict(latitude=17.68, longitude=83.22)
DROP = dict(latitude=17.72, longitude=83.31)


def booking(**changes):
    base = dict(
        ride_id=uuid4().hex,
        passenger_id="p",
        vehicle_type="AUTO",
        requested_at=now(),
        pickup=PICKUP,
        destination=DROP,
    )
    return Booking(**(base | changes))


def payload(**changes):
    return booking(**changes).model_dump(mode="json", exclude_unset=True)


def route(km=2.0, minutes=4.0, provider="osrm", traffic_aware=False):
    return RouteResponse(
        provider=provider,
        distance_km=km,
        eta_minutes=minutes,
        geometry={},
        traffic_aware=traffic_aware,
    )


def row(driver_id="d", latitude=17.69, **changes):
    base = dict(
        driver_id=driver_id,
        driver_name=None,
        vehicle_type="AUTO",
        latitude=latitude,
        longitude=83.22,
        distance_km=1.0,
        speed=10.0,
        accepted_rides=10,
        rejected_rides=2,
        completed_rides=8,
        cancelled_rides=1,
        idle_seconds=600,
        active_seconds=1200,
        online_seconds=3600,
        event_at=now(),
    )
    return base | changes


def eta(km=2.0, seconds=240.0, provider="osrm"):
    from app.schemas.eta import ETAProvider

    return SimpleNamespace(
        distance_km=km, duration_seconds=seconds, provider=ETAProvider(provider)
    )

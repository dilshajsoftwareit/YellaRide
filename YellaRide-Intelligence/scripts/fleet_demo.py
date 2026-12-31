"""Local mixed-fleet exercise. No live dispatch or regional ETA claims."""
import asyncio
import logging
import socket
import sys
import time
from contextlib import asynccontextmanager
from pathlib import Path
from types import SimpleNamespace
from uuid import uuid4

import uvicorn
from fastapi import Depends
from pydantic import SecretStr
from sqlalchemy.orm import Session

from app.api.drivers import put_profile, put_state
from app.core.config import settings
from app.core.matching_access import authorize
from app.database.connection import engine
from app.main import app
from app.matching.dispatch import authority
from app.models.driver import Driver
from app.repositories.driver_repository import driver_repository
from app.schemas.driver import Availability, DriverLocationRequest, Profile
from app.schemas.driver_matching import Vehicle, now
from app.services import driver_matching_service
from scripts.swagger_demo import DemoDispatch

CAPACITY = {"AUTO": 3, "CAR": 4, "BIKE": 1, "SUV": 6}
FLEET = {
    f"{vehicle}{i:03}": (vehicle, 43.741 + km / 111, 7.427 + offset * .0001)
    for offset, vehicle in enumerate(CAPACITY)
    for i, km in enumerate((.4, .8, 2.2, 2.7, 3.5, 4.5, 6, 9), 1)
}


def update_gps():
    with Session(engine) as db:
        for key, (_, lat, lon) in FLEET.items():
            driver_repository.update_location(db, DriverLocationRequest(
                driver_id=key, latitude=lat, longitude=lon, timestamp=now(), accuracy=5))


async def heartbeat():
    while True:
        await asyncio.sleep(15)
        try:
            await asyncio.to_thread(update_gps)
        except Exception:
            logging.exception("Fleet GPS update failed")


async def simulated_routes(rows, request, budget, failures=None):
    # Monaco roads do not cover the outer rings. Use a labelled 30 km/h fixture.
    return {row["driver_id"]: SimpleNamespace(
        distance_km=row["distance_km"] * 1.2, duration_seconds=row["distance_km"] * 144,
        provider=SimpleNamespace(value="SIMULATED")) for row in rows}


def booking(vehicle: Vehicle = "AUTO"):
    """Copy this response into matching/drivers. GPS updates automatically."""
    return dict(ride_id=uuid4().hex, passenger_id="demo", requested_at=now(),
                vehicle_type=vehicle, pickup=dict(latitude=43.741, longitude=7.427),
                destination=dict(latitude=43.738, longitude=7.424), radius_km=10, limit=5)


def run(data, extra=False):
    if extra:
        FLEET.clear()
        FLEET.update({
            f"{vehicle}{i:03}": (vehicle, 43.741 + (3.2 + (i - 9) * .35) / 111,
                                 7.427 + offset * .0001)
            for offset, vehicle in enumerate(CAPACITY) for i in range(9, 26)
        })
        with socket.create_connection(("127.0.0.1", 18002), timeout=3):
            pass
    with Session(engine) as db:
        conn = db.connection()
        if not (settings.DB_NAME == "yellaride_dev" and settings.DB_USER == "yr_dev"
                and settings.DB_HOST == "127.0.0.1" and
                Path(conn.exec_driver_sql("SHOW data_directory").scalar_one()).samefile(data)):
            raise RuntimeError("Expected isolated fleet database")
        if extra:
            lock = engine.connect()
            if not lock.exec_driver_sql("SELECT pg_try_advisory_lock(180020100)").scalar_one():
                lock.close()
                print("Extra drivers already running")
                return
            lock.commit()
        conn.exec_driver_sql("INSERT INTO service_areas(city_name,boundary,is_active) "
                             "SELECT 'Fleet fixture',ST_Multi(ST_MakeEnvelope(7.2,43.5,7.7,44,4326)),true "
                             "WHERE NOT EXISTS (SELECT 1 FROM service_areas WHERE city_name='Fleet fixture')")
        db.commit()
        for key, (vehicle, _, _) in FLEET.items():
            driver = db.get(Driver, key)
            if not driver:
                put_profile(key, Profile(profile_version=1, vehicle_type=vehicle,
                            vehicle_capacity=CAPACITY[vehicle], documents_verified=True, is_active=True), db)
            if not driver or not driver.state_version:
                put_state(key, Availability(state_version=1, state="AVAILABLE"), db)

    update_gps()
    if extra:
        print("68 extra demo drivers active. Ctrl+C to stop GPS updates.", flush=True)
        try:
            while True:
                time.sleep(15)
                with socket.create_connection(("127.0.0.1", 18002), timeout=3):
                    pass
                update_gps()
        except (KeyboardInterrupt, ConnectionRefusedError):
            return
        finally:
            lock.exec_driver_sql("SELECT pg_advisory_unlock(180020100)")
            lock.close()
    original = app.router.lifespan_context

    @asynccontextmanager
    async def lifespan(application):
        async with original(application):
            task = asyncio.create_task(heartbeat())
            try:
                yield
            finally:
                task.cancel()
                await asyncio.gather(task, return_exceptions=True)

    app.router.lifespan_context = lifespan
    settings.ORS_API_KEY = ""
    settings.MATCHING_TOKEN = SecretStr(uuid4().hex)
    driver_matching_service.pickup_routes = simulated_routes
    app.dependency_overrides[authority] = DemoDispatch
    app.post("/demo/booking", tags=["Fleet practice"], dependencies=[Depends(authorize)])(booking)
    schema = app.openapi()
    schema["info"]["title"] = "YellaRide fleet - simulated GPS, matching ETA and dispatch"
    schema["components"].setdefault("securitySchemes", {})["DemoBearer"] = {
        "type": "http", "scheme": "bearer"}
    for path, methods in schema["paths"].items():
        if path.startswith(("/api/v1/matching/", "/api/v1/drivers/", "/demo/")):
            for verb in methods.keys() & {"get", "put", "post", "delete", "patch"}:
                methods[verb]["security"] = [{"DemoBearer": []}]
    Path(".venv/fleet-token.txt").write_text(settings.MATCHING_TOKEN.get_secret_value())
    uvicorn.run(app, host="127.0.0.1", port=18002, access_log=False)


if __name__ == "__main__":
    run(sys.argv[1], "--extra" in sys.argv[2:])

"""Interactive Monaco fixture for verify_matching.ps1 -Swagger only."""
import sys
from datetime import timedelta
from pathlib import Path
from uuid import uuid4

import uvicorn
from fastapi import Depends
from pydantic import SecretStr
from sqlalchemy.orm import Session

from app.api.drivers import put_profile, put_state
from app.core.config import settings
from app.core.matching_access import authorize
from app.database.connection import engine, get_db
from app.main import app
from app.matching.dispatch import authority
from app.repositories.driver_repository import driver_repository
from app.schemas.driver import Availability, DriverLocationRequest, Profile
from app.schemas.driver_matching import now
from app.schemas.matching_event import Offer


class DemoDispatch:
    def send(self, operation, ride):
        if operation == "reserve":
            return Offer(offer_id=uuid4().hex, expires_at=now() + timedelta(minutes=10))


def refresh(db: Session = Depends(get_db)):
    """Refresh three simulated GPS readings. Copy the response into matching/drivers."""
    for key, lat, lon in (("monaco1", 43.7311, 7.4197), ("monaco2", 43.738, 7.424),
                          ("monaco3", 43.737, 7.424)):
        driver_repository.update_location(db, DriverLocationRequest(
            driver_id=key, latitude=lat, longitude=lon, timestamp=now(), accuracy=5))
    return dict(ride_id=uuid4().hex, passenger_id="demo", requested_at=now(),
                vehicle_type="AUTO", pickup=dict(latitude=43.741, longitude=7.427),
                destination=dict(latitude=43.738, longitude=7.424))


def run(data_dir):
    with Session(engine) as db:
        conn = db.connection()
        if not (settings.DB_NAME == "yellaride_test" and settings.DB_USER == "yr_test"
                and settings.DB_HOST == settings.REDIS_HOST == "127.0.0.1"
                and settings.REDIS_PORT == 16381
                and Path(conn.exec_driver_sql("SHOW data_directory").scalar_one()).samefile(data_dir)):
            raise RuntimeError("Use verify_matching.ps1 -Swagger with a disposable database")
        conn.exec_driver_sql("INSERT INTO service_areas(city_name,boundary,is_active) VALUES "
                             "('Monaco fixture',ST_Multi(ST_MakeEnvelope(7.4,43.7,7.5,43.8,4326)),true)")
        for key in ("monaco1", "monaco2", "monaco3"):
            put_profile(key, Profile(profile_version=1, vehicle_type="AUTO", vehicle_capacity=3,
                                     documents_verified=key != "monaco3", is_active=True), db)
            put_state(key, Availability(state_version=1, state="AVAILABLE"), db)

    settings.ORS_API_KEY = ""
    settings.MATCHING_ROUTE_TABLE = True
    settings.MATCHING_TOKEN = SecretStr(uuid4().hex)
    app.dependency_overrides[authority] = DemoDispatch
    app.post("/demo/refresh", tags=["Swagger practice"], dependencies=[Depends(authorize)])(refresh)
    schema = app.openapi()
    schema["info"]["title"] = "YellaRide — Monaco practice (simulated dispatch)"
    schema["components"].setdefault("securitySchemes", {})["DemoBearer"] = {
        "type": "http", "scheme": "bearer"}
    for path, methods in schema["paths"].items():
        if path.startswith(("/api/v1/matching/", "/api/v1/drivers/", "/demo/")):
            for verb in methods.keys() & {"get", "put", "post", "delete", "patch"}:
                methods[verb]["security"] = [{"DemoBearer": []}]
    token_file = Path(".venv/swagger-demo-token.txt")
    token_file.write_text(settings.MATCHING_TOKEN.get_secret_value(), encoding="ascii")
    try:
        uvicorn.run(app, host="127.0.0.1", port=18001, access_log=False)
    finally:
        token_file.unlink(missing_ok=True)


if __name__ == "__main__":
    run(sys.argv[1])

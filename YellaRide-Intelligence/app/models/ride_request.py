from sqlalchemy import Column, DateTime, BigInteger, String, func

from geoalchemy2 import Geography

from sqlalchemy import JSON, Integer
from app.database.connection import Base


class RideRequest(Base):
    __tablename__ = "ride_requests"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    pickup_location = Column(
        Geography(geometry_type="POINT", srid=4326),
        nullable=False,
    )
    destination_location = Column(
        Geography(geometry_type="POINT", srid=4326),
        nullable=False,
    )
    requested_at = Column(DateTime(timezone=True), server_default=func.now())
    status = Column(String(30), nullable=False, default="pending")
    ride_id = Column(String(100), unique=True)
    fingerprint = Column(String(64))
    payload = Column(JSON)
    attempt = Column(Integer, nullable=False, server_default="0")
    result = Column(JSON)
    driver_id = Column(String(100))
    offer_id = Column(String(100), unique=True)
    expires_at = Column(DateTime(timezone=True))
    changed_at = Column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

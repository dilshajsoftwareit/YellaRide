from sqlalchemy import Boolean, Column, DateTime, Float, Integer, String, func

from sqlalchemy import JSON, CheckConstraint
from app.database.connection import Base


class Driver(Base):
    __tablename__ = "drivers"

    driver_id = Column(String(100), primary_key=True)
    driver_name = Column(String(150), nullable=True)
    rating = Column(Float, nullable=False, default=5.0)
    completed_rides = Column(Integer, nullable=False, default=0)
    acceptance_rate = Column(Float, nullable=False, default=1.0)
    vehicle_type = Column(String(50), nullable=True)
    vehicle_capacity = Column(Integer, nullable=False, default=4)
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    documents_verified = Column(Boolean, nullable=False, server_default="false")
    state = Column(String(16), nullable=False, server_default="OFFLINE")
    active_ride_id = Column(String(100))
    reserved_until = Column(DateTime(timezone=True))
    state_version = Column(Integer, nullable=False, server_default="0")
    profile_version = Column(Integer, nullable=False, server_default="0")
    duty = Column(JSON, nullable=False, server_default="[]")
    accepted_rides = Column(Integer, nullable=False, server_default="0")
    rejected_rides = Column(Integer, nullable=False, server_default="0")
    cancelled_rides = Column(Integer, nullable=False, server_default="0")
    online_seconds = Column(Integer, nullable=False, server_default="0")
    idle_seconds = Column(Integer, nullable=False, server_default="0")
    active_seconds = Column(Integer, nullable=False, server_default="0")
    __table_args__ = (
        CheckConstraint(
            "vehicle_capacity > 0 AND rating BETWEEN 0 AND 5 AND acceptance_rate BETWEEN 0 AND 1",
            name="driver_bounds",
        ),
        CheckConstraint(
            "state IN ('OFFLINE','AVAILABLE','RESERVED','OFFERED','BUSY','PAUSED','SUSPENDED')",
            name="driver_state",
        ),
    )

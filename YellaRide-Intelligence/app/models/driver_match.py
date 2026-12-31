from sqlalchemy import (
    BigInteger,
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    func,
)

from sqlalchemy import JSON, CheckConstraint, UniqueConstraint
from app.database.connection import Base


class DriverMatchResult(Base):
    __tablename__ = "driver_match_results"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    ride_request_id = Column(
        BigInteger,
        ForeignKey("ride_requests.id"),
        nullable=False,
    )
    driver_id = Column(
        String(100),
        ForeignKey("drivers.driver_id"),
        nullable=False,
    )
    distance_km = Column(Float, nullable=True)
    eta_minutes = Column(Float, nullable=True)
    match_score = Column(Float, nullable=False)
    rank = Column(Integer, nullable=False)
    selected = Column(Boolean, nullable=False, default=False)
    rejection_reason = Column(String(100), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    attempt = Column(Integer, nullable=False, server_default="0")
    snapshot = Column(JSON)
    __table_args__ = (
        UniqueConstraint(
            "ride_request_id", "attempt", "driver_id", name="uq_attempt_driver"
        ),
        CheckConstraint(
            "match_score BETWEEN 0 AND 1 AND rank > 0", name="score_bounds"
        ),
    )

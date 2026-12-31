from sqlalchemy import BigInteger, Column, DateTime, ForeignKey, Integer, JSON, String, func
from app.database.connection import Base


class MatchingEvent(Base):
    __tablename__ = "matching_events"
    event_id = Column(String(100), primary_key=True)
    ride_request_id = Column(BigInteger, ForeignKey("ride_requests.id"), nullable=False, index=True)
    attempt = Column(Integer, nullable=False)
    driver_id = Column(String(100))
    offer_id = Column(String(100))
    kind = Column(String(40), nullable=False, index=True)
    data = Column(JSON, nullable=False)
    recorded_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)

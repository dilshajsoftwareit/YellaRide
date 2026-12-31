from sqlalchemy import (
    Column,
    String,
    Float,
    Boolean,
    DateTime,
    BigInteger,
    func
)

from geoalchemy2 import Geography

from app.database.connection import Base


class DriverLocation(Base):

    __tablename__ = "driver_locations"

    driver_id = Column(
        String(100),
        primary_key=True
    )

    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)

    location = Column(
        Geography(
            geometry_type="POINT",
            srid=4326,
            spatial_index=True
        ),
        nullable=False
    )

    h3_index = Column(
        String(20),
        index=True,
        nullable=False
    )

    event_at = Column(DateTime(timezone=True))
    accuracy = Column(Float)
    speed = Column(Float)
    heading = Column(Float)
    is_available = Column(
        Boolean,
        default=False,
        nullable=False
    )

    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now()
    )


class LocationHistory(Base):

    __tablename__ = "location_history"

    id = Column(
        BigInteger,
        primary_key=True,
        autoincrement=True
    )

    driver_id = Column(
        String(100),
        index=True,
        nullable=False
    )

    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)

    location = Column(
        Geography(
            geometry_type="POINT",
            srid=4326,
            spatial_index=True
        ),
        nullable=False
    )

    accuracy = Column(Float, nullable=True)

    recorded_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )

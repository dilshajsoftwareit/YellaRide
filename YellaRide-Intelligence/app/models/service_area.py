from sqlalchemy import (
    Column,
    Integer,
    String,
    Boolean,
    DateTime,
    func
)

from geoalchemy2 import Geometry

from app.database.connection import Base


class ServiceArea(Base):

    __tablename__ = "service_areas"

    id = Column(
        Integer,
        primary_key=True,
        autoincrement=True
    )

    city_name = Column(
        String(100),
        nullable=False,
        index=True
    )

    boundary = Column(
        Geometry(
            geometry_type="MULTIPOLYGON",
            srid=4326,
            spatial_index=True
        ),
        nullable=False
    )

    is_active = Column(
        Boolean,
        default=True,
        nullable=False
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )

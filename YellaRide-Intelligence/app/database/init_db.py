from app.database.connection import Base, engine

from app.models.driver_location import (
    DriverLocation,
    LocationHistory
)

from app.models.service_area import ServiceArea


def initialize_database():

    Base.metadata.create_all(bind=engine)

    print("Database tables created successfully")


if __name__ == "__main__":

    initialize_database()
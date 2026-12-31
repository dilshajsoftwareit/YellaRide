from sqlalchemy import text

from sqlalchemy.orm import Session


class ServiceAreaRepository:

    def validate_location(
        self,
        db: Session,
        latitude: float,
        longitude: float
    ):

        query = text("""
            SELECT id, city_name

            FROM service_areas

            WHERE is_active = TRUE

            AND ST_Covers(
                boundary,
                ST_SetSRID(
                    ST_MakePoint(:lon, :lat),
                    4326
                )
            )

            ORDER BY id

            LIMIT 1
        """)

        result = db.execute(
            query,
            {
                "lat": latitude,
                "lon": longitude
            }
        ).mappings().first()

        if result:

            return {
                "service_available": True,
                "service_area_id": result["id"],
                "city": result["city_name"]
            }

        return {
            "service_available": False,
            "city": None,
            "message": "Location outside service area"
        }


service_area_repository = ServiceAreaRepository()

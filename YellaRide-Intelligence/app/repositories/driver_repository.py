import h3

from sqlalchemy import text, func

from sqlalchemy.orm import Session

from sqlalchemy.dialects.postgresql import insert

from geoalchemy2.elements import WKTElement

from app.models.driver_location import (
    DriverLocation,
    LocationHistory
)

from datetime import datetime, timezone

from app.core.config import settings
from app.models.driver_location import LocationHistory

class DriverRepository:

    def update_location(self, db: Session, request):

        cell = h3.latlng_to_cell(
            request.latitude,
            request.longitude,
            9
        )

        point = WKTElement(
            f"POINT({request.longitude} "
            f"{request.latitude})",
            srid=4326
        )

        values = {
            "driver_id": request.driver_id,
            "latitude": request.latitude,
            "longitude": request.longitude,
            "location": point,
            "h3_index": cell,
            "is_available": request.is_available
        }

        statement = insert(
            DriverLocation
        ).values(**values)

        statement = statement.on_conflict_do_update(
            index_elements=["driver_id"],
            set_={
                "latitude": statement.excluded.latitude,
                "longitude": statement.excluded.longitude,
                "location": statement.excluded.location,
                "h3_index": statement.excluded.h3_index,
                "is_available":
                    statement.excluded.is_available,
                "updated_at": func.now()
            }
        )

        db.execute(statement)

        history = LocationHistory(
            driver_id=request.driver_id,
            latitude=request.latitude,
            longitude=request.longitude,
            location=point,
            accuracy=request.accuracy
        )

        last_history = (
            db.query(LocationHistory)
            .filter(
                LocationHistory.driver_id == history.driver_id
            )
            .order_by(
                LocationHistory.recorded_at.desc()
            )
            .first()
        )

        if last_history is None:

            db.add(history)

        else:

            now = datetime.now(timezone.utc)

            elapsed = (
                now - last_history.recorded_at
            ).total_seconds()

            if elapsed >= settings.LOCATION_HISTORY_INTERVAL:

                db.add(history)

        db.commit()

        return {
            "driver_id": request.driver_id,
            "h3_index": cell,
            "status": "location_updated"
        }

    def find_nearby(self, db: Session, request):

        query = text("""
            SELECT
                driver_id,
                latitude,
                longitude,
                h3_index,
                ST_Distance(
                    location,
                    ST_SetSRID(
                        ST_MakePoint(:lon, :lat),
                        4326
                    )::geography
                ) AS distance_meters

            FROM driver_locations

            WHERE is_available = TRUE

            AND updated_at >=
                NOW() - INTERVAL '5 minutes'

            AND ST_DWithin(
                location,
                ST_SetSRID(
                    ST_MakePoint(:lon, :lat),
                    4326
                )::geography,
                :radius
            )

            ORDER BY distance_meters

            LIMIT :limit
        """)

        results = db.execute(
            query,
            {
                "lat": request.latitude,
                "lon": request.longitude,
                "radius": request.radius_km * 1000,
                "limit": request.limit
            }
        ).mappings().all()

        return [
            {
                "driver_id": row["driver_id"],
                "latitude": row["latitude"],
                "longitude": row["longitude"],
                "h3_index": row["h3_index"],
                "distance_km": round(
                    row["distance_meters"] / 1000,
                    3
                )
            }
            for row in results
        ]


driver_repository = DriverRepository()
from datetime import UTC, datetime

import h3
from fastapi import HTTPException
from geoalchemy2.elements import WKTElement
from sqlalchemy import func, text
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.driver_location import DriverLocation, LocationHistory
from app.schemas.gps import GPSFilterRequest, GPSPoint
from app.services.gps_filter_service import gps_filter_service


class DriverRepository:
    def update_location(self, db: Session, request):

        previous = db.get(DriverLocation, request.driver_id, with_for_update=True)
        point_before = None
        if previous and previous.event_at:
            point_before = GPSPoint(
                latitude=previous.latitude,
                longitude=previous.longitude,
                accuracy=previous.accuracy,
                timestamp=previous.event_at,
            )
        result = gps_filter_service.filter_location(
            GPSFilterRequest(
                current=GPSPoint(**request.model_dump()), previous=point_before
            )
        )
        if not result["accepted"]:
            raise HTTPException(409, result["reason"])
        if (
            datetime.now(UTC) - request.timestamp
        ).total_seconds() > settings.DRIVER_LOCATION_MAX_AGE_SECONDS:
            raise HTTPException(409, "stale_location")
        cell = h3.latlng_to_cell(request.latitude, request.longitude, 9)

        point = WKTElement(f"POINT({request.longitude} {request.latitude})", srid=4326)

        values = {
            "driver_id": request.driver_id,
            "latitude": request.latitude,
            "longitude": request.longitude,
            "location": point,
            "h3_index": cell,
            "event_at": request.timestamp,
            "accuracy": request.accuracy,
            "speed": request.speed,
            "heading": request.heading,
        }

        statement = insert(DriverLocation).values(**values)

        statement = statement.on_conflict_do_update(
            index_elements=["driver_id"],
            set_={
                "latitude": statement.excluded.latitude,
                "longitude": statement.excluded.longitude,
                "location": statement.excluded.location,
                "h3_index": statement.excluded.h3_index,
                "event_at": request.timestamp,
                "accuracy": request.accuracy,
                "speed": request.speed,
                "heading": request.heading,
                "updated_at": func.now(),
            },
        )

        db.execute(statement)

        history = LocationHistory(
            driver_id=request.driver_id,
            latitude=request.latitude,
            longitude=request.longitude,
            location=point,
            accuracy=request.accuracy,
        )

        last_history = (
            db.query(LocationHistory)
            .filter(LocationHistory.driver_id == history.driver_id)
            .order_by(LocationHistory.recorded_at.desc())
            .first()
        )

        if last_history is None:
            db.add(history)

        else:
            now = datetime.now(UTC)

            elapsed = (now - last_history.recorded_at).total_seconds()

            if elapsed >= settings.LOCATION_HISTORY_INTERVAL:
                db.add(history)

        db.commit()

        return {
            "driver_id": request.driver_id,
            "h3_index": cell,
            "status": "location_updated",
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

            WHERE EXISTS (SELECT 1 FROM drivers d WHERE d.driver_id=driver_locations.driver_id
                AND d.state='AVAILABLE' AND d.is_active AND d.documents_verified
                AND d.active_ride_id IS NULL AND d.reserved_until IS NULL)
            AND event_at >= NOW() - make_interval(secs => :age)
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

        results = (
            db.execute(
                query,
                {
                    "lat": request.latitude,
                    "age": settings.DRIVER_LOCATION_MAX_AGE_SECONDS,
                    "lon": request.longitude,
                    "radius": request.radius_km * 1000,
                    "limit": request.limit,
                },
            )
            .mappings()
            .all()
        )

        return [
            {
                "driver_id": row["driver_id"],
                "latitude": row["latitude"],
                "longitude": row["longitude"],
                "h3_index": row["h3_index"],
                "distance_km": round(row["distance_meters"] / 1000, 3),
            }
            for row in results
        ]


driver_repository = DriverRepository()

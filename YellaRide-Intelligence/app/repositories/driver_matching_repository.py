import json

from fastapi import HTTPException
from sqlalchemy import text

from app.core.config import settings
from app.repositories.service_area_repository import service_area_repository


def validate_area(db, request):
    area = service_area_repository.validate_location(db, **request.pickup.model_dump())
    if not area["service_available"]:
        raise HTTPException(422, "outside_service_area")
    return area["service_area_id"]


class DriverMatchingRepository:
    def find_candidates(
        self,
        db,
        request,
        radius=None,
        excluded=(),
        only=None,
        limit=None,
        ids=None,
        offset=0,
        after_distance=None,
        after_driver_id=None,
        reserved_ride_id=None,
    ):
        # Written so PostgreSQL starts from driver_locations and can walk the GiST
        # index nearest-first (<->). OFFSET 0 keeps the planner from flattening
        # the driver lookup and scanning every driver instead. Optional filters
        # use "IS NULL OR" so that they can use the primary key.
        query = text("""
            WITH pickup AS (SELECT ST_SetSRID(ST_MakePoint(:lon,:lat),4326)::geography p)
            , eligible AS (
                SELECT d.driver_id, d.driver_name, d.vehicle_type, d.accepted_rides, d.rejected_rides,
                       d.completed_rides, d.cancelled_rides, d.online_seconds, d.idle_seconds, d.active_seconds,
                       dl.latitude, dl.longitude, dl.speed, dl.event_at, dl.h3_index,
                       ST_Distance(dl.location,p)/1000.0 AS distance_km
                FROM driver_locations dl CROSS JOIN pickup
                CROSS JOIN LATERAL (
                    SELECT * FROM drivers d WHERE d.driver_id = dl.driver_id
                      AND d.is_active AND d.documents_verified
                      AND (
                          (d.state='AVAILABLE' AND d.active_ride_id IS NULL AND d.reserved_until IS NULL)
                          OR (
                              CAST(:reserved_ride_id AS varchar) IS NOT NULL
                              AND d.state='RESERVED'
                              AND d.active_ride_id = CAST(:reserved_ride_id AS varchar)
                          )
                      )
                      AND d.vehicle_type IN ('CAR','SUV','AUTO','BIKE')
                      AND (CAST(:vehicle AS varchar) IS NULL OR d.vehicle_type = CAST(:vehicle AS varchar))
                      AND d.vehicle_capacity >= :seats AND CAST(d.duty AS jsonb) @> CAST(:duty AS jsonb)
                    OFFSET 0
                ) d
                WHERE dl.event_at >= statement_timestamp() - make_interval(secs => :age)
                  AND dl.accuracy BETWEEN 0 AND 50 AND ST_DWithin(dl.location,p,:meters)
                  AND NOT (dl.driver_id = ANY(CAST(:excluded AS varchar[])))
                  AND (CAST(:ids AS varchar[]) IS NULL OR dl.driver_id = ANY(CAST(:ids AS varchar[])))
                  AND (CAST(:only AS varchar) IS NULL OR dl.driver_id = CAST(:only AS varchar))
            )
            SELECT * FROM eligible
            WHERE (
                CAST(:after_distance AS double precision) IS NULL
                OR distance_km > CAST(:after_distance AS double precision)
                OR (distance_km = CAST(:after_distance AS double precision)
                    AND driver_id > CAST(:after_driver_id AS varchar))
            )
            ORDER BY distance_km, driver_id
            OFFSET :skip LIMIT :cap
        """)
        rows = [
            dict(row)
            for row in db.execute(
                query,
                dict(
                    lon=request.pickup.longitude,
                    lat=request.pickup.latitude,
                    seats=request.passengers,
                    vehicle=request.vehicle_type,
                    duty=json.dumps([request.ride_type]),
                    age=settings.DRIVER_LOCATION_MAX_AGE_SECONDS,
                    meters=(radius or request.radius_km) * 1000,
                    excluded=list(excluded),
                    ids=ids,
                    only=only,
                    cap=limit or settings.MAX_DRIVER_CANDIDATES,
                    skip=offset,
                    after_distance=after_distance,
                    after_driver_id=after_driver_id,
                    reserved_ride_id=reserved_ride_id,
                ),
            ).mappings()
        ]
        # The index orders by spherical distance; present the exact one.
        return sorted(rows, key=lambda r: (r["distance_km"], r["driver_id"]))


driver_matching_repository = DriverMatchingRepository()

"""Dry run by default. Only remove terminal projections after the replay window."""

import argparse
from datetime import timedelta

from sqlalchemy import delete, select

from app.core.config import settings
from app.database.connection import SessionLocal
from app.models.driver_match import DriverMatchResult
from app.models.matching_event import MatchingEvent
from app.models.ride_request import RideRequest
from app.schemas.driver_matching import now

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    with SessionLocal.begin() as db:
        ids = list(
            db.scalars(
                select(RideRequest.id)
                .where(
                    RideRequest.changed_at
                    < now() - timedelta(days=settings.RETENTION_DAYS),
                    RideRequest.status.in_(
                        ["CANCELLED", "COMPLETED", "DRIVER_CANCELLED"]
                    ),
                )
                .limit(1000)
                .with_for_update(skip_locked=True)
            )
        )
        print("Terminal projections eligible", len(ids))
        if args.apply:
            for table in (MatchingEvent, DriverMatchResult):
                db.execute(delete(table).where(table.ride_request_id.in_(ids)))
            db.execute(delete(RideRequest).where(RideRequest.id.in_(ids)))

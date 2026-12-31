import argparse
from datetime import datetime, timezone, timedelta

from app.core.config import settings
from app.database.connection import SessionLocal
from app.models.driver_location import LocationHistory


def cleanup_location_history(execute=False):

    retention_days = settings.LOCATION_HISTORY_RETENTION_DAYS

    if retention_days <= 0:
        raise ValueError(
            "Retention days must be greater than zero"
        )

    cutoff = datetime.now(timezone.utc) - timedelta(
        days=retention_days
    )

    db = SessionLocal()

    try:

        query = db.query(LocationHistory).filter(
            LocationHistory.recorded_at < cutoff
        )

        eligible_records = query.count()

        print("-" * 50)
        print("YellaRide Location History Cleanup")
        print("-" * 50)

        print("Retention days:", retention_days)
        print("Cutoff timestamp:", cutoff.isoformat())
        print("Eligible records:", eligible_records)

        if not execute:

            print("Mode: DRY RUN")
            print("No records were deleted.")

            return eligible_records

        deleted_records = query.delete(
            synchronize_session=False
        )

        db.commit()

        print("Mode: EXECUTE")
        print("Deleted records:", deleted_records)
        print("Cleanup completed successfully.")

        return deleted_records

    except Exception:

        db.rollback()
        raise

    finally:

        db.close()


if __name__ == "__main__":

    parser = argparse.ArgumentParser(
        description="YellaRide location history cleanup"
    )

    parser.add_argument(
        "--execute",
        action="store_true",
        help="Permanently delete expired history records"
    )

    args = parser.parse_args()

    cleanup_location_history(execute=args.execute)

from sqlalchemy import text

from app.core.matching_monitoring import metrics


def outcomes(db):
    query = text("""
        SELECT m.snapshot,m.created_at,e.kind,e.data,e.recorded_at,m.id
        FROM driver_match_results m JOIN matching_events e
          ON (m.ride_request_id,m.attempt,m.driver_id)=(e.ride_request_id,e.attempt,e.driver_id)
        WHERE m.snapshot IS NOT NULL AND e.kind IN
          ('DRIVER_ACCEPTED','DRIVER_REJECTED','OFFER_EXPIRED','DRIVER_CANCELLED','PICKED_UP','COMPLETED')
          -- A hold that expired before delivery is not a driver refusal.
          AND (e.kind <> 'OFFER_EXPIRED' OR EXISTS (
            SELECT 1 FROM matching_events o WHERE o.kind='OFFERED'
              AND (o.ride_request_id,o.attempt,o.driver_id)=(e.ride_request_id,e.attempt,e.driver_id)))
        ORDER BY m.id,e.recorded_at
    """)
    from itertools import groupby

    for _, events in groupby(
        db.execute(query.execution_options(yield_per=500)).mappings(), lambda e: e.id
    ):
        group = list(events)
        last = group[-1]
        row = last.snapshot["features"].copy()
        row.update(
            source="historical",
            time=last.created_at.isoformat(),
            resolved=last.recorded_at.isoformat(),
            accepted=None,
            cancelled=None,
            residual=None,
        )
        for e in group:
            if e.kind == "DRIVER_ACCEPTED":
                row["accepted"] = 1
            elif e.kind in ("DRIVER_REJECTED", "OFFER_EXPIRED"):
                row["accepted"] = 0
            elif e.kind in ("DRIVER_CANCELLED", "COMPLETED"):
                row["cancelled"] = int(e.kind == "DRIVER_CANCELLED")
            elif e.kind == "PICKED_UP":
                row["residual"] = e.data["actual_pickup_minutes"] - row["baseline"]
        yield row


def summary(db):
    counts = dict(
        db.execute(
            text("SELECT kind,count(*) FROM matching_events GROUP BY kind")
        ).all()
    )

    def ratio(key, total):
        return counts.get(key, 0) / total if total else None

    samples = (
        db.execute(
            text("""
        SELECT avg(CAST(e.data->>'waiting_seconds' AS float)) AS wait_seconds,
               avg(abs(CAST(e.data->>'actual_pickup_minutes' AS float) - m.eta_minutes)) AS pickup_mae_minutes,
               avg(abs(CAST(e.data->>'actual_pickup_minutes' AS float)
                   - CAST(m.snapshot->'features'->>'baseline' AS float))) AS routing_mae_minutes,
               count(*) FILTER (WHERE m.snapshot->'prediction'->>'model_version' IS NOT NULL) AS ml_pickups,
               count(*) AS pickup_count,
               avg(CAST(m.snapshot->'features'->>'road' AS float)) AS distance_km,
               avg(CAST(m.snapshot->'features'->>'idle' AS float)) AS idle_minutes,
               avg(CAST(m.snapshot->'features'->>'utilization' AS float)) AS utilization
        FROM matching_events e JOIN driver_match_results m
        ON (m.ride_request_id,m.attempt,m.driver_id)=(e.ride_request_id,e.attempt,e.driver_id)
        WHERE e.kind='PICKED_UP'
    """)
        )
        .mappings()
        .one()
    )
    instant = db.scalar(
        text(
            "SELECT count(*) FROM ride_requests WHERE ride_id IS NOT NULL AND status <> 'SCHEDULED'"
        )
    )
    retried = db.scalar(text("SELECT count(*) FROM ride_requests WHERE attempt>0"))
    decisions = counts.get("DRIVER_RECOMMENDED", 0) + counts.get("NO_DRIVER", 0)
    return dict(
        matching_success_rate=ratio("DRIVER_RECOMMENDED", decisions),
        no_driver_rate=ratio("NO_DRIVER", decisions),
        worker=metrics.summary(),
        events=counts,
        pickup=dict(samples),
        confirmation_rate=ratio("RIDE_CONFIRMED", instant),
        acceptance_rate=ratio("DRIVER_ACCEPTED", counts.get("OFFERED", 0)),
        driver_cancel_rate=ratio("DRIVER_CANCELLED", counts.get("DRIVER_ACCEPTED", 0)),
        reassignment_rate=retried / instant if instant else None,
    )


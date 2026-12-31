import math

from app.core.config import settings
from app.schemas.driver_matching import DriverMatch
from app.schemas.eta import ETAProvider


def bound(x):
    if not math.isfinite(x):
        raise ValueError("Nonfinite component")
    return min(1.0, max(0.0, x))


def features(row, eta, timestamp, region):
    accepted, rejected = row["accepted_rides"], row["rejected_rides"]
    completed, cancelled = row["completed_rides"], row["cancelled_rides"]
    return dict(
        vehicle=row["vehicle_type"],
        region=str(region),
        hour=timestamp.hour,
        weekday=timestamp.weekday(),
        road=eta.distance_km,
        baseline=eta.duration_seconds / 60,
        speed=row.get("speed"),
        acceptance=(accepted + 3) / (accepted + rejected + 5),
        cancellation=(cancelled + 1) / (completed + cancelled + 10),
        idle=row["idle_seconds"] / 60,
        utilization=row["active_seconds"] / max(1, row["online_seconds"]),
        tenure="new" if completed < 50 else "established",
    )


def weighted(minutes, km, acceptance, reliability, idle):
    parts = dict(
        eta=bound(1 - minutes / 30),
        distance=bound(1 - km / settings.MAX_SEARCH_RADIUS_KM),
        acceptance=bound(acceptance),
        reliability=bound(reliability),
        idle=bound(idle),
    )
    return parts, round(sum(a * b for a, b in zip(parts.values(), settings.weights)), 8)


def score(row, eta, f, prediction=None):
    accept, cancel, residual, version = prediction or (
        f["acceptance"],
        f["cancellation"],
        0,
        None,
    )
    corrected = f["baseline"] + residual
    if not math.isfinite(corrected):
        raise ValueError("Nonfinite ETA")
    # A learned residual must not invent travel time at the pickup point.
    minutes = 0.0 if f["road"] == 0 and f["baseline"] == 0 else max(0.0, corrected)
    reliability = 1 - bound(cancel)
    idle = 0.75 * bound(f["idle"] / 60) + 0.25 * (1 - bound(f["utilization"]))
    parts, total = weighted(minutes, f["road"], accept, reliability, idle)
    return DriverMatch(
        driver_id=row["driver_id"],
        driver_name=row.get("driver_name"),
        vehicle_type=f["vehicle"],
        distance_km=row["distance_km"],
        road_distance_km=f["road"],
        routing_eta_minutes=f["baseline"],
        eta_minutes=minutes,
        pickup_eta_minutes=minutes,
        eta_source=(
            "AT_PICKUP"
            if eta.provider == ETAProvider.FALLBACK
            else eta.provider.value.upper()
        ),
        confidence="ROUTED",
        acceptance_probability=bound(accept),
        cancellation_probability=bound(cancel),
        reliability_score=reliability,
        idle_priority_score=idle,
        utilization=f["utilization"],
        components=parts,
        match_score=total,
        rank=0,
        model_version=version,
    )


def rank(matches):
    ordered = sorted(
        matches,
        key=lambda m: (-m.match_score, m.eta_minutes, m.road_distance_km, m.driver_id),
    )
    for i, m in enumerate(ordered, 1):
        m.rank = i
    return ordered

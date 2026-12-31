from time import monotonic

from anyio import from_thread
from fastapi import HTTPException
from sqlalchemy import select

from app.core.config import settings
from app.core.matching_monitoring import metrics
from app.matching.eta_adapter import pickup_routes
from app.matching.records import interrupted, lookup, persist, register
from app.matching.scoring import features, rank, score, weighted
from app.ml.registry import predict
from app.models.matching_event import MatchingEvent
from app.repositories.driver_matching_repository import (
    driver_matching_repository as repo,
)
from app.repositories.driver_matching_repository import validate_area
from app.schemas.driver_matching import DriverMatchingResponse, now
from app.schemas.eta import VehicleType
from app.services.vehicle_eta import VehicleETAService


def candidate_batches(rows, radius, size):
    """Consume the distance-sorted pool once; never route a driver twice."""
    start = 0
    for edge in [r for r in settings.radii if r < radius] + [radius]:
        end = start
        while end < len(rows) and rows[end]["distance_km"] <= edge:
            end += 1
        for offset in range(start, end, size):
            yield rows[offset:min(offset + size, end)]
        start = end


class DriverMatchingService:
    @staticmethod
    def _eligible_ids(db, request, ids):
        if not ids:
            return set()
        return {
            row["driver_id"]
            for row in repo.find_candidates(db, request, ids=list(ids), limit=len(ids))
        }

    def _score(self, candidate, request):
        """Legacy offline comparison only. Never eligible for dispatch."""
        km = candidate["distance_km"]
        minutes = 60 * km / VehicleETAService().get_average_speed(VehicleType.CAR)
        return weighted(minutes, km, candidate["acceptance_rate"], 0.9, 0)[1], minutes

    def recommend(
        self, db, request, region, excluded=(), predictor=predict, deadline=None
    ):
        deadline = deadline or monotonic() + settings.MATCH_TIMEOUT
        initial_depth = min(
            settings.MATCH_SEARCH_DEPTH, settings.MATCH_MAX_SEARCH_DEPTH
        )
        maximum_depth = settings.MATCH_MAX_SEARCH_DEPTH
        with metrics.time("retrieval"):
            # PostgreSQL applies eligibility predicates before LIMIT and returns
            # the nearest eligible rows first. The next page is fetched only if
            # the evaluated page does not produce enough suitable drivers.
            rows = repo.find_candidates(
                db,
                request,
                request.radius_km,
                set(excluded),
                limit=initial_depth,
            )
            db.commit()  # Return the connection before network I/O.
        seen, routes, failures = {}, {}, set()
        snapshots, ordered, predictions, fresh = {}, [], {}, 0
        page_offset = 0
        cursor = None
        while True:
            for batch in candidate_batches(
                rows[page_offset:], request.radius_km, settings.MAX_DRIVER_CANDIDATES
            ):
                remaining = deadline - monotonic()
                if remaining <= 0:
                    break
                seen.update({r["driver_id"]: r for r in batch})
                # Keep a little time back to score and store whatever was routed.
                budget = remaining - min(0.25, remaining * 0.1)
                routes.update(
                    from_thread.run(pickup_routes, batch, request, budget, failures)
                )
                snapshots, ordered, predictions, fresh = self._rank_routes(
                    seen, routes, region, predictor
                )
                # Stop only when enough drivers can actually be recommended.
                # Routed but stale, unavailable, unroutable, or low-scoring
                # drivers do not end the search.
                eligible = sum(
                    m.match_score >= settings.MIN_MATCH_SCORE for m in ordered
                )
                # A routed candidate can become unavailable while the routing
                # call is in flight. Recheck before stopping; otherwise a
                # stale top-ranked driver could cause a false NO_DRIVER instead
                # of allowing the next progressive page to be evaluated.
                if eligible >= request.limit:
                    current_ids = self._eligible_ids(
                        db, request, [m.driver_id for m in ordered]
                    )
                    db.commit()
                    eligible = sum(
                        m.match_score >= settings.MIN_MATCH_SCORE
                        and m.driver_id in current_ids
                        for m in ordered
                    )
                if eligible >= request.limit:
                    break

            if monotonic() >= deadline:
                break

            eligible = sum(m.match_score >= settings.MIN_MATCH_SCORE for m in ordered)
            if eligible >= request.limit or page_offset + len(rows[page_offset:]) >= maximum_depth:
                break

            # Expand in a controlled page. This avoids routing all drivers in a
            # large radius while still allowing a better distant candidate to be
            # considered when the nearest page is insufficient.
            page_offset += len(rows[page_offset:])
            next_limit = min(
                settings.MATCH_PROGRESSIVE_BATCH,
                maximum_depth - page_offset,
            )
            cursor = (rows[-1]["distance_km"], rows[-1]["driver_id"])
            metrics.count("candidate_page_expansion")
            with metrics.time("retrieval"):
                page = repo.find_candidates(
                    db,
                    request,
                    request.radius_km,
                    set(excluded),
                    limit=next_limit,
                    after_distance=cursor[0],
                    after_driver_id=cursor[1],
                )
                db.commit()
            if not page:
                break
            rows.extend(page)

        if ordered:
            ids = [m.driver_id for m in ordered]
            current = self._eligible_ids(db, request, ids)
            db.commit()
            ordered = rank([m for m in ordered if m.driver_id in current])
        if monotonic() >= deadline:
            raise HTTPException(504, "matching_timeout")
        if failures and not routes:
            # Drivers exist but routing is down or slow. This is not NO_DRIVER,
            # so nothing is stored and the caller can safely send it again.
            metrics.count("routing_unavailable")
            raise HTTPException(503, "routing_unavailable", {"Retry-After": "2"})
        metrics.observe("candidates_routed", len(seen))
        metrics.count("ml_decisions" if predictions else "fallback_decisions")
        matches = [m for m in ordered if m.match_score >= settings.MIN_MATCH_SCORE][
            : request.limit
        ]
        return DriverMatchingResponse(
            ride_id=request.ride_id,
            total_candidates=len(seen),
            eligible_candidates=len(ordered),
            matches=matches,
            rejections={
                "route_unavailable": len(seen) - len(routes),
                "stale": len(routes) - fresh,
                "eligibility_changed": fresh - len(ordered),
                "below_threshold": sum(
                    m.match_score < settings.MIN_MATCH_SCORE for m in ordered
                ),
            },
            recommended_driver=matches[0] if matches else None,
            prediction_mode="ML" if predictions else "STATISTICAL_FALLBACK",
            status="DRIVER_RECOMMENDED" if matches else "NO_DRIVER",
        ), snapshots

    def _rank_routes(self, seen, routes, region, predictor):
        stamp = now()
        valid = {
            k: v
            for k, v in routes.items()
            if (stamp - seen[k]["event_at"]).total_seconds()
            <= settings.DRIVER_LOCATION_MAX_AGE_SECONDS
        }
        snapshots = {
            k: features(seen[k], eta, stamp, region) for k, eta in valid.items()
        }
        with metrics.time("inference"):
            predictions = (
                predictor(list(snapshots.values())) if predictor and snapshots else {}
            )
            ordered = rank(
                [
                    score(seen[k], eta, snapshots[k], predictions.get(i))
                    for i, (k, eta) in enumerate(valid.items())
                ]
            )
        return snapshots, ordered, predictions, len(valid)

    def match(self, db, request, retry=False, predictor=predict, activate=False):
        with metrics.time("total"):
            region = validate_area(db, request)
            excluded, attempt = set(), 0
            if request.ride_id:
                ride = (
                    lookup(db, request.ride_id)
                    if retry or activate
                    else register(db, request)
                )
                if ride.status == "CANCELLED":
                    raise HTTPException(409, "cancelled")
                if activate:
                    if request.ride_type != "SCHEDULED" or now() < request.scheduled_at:
                        raise HTTPException(409, "not_due")
                    if ride.status == "SCHEDULED":
                        ride.status, ride.result = "PENDING", None
                if not retry and ride.result:
                    return DriverMatchingResponse(
                        **(ride.result | {"status": ride.status})
                    )
                if request.ride_type == "SCHEDULED" and not (activate or retry):
                    result = DriverMatchingResponse(
                        ride_id=request.ride_id, status="SCHEDULED"
                    )
                    persist(db, ride, result, {})
                    return result
                # A reassignment that failed after claiming its attempt (timeout,
                # outage, restart) is resumed rather than counted twice.
                if retry and not interrupted(ride):
                    if (
                        ride.status not in ("RETRY_REQUIRED", "NO_DRIVER")
                        or ride.attempt >= settings.MAX_MATCHING_RETRIES
                    ):
                        raise HTTPException(409, "retry_not_allowed")
                    ride.attempt += 1
                    ride.status = "PENDING"
                    ride.driver_id = ride.offer_id = ride.expires_at = ride.result = (
                        None
                    )
                attempt = ride.attempt
                if settings.EXCLUDE_FAILED_DRIVERS:
                    excluded = set(
                        db.scalars(
                            select(MatchingEvent.driver_id).where(
                                MatchingEvent.ride_request_id == ride.id,
                                MatchingEvent.driver_id.is_not(None),
                                MatchingEvent.kind.in_(
                                    [
                                        "DRIVER_REJECTED",
                                        "OFFER_EXPIRED",
                                        "DRIVER_UNAVAILABLE",
                                        "ASSIGNMENT_FAILED",
                                        "CONFLICT",
                                    ]
                                ),
                            )
                        )
                    )
                db.commit()
            result, snapshots = self.recommend(db, request, region, excluded, predictor)
            if request.ride_id:
                ride = lookup(db, request.ride_id)
                if ride.status == "CANCELLED":
                    raise HTTPException(409, "cancelled")
                if ride.status != "PENDING" or ride.attempt != attempt:
                    if ride.result and ride.attempt == attempt:
                        return DriverMatchingResponse(
                            **(ride.result | {"status": ride.status})
                        )
                    raise HTTPException(409, "ride_changed")
                persist(db, ride, result, snapshots)
            metrics.count(result.status)
            return result


driver_matching_service = DriverMatchingService()

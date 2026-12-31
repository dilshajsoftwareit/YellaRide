"""Request-scoped pickup pipeline using the shared monitored route service."""
import asyncio
from contextlib import contextmanager
from dataclasses import asdict
import json
import logging
from time import perf_counter
from uuid import uuid4

from .accessibility import PickupAccessibilityEvaluator
from .cache import trace
from .candidates import PickupCandidateGenerator
from .exceptions import PickupTimeoutError
from .models import AccessibilityStatus
from .recommendation import recommend
from .routing import PickupRoutingEngine
from .scoring import PickupScoringEngine
from .walking import PickupWalkingEngine

logger = logging.getLogger(__name__)


class PickupService:
    def __init__(self, config, providers, routes, metrics, mode="live"):
        self.config, self.providers, self.metrics, self.mode = config, providers, metrics, mode
        self.generator = PickupCandidateGenerator(config, providers)
        self.access = PickupAccessibilityEvaluator(providers)
        self.routing = PickupRoutingEngine(
            routes, config.request_timeout_seconds, config.concurrency, alternatives=1,
            endpoint_tolerance=config.endpoint_tolerance_meters,
        )
        self.walking = PickupWalkingEngine(providers, config)
        self.scoring = PickupScoringEngine(config)

    async def optimize(self, request, operation="optimize", correlation_id=None):
        if operation not in {"validate", "candidates", "compare", "geojson", "optimize"}:
            raise ValueError("Unknown pickup operation")
        start = perf_counter()
        timings, events = {}, {}
        token = trace.set(events)
        cid = correlation_id or uuid4().hex
        self.metrics.count("requests")
        self.metrics.count(operation + "_requests")
        is_comparison = operation in {"optimize", "compare", "geojson"}
        if is_comparison:
            self.metrics.count("optimization_requests")
        outcome = "failed"
        try:
            value = await asyncio.wait_for(
                self._execute(request, operation, timings), self.config.overall_timeout_seconds
            )
            elapsed = round((perf_counter() - start) * 1000, 3)
            metadata = dict(request_id=cid, operation_ms=timings, cache=events, mode=self.mode)
            if any("redis_failures" in items for items in events.values()):
                warnings = value["warnings"] if isinstance(value, dict) else value.warnings
                warnings.append("Shared pickup cache unavailable. Local fallback enabled.")
            if isinstance(value, dict):
                value.update(metadata=metadata, processing_time_ms=elapsed)
                outcome = operation
            else:
                value.processing_time_ms = elapsed
                value.metadata.update(metadata)
                outcome = value.status.value
                self.metrics.count(outcome)
                self.metrics.count("eligible", sum(c.eligible for c in [
                    value.original_candidate, *value.alternative_candidates
                ]))
                if value.requires_passenger_confirmation:
                    self.metrics.count("confirmation_required")
                    self.metrics.observe("driver_eta_saved_seconds", value.eta_savings_seconds)
                    self.metrics.observe("effective_saved_seconds", value.effective_savings_seconds)
                    self.metrics.observe("walking_meters", value.recommended_candidate.walking_distance_meters)
            if is_comparison:
                self.metrics.count("optimization_successful")
            self.metrics.count("successful")
            return value
        except asyncio.TimeoutError:
            self.metrics.count("deadline_exceeded")
            raise PickupTimeoutError("Pickup request deadline exceeded") from None
        except asyncio.CancelledError:
            outcome = "cancelled"
            self.metrics.count("cancelled")
            raise
        finally:
            trace.reset(token)
            if outcome == "failed":
                self.metrics.count("failed")
                if is_comparison:
                    self.metrics.count("optimization_failed")
            elapsed = round((perf_counter() - start) * 1000, 3)
            self.metrics.observe("processing_ms", elapsed)
            logger.info(json.dumps(dict(event="pickup", request_id=cid, operation=operation,
                                        mode=self.mode, outcome=outcome, elapsed_ms=elapsed)))

    @contextmanager
    def _stage(self, timings, name):
        start = perf_counter()
        try:
            yield
        finally:
            timings[name] = round((perf_counter() - start) * 1000, 3)
            self.metrics.observe(name + "_ms", timings[name])

    async def _execute(self, request, operation, timings):
        with self._stage(timings, "validation"):
            validation = self.generator.validator.validate(request)
        if operation == "validate":
            return asdict(validation)
        with self._stage(timings, "discovery"):
            generated = await self.generator.generate(request, validation)
        self.metrics.count("generated", generated.total_candidates)
        self.metrics.count("snapping_failures", int(generated.provider_failed))
        with self._stage(timings, "accessibility"):
            access = await self.access.evaluate_candidates(generated)
            # Require explicit pedestrian access for relocation, including designated stops.
            for c in list(access.eligible_candidates):
                if c is access.original_candidate:
                    continue
                if c.metadata.get("pedestrian_access") is not True:
                    access.eligible_candidates.remove(c)
                    c.accessibility = AccessibilityStatus.UNKNOWN
                    c.accessibility_score = None
                    c.metadata["accessibility_reasons"] = ["Pedestrian access unverified"]
                    access.unknown_candidates.append(c)
                    access.warnings.append("Pedestrian access unverified")
        all_points = access.eligible_candidates + access.restricted_candidates + access.unknown_candidates
        self.metrics.count("restricted", len(access.restricted_candidates))
        self.metrics.count("unknown", len(access.unknown_candidates))
        self.metrics.count("access_failures", sum(
            bool(c.metadata.get("accessibility_provider_failed")) for c in all_points
        ))
        by_id = {c.candidate_id: c for c in all_points}
        ids = [c.candidate_id for c in generated.alternative_candidates]
        if operation == "candidates":
            return dict(original_candidate=access.original_candidate,
                        alternative_candidates=[by_id[key] for key in ids],
                        warnings=access.warnings, validation=asdict(validation),
                        evaluation="access_only")
        with self._stage(timings, "driving"):
            driven = await self.routing.route_candidates(request, access)
        self.metrics.count("driver_failures", len(driven.failed_candidates))
        self.metrics.count("driver_calls", driven.total_failed + driven.total_routed)
        for c in driven.routed_candidates:
            state = c.metadata.get("driving_cache")
            if state in ("hit", "miss"):
                self.metrics.count("driving_cache_" + state)
        for c in driven.failed_candidates + driven.routed_candidates:
            by_id[c.candidate_id] = c
            if c.metadata.get("routing_error") in {"TimeoutError", "RouteTimeoutError"}:
                self.metrics.count("provider_timeouts")
            if "unavailable" in c.metadata.get("provider_status", {}).values():
                driven.warnings.append("A driving provider was unavailable")
        with self._stage(timings, "walking"):
            walked = await self.walking.evaluate_candidates(request, driven)
            for c in walked.eligible_candidates + walked.rejected_candidates + walked.failed_candidates:
                by_id[c.candidate_id] = c
            self.metrics.count("walking_failures", len(walked.failed_candidates))
            for c in walked.failed_candidates:
                if c.metadata.get("walking_error") == "TimeoutError":
                    self.metrics.count("provider_timeouts")
            # Evidence may expire during a slow provider call.
            registry = self.providers.access
            for c in list(walked.eligible_candidates):
                if c.is_accessible and hasattr(registry, "current") and registry.current(c.location) is None:
                    walked.eligible_candidates.remove(c)
                    c.accessibility = AccessibilityStatus.UNKNOWN
                    c.accessibility_score = None
                    c.metadata["accessibility_reasons"] = ["Road evidence expired"]
                    walked.warnings.append("Road evidence expired during comparison")
        with self._stage(timings, "scoring"):
            scored = self.scoring.score_candidates(request, walked)
            for c in scored.ranked_candidates + scored.excluded_candidates:
                by_id[c.candidate_id] = c
        with self._stage(timings, "recommendation"):
            result = recommend(scored, [by_id[key] for key in ids],
                               validation.optimization_allowed, self.config)
            result.metadata.update(validation=asdict(validation), duration_source=driven.duration_source)
            if driven.duration_source == "provider_duration" and self.mode == "live":
                result.warnings.append("Using provider durations for comparable driving times")
            if self.mode == "demo":
                result.warnings.append("Synthetic demonstration only. No real permissions or routes.")
            result.warnings = list(dict.fromkeys(result.warnings))
            return result

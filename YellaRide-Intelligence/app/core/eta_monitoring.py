import asyncio
import json
import logging
import math
import time

from collections import Counter, deque
from contextvars import ContextVar
from dataclasses import dataclass, field
from datetime import datetime, timezone
from threading import Lock
from uuid import uuid4


# ==========================================================
# Monitoring Configuration
# ==========================================================

ETA_PATHS = tuple(
    "/api/v1/eta/" + name
    for name in (
        "distance",
        "calculate",
        "pickup",
        "destination",
        "matrix",
        "multi-stop",
    )
)

SLOW_REQUEST_MS = 1500

RECENT_SAMPLE_LIMIT = 256

logger = logging.getLogger(
    "yellaride.eta.monitoring"
)


# ==========================================================
# Request Observation Context
# ==========================================================

@dataclass
class Observation:

    request_id: str

    endpoint: str

    result_providers: Counter = field(
        default_factory=Counter
    )

    estimated_results: int = 0

    matrix_failed_pairs: int = 0


current_observation = ContextVar(
    "eta_observation",
    default=None,
)


# ==========================================================
# Provider Normalization
# ==========================================================

def normalize_provider(provider):

    value = getattr(
        provider,
        "value",
        provider,
    )

    if value is None:
        return "none"

    if value in (
        "osrm",
        "ors",
        "fallback",
    ):
        return value

    return "other"


# ==========================================================
# Endpoint Metrics
# ==========================================================

def new_endpoint_record():

    return {
        "started": 0,

        "finished": 0,

        "in_flight": 0,

        "successful_http": 0,

        "http_errors": 0,

        "exceptions": 0,

        "cancelled": 0,

        "slow_requests": 0,

        "fallback_requests": 0,

        "estimated_results": 0,

        "matrix_requests_with_failures": 0,

        "matrix_failed_pairs": 0,

        "status_codes": Counter(),

        "result_providers": Counter(),

        "total_latency_ms": 0.0,

        "max_latency_ms": 0.0,

        "recent_ms": deque(
            maxlen=RECENT_SAMPLE_LIMIT
        ),
    }


# ==========================================================
# Thread-Safe Metrics Collector
# ==========================================================

class ETAMetrics:

    def __init__(self):

        self.lock = Lock()

        self.started_at = datetime.now(
            timezone.utc
        ).isoformat()

        self.endpoints = {

            path: new_endpoint_record()

            for path in ETA_PATHS

        }

        self.providers = {

            name: {
                "attempts": 0,
                "success": 0,
                "failed": 0,
                "total_latency_ms": 0.0,
            }

            for name in (
                "osrm",
                "ors",
                "other",
            )
        }

    # ------------------------------------------------------
    # Request Started
    # ------------------------------------------------------

    def start(self, endpoint):

        with self.lock:

            item = self.endpoints[endpoint]

            item["started"] += 1

            item["in_flight"] += 1

    # ------------------------------------------------------
    # Request Finished
    # ------------------------------------------------------

    def finish(
        self,
        observation,
        status,
        outcome,
        duration_ms,
    ):

        with self.lock:

            item = self.endpoints[
                observation.endpoint
            ]

            item["finished"] += 1

            item["in_flight"] -= 1

            item["total_latency_ms"] += duration_ms

            item["max_latency_ms"] = max(
                item["max_latency_ms"],
                duration_ms,
            )

            item["recent_ms"].append(
                duration_ms
            )

            if status is not None:

                label = (
                    str(status)
                    if 100 <= status <= 599
                    else "other"
                )

                item["status_codes"][label] += 1

                if status >= 400:

                    item["http_errors"] += 1

            if outcome == "exception":

                item["exceptions"] += 1

            elif outcome == "cancelled":

                item["cancelled"] += 1

            if duration_ms >= SLOW_REQUEST_MS:

                item["slow_requests"] += 1

            # Only count returned results for
            # successful HTTP responses.

            if (
                outcome == "completed"
                and status is not None
                and 200 <= status < 300
            ):

                item["successful_http"] += 1

                item["result_providers"].update(
                    observation.result_providers
                )

                item["estimated_results"] += (
                    observation.estimated_results
                )

                if observation.result_providers[
                    "fallback"
                ]:

                    item["fallback_requests"] += 1

                if observation.matrix_failed_pairs:

                    item[
                        "matrix_requests_with_failures"
                    ] += 1

                    item["matrix_failed_pairs"] += (
                        observation.matrix_failed_pairs
                    )

    # ------------------------------------------------------
    # Routing Provider Attempt
    # ------------------------------------------------------

    def provider_attempt(
        self,
        provider,
        success,
        latency_ms,
    ):

        name = normalize_provider(provider)

        if name not in self.providers:

            name = "other"

        with self.lock:

            item = self.providers[name]

            item["attempts"] += 1

            outcome = (
                "success"
                if success
                else "failed"
            )

            item[outcome] += 1

            item["total_latency_ms"] += latency_ms

    # ------------------------------------------------------
    # Metrics Snapshot
    # ------------------------------------------------------

    def snapshot(self):

        with self.lock:

            endpoints = {}

            for path, item in self.endpoints.items():

                values = sorted(
                    item["recent_ms"]
                )

                p95 = (

                    values[
                        math.ceil(
                            len(values) * 0.95
                        ) - 1
                    ]

                    if values
                    else None
                )

                result = {

                    key: value

                    for key, value in item.items()

                    if key not in (
                        "recent_ms",
                        "total_latency_ms",
                        "status_codes",
                        "result_providers",
                    )
                }

                result["status_codes"] = dict(
                    item["status_codes"]
                )

                result["result_providers"] = dict(
                    item["result_providers"]
                )

                result["average_latency_ms"] = round(
                    item["total_latency_ms"]
                    / max(item["finished"], 1),
                    2,
                )

                result["max_latency_ms"] = round(
                    item["max_latency_ms"],
                    2,
                )

                result["recent_p95_ms"] = (
                    round(p95, 2)
                    if p95 is not None
                    else None
                )

                result["recent_sample_count"] = len(
                    values
                )

                endpoints[path] = result

            providers = {

                name: {

                    "attempts": item["attempts"],

                    "success": item["success"],

                    "failed": item["failed"],

                    "average_latency_ms": round(
                        item["total_latency_ms"]
                        / max(item["attempts"], 1),
                        2,
                    ),
                }

                for name, item
                in self.providers.items()

            }

        return {

            "started_at": self.started_at,

            "scope": "current_process",

            "slow_request_threshold_ms": (
                SLOW_REQUEST_MS
            ),

            "recent_sample_limit": (
                RECENT_SAMPLE_LIMIT
            ),

            "endpoints": endpoints,

            "providers": providers,
        }


metrics = ETAMetrics()


# ==========================================================
# Provider Attempt Observation
# ==========================================================

def record_provider_attempt(
    provider,
    success,
    latency_ms,
):

    observation = current_observation.get()

    if observation is None:

        return

    metrics.provider_attempt(
        provider,
        success,
        latency_ms,
    )

    if not success:

        logger.warning(
            json.dumps({
                "event": "eta_provider_attempt_failed",

                "request_id": observation.request_id,

                "endpoint": observation.endpoint,

                "provider": normalize_provider(
                    provider
                ),

                "duration_ms": round(
                    latency_ms,
                    2,
                ),
            })
        )


# ==========================================================
# ETA Calculation Observation
# ==========================================================

def observe_calculation(result):

    observation = current_observation.get()

    if observation is None:

        return

    # Matrix response.

    if observation.endpoint.endswith("/matrix"):

        units = [

            cell.eta

            for row in result.matrix

            for cell in row

            if cell.eta is not None
        ]

        observation.matrix_failed_pairs += (
            result.failed_pairs
        )

    # Multi-stop response.

    elif observation.endpoint.endswith(
        "/multi-stop"
    ):

        units = result.legs

    # Individual ETA or distance response.

    else:

        units = [result]

    for unit in units:

        provider = normalize_provider(
            getattr(
                unit,
                "provider",
                None,
            )
        )

        observation.result_providers[
            provider
        ] += 1

        observation.estimated_results += int(
            bool(
                getattr(
                    unit,
                    "is_estimated",
                    False,
                )
            )
        )


# ==========================================================
# ETA API Monitoring Middleware
# ==========================================================

class ETAMonitoringMiddleware:

    def __init__(self, app):

        self.app = app

    async def __call__(
        self,
        scope,
        receive,
        send,
    ):

        # Monitor only the existing ETA endpoints.

        if (
            scope["type"] != "http"

            or scope["path"].rstrip("/")
            not in ETA_PATHS
        ):

            await self.app(
                scope,
                receive,
                send,
            )

            return

        endpoint = scope["path"].rstrip("/")

        observation = Observation(
            request_id=uuid4().hex,
            endpoint=endpoint,
        )

        scope.setdefault(
            "state",
            {},
        )["request_id"] = observation.request_id

        token = current_observation.set(
            observation
        )

        status = None

        outcome = "completed"

        started = time.perf_counter()

        store = metrics

        store.start(endpoint)

        # --------------------------------------------------
        # Add Response Headers
        # --------------------------------------------------

        async def monitored_send(message):

            nonlocal status

            if (
                message["type"]
                == "http.response.start"
            ):

                status = message["status"]

                headers = [

                    (name, value)

                    for name, value
                    in message.get("headers", [])

                    if name.lower() not in (

                        b"x-request-id",

                        b"x-response-time-ms",
                    )
                ]

                headers.append((
                    b"x-request-id",

                    observation.request_id.encode(
                        "ascii"
                    ),
                ))

                elapsed = (
                    time.perf_counter() - started
                ) * 1000

                headers.append((
                    b"x-response-time-ms",

                    f"{elapsed:.2f}".encode(
                        "ascii"
                    ),
                ))

                message = {
                    **message,
                    "headers": headers,
                }

            await send(message)

        # --------------------------------------------------
        # Execute Request
        # --------------------------------------------------

        try:

            await self.app(
                scope,
                receive,
                monitored_send,
            )

        except asyncio.CancelledError:

            outcome = "cancelled"

            raise

        except Exception:

            outcome = "exception"

            if status is None:

                status = 500

            raise

        finally:

            try:

                duration = (
                    time.perf_counter() - started
                ) * 1000

                store.finish(
                    observation,
                    status,
                    outcome,
                    duration,
                )

                slow = (
                    duration >= SLOW_REQUEST_MS
                )

                level = (

                    logging.WARNING

                    if (
                        slow

                        or outcome != "completed"

                        or (
                            status is not None
                            and status >= 500
                        )
                    )

                    else logging.INFO
                )

                logger.log(
                    level,

                    json.dumps({

                        "event": (
                            "eta_request_finished"
                        ),

                        "request_id": (
                            observation.request_id
                        ),

                        "endpoint": endpoint,

                        "status": status,

                        "outcome": outcome,

                        "duration_ms": round(
                            duration,
                            2,
                        ),

                        "slow_request": slow,

                        "fallback_results": (
                            observation
                            .result_providers[
                                "fallback"
                            ]
                        ),

                        "matrix_failed_pairs": (
                            observation
                            .matrix_failed_pairs
                        ),
                    })
                )

            finally:

                current_observation.reset(token)

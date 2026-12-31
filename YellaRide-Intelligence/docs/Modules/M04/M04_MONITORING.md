# M04 - ETA API Monitoring, Logging and Observability

## 1. Project Information

- Project: YellaRide Intelligence
- Component: ETA and Route Optimization
- Module: M04
- Milestone: Step 109
- Python: 3.10
- Framework: FastAPI
- Routing Providers: OSRM and OpenRouteService
- Testing Framework: pytest

## 2. Objective

Implement operational monitoring for the existing
YellaRide ETA REST API to improve reliability,
troubleshooting, performance visibility and
routing-provider observability.

The monitoring implementation preserves the
existing ETA calculation logic and API contracts.

## 3. Monitored API Endpoints

| Method | Endpoint | Functionality |
|---|---|---|
| POST | /api/v1/eta/distance | Distance calculation |
| POST | /api/v1/eta/calculate | Base ETA calculation |
| POST | /api/v1/eta/pickup | Pickup ETA |
| POST | /api/v1/eta/destination | Destination ETA |
| POST | /api/v1/eta/matrix | Distance and ETA matrix |
| POST | /api/v1/eta/multi-stop | Multi-stop ETA |

## 4. Monitoring Architecture

```mermaid
flowchart TD

    A[API Client] --> B[ETA Monitoring Middleware]

    B --> C[ETA REST API]

    C --> D[ETA Services]

    D --> E[Production Routing Adapter]

    E --> F[Shared Routing Concurrency Limiter]

    F --> G[Routing Service]

    G --> H[OSRM Provider]

    G --> I[ORS Provider]

    G --> J[Existing Usage Tracker]

    J --> K[ETA Metrics Collector]

    C --> K

    B --> K

    B --> L[Structured Request Logs]

    K --> M[Protected Internal Metrics API]
```

## 5. Implemented Components

### 5.1 ETA Metrics Collector

File:

app/core/eta_monitoring.py

Responsibilities:

- Maintain thread-safe monitoring counters.
- Track requests started and finished.
- Track active in-flight requests.
- Record HTTP response statuses.
- Track successful HTTP responses.
- Record errors and cancellations.
- Measure response latency.
- Detect slow requests.
- Monitor returned routing providers.
- Record estimated fallback results.
- Monitor distance matrix failures.

### 5.2 Request Monitoring Middleware

The ETA monitoring middleware observes requests
sent to the six supported ETA API endpoints.

Each monitored request receives a unique
server-generated request identifier.

Response headers:

- X-Request-ID
- X-Response-Time-Ms

The response-time header measures elapsed time
before response headers are sent.

The metrics collector separately measures total
ASGI request processing time.

Unexpected application exceptions are counted
and logged. Framework-generated HTTP 500
responses may not contain the monitoring headers.

### 5.3 Provider Usage Monitoring

File:

app/services/usage_tracker.py

The existing routing usage tracker has been
integrated with the ETA monitoring collector.

Provider metrics include:

- Total attempts
- Successful attempts
- Failed attempts
- Average attempt latency

The original provider cost and usage tracking
functionality remains unchanged.

Provider monitoring observes attempts associated
with monitored ETA API requests.

### 5.4 Estimated Fallback Monitoring

File:

app/api/eta.py

The calculation helper records returned ETA
and distance calculation results.

Estimated routing fallback is identified
through provider = fallback.

The is_estimated field is tracked separately
because traffic adjustments and ETA corrections
may also mark results as estimated.

A successful ORS response after OSRM fails
is not treated as estimated routing fallback.

### 5.5 Matrix Failure Monitoring

Distance matrix responses may contain failed
route pairs even when the API returns HTTP 200.

The monitoring system separately records:

- Matrix requests containing failures
- Total failed matrix pairs
- Successful returned routing results
- Estimated matrix results

### 5.6 Multi-Stop Monitoring

Multi-stop ETA requests are monitored at both
the API request level and individual leg level.

One API request may contain multiple estimated
fallback leg results.

## 6. Monitoring Configuration

| Configuration | Default Value |
|---|---|
| Slow request threshold | 1500 milliseconds |
| Recent latency sample capacity | 256 per endpoint |
| Routing concurrency limit | 8 per event loop |
| Metrics storage | In-memory |
| Metrics scope | Current process |
| Request identifier | UUID4 hexadecimal |
| Minimum metrics token length | 32 characters |

The routing concurrency configuration is inherited
from Step 108.

## 7. Collected Metrics

### Request Metrics

- started
- finished
- in_flight
- successful_http
- http_errors
- exceptions
- cancelled
- status_codes

### Latency Metrics

- average_latency_ms
- max_latency_ms
- recent_p95_ms
- recent_sample_count
- slow_requests

### Routing Result Metrics

- result_providers
- estimated_results
- fallback_requests

### Matrix Metrics

- matrix_requests_with_failures
- matrix_failed_pairs

### Provider Attempt Metrics

- attempts
- success
- failed
- average_latency_ms

## 8. Structured Logging

The monitoring logger is identified as:

yellaride.eta.monitoring

Supported monitoring events:

- eta_request_finished
- eta_provider_attempt_failed

Example request log:

```json
{
    "event": "eta_request_finished",
    "request_id": "example-request-id",
    "endpoint": "/api/v1/eta/calculate",
    "status": 200,
    "outcome": "completed",
    "duration_ms": 425.50,
    "slow_request": false,
    "fallback_results": 0,
    "matrix_failed_pairs": 0
}
```

The example values are illustrative.

New monitoring logs do not contain request
bodies, routing coordinates, driver identifiers
or API credentials.

Routine HTTPX and HTTPCore informational
request logs are suppressed to reduce exposure
of routing URLs containing coordinates.

## 9. Protected Metrics API

File:

app/api/eta_metrics.py

Endpoint:

GET /internal/eta/metrics

Required authentication header:

X-Metrics-Token

The server token is configured through the
ETA_METRICS_TOKEN process environment variable.

The endpoint is excluded from public
Swagger documentation.

Successful metrics responses include:

- Cache-Control: no-store

### Authentication Responses

| Condition | HTTP Status |
|---|---|
| Valid token | 200 |
| Missing request token | 401 |
| Invalid request token | 401 |
| Missing server token | 503 |
| Server token shorter than 32 characters | 503 |

## 10. Automated Live Monitoring Verification

File:

scripts/verify_eta_monitoring.py

Execution:

```powershell
python -m scripts.verify_eta_monitoring
```

The verification script:

- Generates a temporary random monitoring token.
- Starts a dedicated local FastAPI server.
- Passes the token through a process environment.
- Authenticates with the metrics API.
- Retrieves operational metrics.
- Executes a live ETA calculation.
- Verifies request tracking.
- Verifies response-time tracking.
- Validates routing result counters.
- Stops the dedicated verification server.

The verification server uses port 8002.

No permanent monitoring token is required.

## 11. Monitoring Unit and Integration Testing

File:

tests/test_eta_monitoring.py

Execution:

```powershell
python -m pytest tests/test_eta_monitoring.py -v --tb=short
```

Expected monitoring tests: 16.

| Test | Functionality |
|---|---|
| 1 | Request ID generation |
| 2 | Response-time header |
| 3 | Successful request monitoring |
| 4 | Validation error monitoring |
| 5 | OSRM-to-ORS fallback monitoring |
| 6 | Estimated fallback monitoring |
| 7 | Strict routing failure monitoring |
| 8 | Slow-request detection |
| 9 | Concurrent request monitoring |
| 10 | Metrics endpoint authorization |
| 11 | Metrics disabled without valid token |
| 12 | Matrix failure monitoring |
| 13 | Bounded latency samples |
| 14 | Multi-stop estimated fallback monitoring |
| 15 | Request cancellation monitoring |
| 16 | Unexpected exception monitoring |

Unit and integration tests use simulated routing
providers instead of live external routing APIs.

## 12. Combined Regression Testing

```powershell
python -m pytest tests/test_eta_monitoring.py tests/test_eta_api.py tests/test_production_routing.py tests/test_eta_performance.py -v --tb=short
```

Expected targeted regression tests:

| Test Suite | Count |
|---|---:|
| Monitoring | 16 |
| ETA REST API | 31 |
| Production routing | 19 |
| Performance optimization | 10 |
| Total | 76 |

Actual counts depend on the current project version.

## 13. Complete Project Regression

```powershell
python -m pytest -v --tb=short --junitxml=reports/eta_monitoring_regression.xml
```

Acceptance criteria:

- Zero test failures.
- Zero unexpected errors.
- No unexpected skipped regression tests.
- Existing ETA calculations remain operational.

## 14. Coverage Testing

```powershell
python -m pytest tests/test_eta_monitoring.py -v --cov=app.core.eta_monitoring --cov=app.api.eta_metrics --cov=app.services.usage_tracker --cov-report=term-missing --cov-report=html:reports/eta_monitoring_coverage
```

Generated reports:

- reports/eta_monitoring_regression.xml
- reports/eta_monitoring_coverage/index.html

## 15. Security Considerations

- Never commit monitoring tokens.
- Never commit routing-provider API keys.
- Do not expose the internal monitoring endpoint
  publicly without appropriate access controls.
- Production deployments require secure token
  management and HTTPS.
- Avoid logging sensitive location information.
- The monitoring token is not a replacement for
  authentication on customer-facing API endpoints.

## 16. Limitations

- Monitoring metrics are stored in memory.
- Metrics reset when the application restarts.
- Metrics are not shared across server workers.
- Recent P95 uses the latest 256 samples.
- HTTP success does not guarantee successful
  distance matrix cells.
- Routing attempts are not necessarily equivalent
  to individual billable provider HTTP requests.
- Provider failures follow the existing usage
  tracker semantics.
- Slow-request warnings do not currently trigger
  external notifications.
- Structured request logs do not constitute
  distributed tracing or a complete log-redaction
  policy.

Historical metrics storage, distributed monitoring,
centralized log collection and external alerting
can be added during deployment.

## 17. Final Outcome

Step 109 introduces operational monitoring,
request correlation, response timing, structured
logging, routing-provider visibility, estimated
fallback monitoring, matrix failure tracking and
a protected internal metrics API.

Completion requires successful automated tests,
regression testing and live monitoring validation.

## 18. Final Local Validation Record

| Validation | Actual Result |
|---|---|
| Monitoring unit tests | Enter actual result |
| Combined regression tests | Enter actual result |
| Complete project test count | Enter actual result |
| Regression failures | Enter actual count |
| Regression errors | Enter actual count |
| Monitoring coverage | Enter measured percentage |
| Metrics authorization | Enter result |
| Live monitoring verification | Enter result |
| Final milestone status | Completed after successful validation |
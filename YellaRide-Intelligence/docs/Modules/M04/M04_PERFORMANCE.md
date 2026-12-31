# M04 - ETA API Performance Testing and Optimization

## 1. Project Information

- Project: YellaRide Intelligence
- Component: ETA and Route Optimization
- Module: M04
- Milestone: Step 108
- Python: 3.10
- API Framework: FastAPI
- Routing Providers: OSRM and OpenRouteService
- Testing Framework: pytest
- Benchmark Framework: HTTPX and asyncio

## 2. Objective

Evaluate and improve the performance, reliability,
and resource utilization of the ETA REST API
without changing existing public API contracts.

## 3. API Coverage

| Method | Endpoint | Functionality |
|---|---|---|
| POST | /api/v1/eta/distance | Distance calculation |
| POST | /api/v1/eta/calculate | Base ETA |
| POST | /api/v1/eta/pickup | Pickup ETA |
| POST | /api/v1/eta/destination | Destination ETA |
| POST | /api/v1/eta/matrix | Distance and ETA matrix |
| POST | /api/v1/eta/multi-stop | Multi-stop ETA |

An additional estimated fallback scenario is included
in performance testing.

## 4. Performance Metrics

The benchmark records:

- Average response latency
- P50 response latency
- P95 response latency
- P99 response latency
- Successful requests per second
- API request success rate
- Failed API requests
- Routing-service invocations per request
- Peak concurrent routing operations

## 5. Benchmark Configuration

Default benchmark configuration:

- Requests per scenario: 30
- Benchmark scenarios: 7
- Concurrency levels: 1, 5, 10
- Simulated routing delay: 40 milliseconds
- Measured API requests: 630 per benchmark run

Warm-up requests are excluded from measured results.

The baseline and optimized benchmarks must use
identical configurations.

## 6. Identified Performance Issues

### 6.1 Redundant Routing Invocations

The original ETA engine could repeat a routing-service
invocation through its internal DistanceEngine after
the production routing service had already failed.

This increased routing workload and estimated
fallback latency.

### 6.2 Unbounded Aggregate Provider Concurrency

The distance matrix engine limits concurrency within
a single matrix request.

However, multiple simultaneous API requests could
initiate additional routing operations.

A shared routing concurrency limiter was introduced
to control aggregate routing activity.

## 7. Implemented Optimizations

### 7.1 Production ETA Factory Optimization

File:

app/services/eta_factory.py

Changes:

- Removed redundant road resolver from the internal
  ETA fallback DistanceEngine.
- Preserved the standalone production distance engine.
- Preserved OSRM-to-ORS provider fallback.
- Preserved strict routing behavior.
- Preserved estimated fallback metadata.

Expected routing-service invocations during an
estimated fallback:

Before: 2
After: 1

### 7.2 Shared Asynchronous Routing Limiter

File:

app/services/routing_limiter.py

A shared asyncio semaphore limits simultaneous
routing-service operations.

Configuration:

MAX_PROVIDER_CONCURRENCY = 8

The semaphore is shared within each active event loop.

Semaphore permits are released after:

- Successful routing operations
- Routing failures
- Cancelled operations

### 7.3 Production Routing Adapter Integration

File:

app/services/production_routing.py

The production routing adapter acquires a semaphore
permit before invoking the routing service.

Existing response validation, provider fallback,
distance conversion and duration conversion remain
unchanged.

## 8. Optimized Architecture

```mermaid
flowchart TD
    A[ETA REST API] --> B[ETA Services]
    B --> C[Production Routing Adapter]
    C --> D[Shared Concurrency Limiter]
    D --> E[Routing Service]
    E --> F[OSRM Primary Provider]
    F -->|Failure| G[ORS Secondary Provider]
    F -->|Success| H[ETA Calculation]
    G -->|Success| H
    G -->|Failure| I{Estimated fallback enabled?}
    I -->|Yes| J[Estimated Distance and ETA]
    I -->|No| K[Routing Unavailable]
    J --> L[API Response]
    H --> L
    K --> L
```

## 9. Performance Benchmark Execution

Baseline, before optimization:

```powershell
python -m scripts.benchmark_eta_api --label baseline --requests 30 --concurrency 1 5 10 --delay-ms 40
```

Optimized benchmark:

```powershell
python -m scripts.benchmark_eta_api --label optimized --requests 30 --concurrency 1 5 10 --delay-ms 40
```

Comparison:

```powershell
python -m scripts.compare_eta_performance
```

Do not overwrite the original baseline using the
optimized implementation.

## 10. Performance Acceptance Criteria

| Metric | Acceptance Criteria |
|---|---|
| API success rate | 100% |
| Failed benchmark requests | 0 |
| Scenario coverage | All seven scenarios |
| Estimated fallback calls | 1 per request |
| Routing concurrency | Maximum 8 per event loop |
| Production provider behavior | Preserved |
| Existing API contracts | Preserved |

## 11. Performance Results

For the default benchmark workload, the expected
routing-service invocation counts are:

| Metric | Baseline | Optimized |
|---|---:|---:|
| Measured API requests | 630 | 630 |
| Total routing-service calls | 1080 | 990 |
| Estimated fallback calls per request | 2 | 1 |
| Potential peak matrix concurrency at API concurrency 10 | 40 | 8 |

Expected fallback invocation reduction: 50%.

Expected overall routing-service invocation
reduction for this workload: 8.33%.

Actual local latency, throughput, success rate and
provider concurrency measurements are recorded in:

reports/eta_api_performance_comparison.json

## 12. Regression Testing

### Performance Optimization Tests

```powershell
python -m pytest tests/test_eta_performance.py -v
```

Expected tests: 10.

### Production Routing Regression

```powershell
python -m pytest tests/test_production_routing.py -v
```

Expected tests: 19.

### ETA REST API Regression

```powershell
python -m pytest tests/test_eta_api.py -v
```

Expected tests based on Step 107: 31.

### Complete Project Regression

```powershell
python -m pytest -v --tb=short --junitxml=reports/m04_final_regression.xml
```

Acceptance criteria:

- No test failures.
- No unexpected errors.
- No unexpected skipped regression tests.

## 13. Live Routing Validation

```powershell
python -m scripts.verify_live_routing --provider all
```

Live validation covers:

- OSRM routing availability
- ORS routing availability
- Production ETA calculation
- Road distance and duration validation
- Routing-provider identification

The base ETA and multi-stop ETA REST APIs are
also validated against live routing separately.

## 14. Generated Reports

- reports/eta_api_baseline.json
- reports/eta_api_optimized.json
- reports/eta_api_performance_comparison.json
- reports/m04_final_regression.xml
- reports/live_routing_verification.json
- reports/live_eta_api_validation.json
- reports/live_multi_stop_api_validation.json
- reports/eta_coverage/index.html

## 15. Limitations

- Benchmark routing responses are simulated.
- Benchmark latency does not represent actual
  external provider network latency.
- Routing-service invocations are not equivalent
  to individual HTTP requests or billable requests.
- The concurrency limiter applies per event loop
  and is not a distributed provider-wide limit.
- Concurrency control is not rate limiting.
- Queueing latency may increase under heavy load.
- Estimated fallback is less accurate than
  real road-based routing.
- Simulated testing must not be interpreted as
  a production load capacity guarantee.

High-concurrency benchmarks must not be directed
at public OSRM or ORS services.

## 16. Outcome

Step 108 introduces repeatable performance benchmarking,
reduced redundant routing operations, controlled
concurrent routing activity, automated performance
tests, regression validation and performance reports.

Completion requires successful local regression,
comparison validation and live routing checks.

## 17. Final Local Validation Record

| Metric | Actual Result |
|---|---|
| Baseline average latency | Enter measured value |
| Optimized average latency | Enter measured value |
| Overall latency reduction | Enter measured value |
| Total baseline routing calls | Enter measured value |
| Total optimized routing calls | Enter measured value |
| Peak optimized routing concurrency | Enter measured value |
| Performance validation | Enter result |
| Total regression tests | Enter test count |
| Regression failures | Enter failure count |
| OSRM live validation | Enter result |
| ORS live validation | Enter result |
| Final status | Completed after successful validation |
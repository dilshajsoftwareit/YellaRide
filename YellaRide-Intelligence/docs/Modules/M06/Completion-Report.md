# Intelligent pickup optimization completion report

[Overview](README.md) · [API reference](API-Reference.md) · [Operations](Configuration.md)

## Decision

**Local functional scope complete. Hold production deployment.** All eleven local completion criteria in the request were exercised, including deterministic end-to-end comparisons, a real Redis round trip, browser checks and prior-module regression. The percentage is 100% of those local criteria only. There is no measured percentage for production readiness. No passenger consent was submitted and no bookings or dispatch records were changed.

The starting checkout contained eleven pickup package files, nine component test files and seven component demos. The recommendation engine, service, API, registry, caching, authenticated monitoring and map were absent. Existing validation, candidate generation, scoring and provider interfaces remain the foundation. No scoring weights or earlier module contracts were changed.

## Verification evidence

Python 3.10.0 in the existing Windows venv. Initial M06 baseline was 225 passed in 6.70 s. The first Redis-enabled full baseline was 1,244 passed and two failures in 22.37 s. The existing local Redis port refused connections. Starting Docker Desktop and its existing yellaride-redis container resolved both integration failures. The immediate recheck of the original pickup suite plus both Redis tests passed 227 cases. No database flush was performed.

| Final run | Passed | Failed | Skipped | Wall time |
|---|---:|---:|---:|---:|
| [M06](../../../reports/pickup_tests.xml) | 302 | 0 | 0 | 12.67 s |
| [M01–M05](../../../reports/pickup_prior_modules.xml) | 1,021 | 0 | 0 | 23.05 s |
| [All Python tests](../../../reports/pickup_regression.xml) | 1,323 | 0 | 0 | 15.94 s |

These runs overlap. The M06 set includes 225 existing cases and 77 new ones covering integration (28), API and monitoring (18), cache and registry (11), and reliability (20). Two dependency deprecations concern telemetry and FastAPI's TestClient. The earlier Node map interaction test also passed.

The local verifier checked application startup, eight OpenAPI paths, request and response contracts, health, HTML serving, all five POST routes, authorized and unauthorized metrics access and Redis. It explicitly skipped external calls in that command. The separate live verifier exercised them. Headless Chrome rendered 12 shapes for five fictional points, inspected a restricted point, recalculated with alternatives off and verified reset. Both Leaflet and the offline coordinate preview passed. The browser test exercises demo data. The live HTTP test exercises the main app without browser interaction.

## Measurements

[Benchmark data](../../../reports/pickup_performance.json) covers a fixed five-point scenario with one cold call, ten warm calls and six concurrent requests per mode. Local ASGI includes JSON processing and real Redis but uses synthetic road providers and the demo driving cache. It does not include external network latency.

| Mode | Cold ms | Warm mean ms | Warm P95 ms | Concurrent mean ms | Concurrent P95 ms |
|---|---:|---:|---:|---:|---:|
| Synthetic service | 3.511 | 3.865 | 6.157 | 11.760 | 16.086 |
| Local ASGI with Redis | 39.628 | 13.447 | 15.214 | 64.501 | 72.411 |

Each mode made one discovery call and two walking calls over 17 comparisons. The synthetic access fixture was consulted 85 times. The Redis run had 48 hits and three misses, or 94.12% across pickup cache lookups. The driving service ran 51 comparisons with 48 driving cache hits. Mean local ASGI stage times in milliseconds were validation 0.037, discovery 6.965, access 4.775, driving 5.423, walking 7.935, scoring 0.425 and recommendation 0.148. The simulated snapping timeout retained the verified original in 117.873 ms. A separate overall deadline cancelled work in 61.854 ms. These small samples do not establish production capacity.

[Live provider report](../../../reports/pickup_live.json) records OSRM nearest returning four road points in 1,548.494 ms and ORS driving returning 359 geometry points in 776.261 ms. ORS walking returned HTTP 200 on the initial diagnostic but moved endpoints by 55.43 m and 127.05 m. The service rejected this geometry under the 25 m tolerance. An independent network-vertex journey returned a valid five-point walk. The walking verification including both calls took 1,243.557 ms. The earlier HTTP 410 was not reproduced.

A live application request took 2,523.786 ms, evaluated four candidates and produced an OSRM driving baseline using M04 ETA. It returned no_valid_candidate because verified access was unavailable. It performed no alternative walking calls. The live test does not demonstrate a real-world authorized alternative or safe pedestrian journey.

## Reproduction

From the project directory in PowerShell, ensure local Redis is running on the existing port and the development database is available. Start the existing container if needed. Do not create a second Redis server.

```powershell
.\venv\Scripts\Activate.ps1
python --version
$env:RUN_REDIS_TESTS = '1'
python -m pytest tests -k m06 -q --tb=short --junitxml=reports/pickup_tests.xml
python -m pytest tests -k "not m06" -q --tb=short --junitxml=reports/pickup_prior_modules.xml
python -m pytest tests -q --tb=short --junitxml=reports/pickup_regression.xml
python -m scripts.demo_m06_pickup_optimization
python -m scripts.verify_m06_pickup_optimization --redis
python -m scripts.benchmark_m06_pickup_optimization
python -m scripts.verify_m06_pickup_map
$env:PICKUP_TEST_OFFLINE = '1'
python -m scripts.verify_m06_pickup_map
Remove-Item Env:PICKUP_TEST_OFFLINE
node --test tests/step121_map.test.cjs
```

The optional live command is `python -m scripts.verify_m06_providers`. It sends sample locations to the configured providers. Reports are rewritten by their respective commands. The benchmark uses expiring UUID-scoped keys. Browser verification launches local headless Chrome and a temporary loopback server. See [startup instructions](README.md#start-a-private-preview).

## File inventory

New files under app/pickup_optimization/

| File | Purpose |
|---|---|
| recommendation.py | Time comparison, savings, confirmation and decision reasons |
| service.py | Dependency-injected coordination, deadlines and partial failures |
| registry.py | Time-bounded exact-coordinate evidence |
| cache.py | M03 Redis reuse, typed snapshots, local fallback and provider limits |
| monitoring.py | Thread-safe counters and rolling measurements |
| dependencies.py | Live integration and shared HTTP client lifespan |
| demo.py | Isolated synthetic providers and scenario |
| api_schemas.py | Strict typed requests and response models |
| api_router.py | Eight operations and protected monitoring |
| geojson.py | Map features from candidate paths |
| visualization/index.html | Interactive map, details and coordinate preview |

Existing files edited locally

| File | Reason |
|---|---|
| app/main.py | Five integration lines for imports, lifespan, service installation and router registration |
| app/pickup_optimization/config.py | Validated runtime settings and configuration loading |
| app/pickup_optimization/models.py | Eligibility, decision, waiting and savings fields and numeric checks |
| app/pickup_optimization/candidates.py | Reuse validated request constraints |
| app/pickup_optimization/accessibility.py | Pedestrian restrictions, source and freshness fields |
| app/pickup_optimization/road_snapping.py | Reject malformed provider data |
| app/pickup_optimization/routing.py | Bound driving calls, validate paths, normalize duration sources and preserve cache metadata |
| app/pickup_optimization/walking.py | Validate pedestrian geometry and endpoints, evaluate concurrently |

Additional new artifacts

- scripts/demo_m06_pickup_optimization.py, scripts/verify_m06_pickup_optimization.py, scripts/verify_m06_providers.py, scripts/verify_m06_pickup_map.py and scripts/benchmark_m06_pickup_optimization.py cover the offline demo, local checks, providers, browser and measurements respectively.
- tests/test_m06_pickup_integration.py, tests/test_m06_pickup_api.py, tests/test_m06_pickup_cache.py and tests/test_m06_pickup_reliability.py cover the new regression cases.
- docs/Modules/M06/ contains README.md, API-Reference.md, Configuration.md, Synthetic-Examples.json and this Completion-Report.md.
- reports/ contains pickup_tests.xml, pickup_prior_modules.xml, pickup_regression.xml, pickup_performance.json and pickup_live.json.

## Production gates

1. Obtain authoritative access and stopping evidence with revocation procedures, temporal limits and pedestrian accessibility review. Exact matching may leave legitimate nearby stops unknown. Validate real route endpoints and crossings in the supported region.
2. Authorize user requests, isolate internal metrics, enforce rate and payload limits, protect location data and review third-party map, CDN and routing terms. M06 monitoring is protected. Earlier M05 monitoring access remains a separate risk.
3. Confirm provider quotas, availability and time budgets under deployment-level concurrency. Measure service and network tails under outages. The current M06 timeout may expire before M05 completes all fallback attempts.
4. Validate shared Redis topology, remove any deployment dependence on local loopback, and centralize metrics. Process-local counters reset on restart. Review deployment packaging because the pickup package is untracked.
5. Implement authorized passenger confirmation and dispatch integration separately. The current service only advises. No next module was started.

Git work remained local on feature/eta-route-optimization. The checkout began with untracked pickup work. No staging, commits, pushes, remote changes, releases, pull requests or public deployment were performed. A sibling .vscode/settings.json deletion was visible outside the project and was left untouched.

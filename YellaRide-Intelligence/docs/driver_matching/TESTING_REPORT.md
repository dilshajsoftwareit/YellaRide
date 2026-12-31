# Driver matching verification — 2026-12-29

**Locally integrated, not production approved.** Windows, Python 3.11.9, PostgreSQL 17/PostGIS 3.7, Redis 7 Alpine and OSRM 5.25.0 with Monaco roads. No real bookings or persistent database changes.

|Run|Passed|Skipped|Failed/errors|Seconds|
|---|---:|---:|---:|---:|
|Baseline matching|1,076|0|0|34.73|
|Baseline full without Redis|1,916|1|0|36.64|
|[Final matching JUnit](../../test-results/matching-results.xml)|1,245|0|0|31.63|
|[Final full JUnit](../../test-results/pytest-results.xml)|2,086|0|0|34.87|

Matching is included in full. Of 841 non-matching cases, 442 are from modules containing eta, m04, distance_matrix or production_routing. Two deprecations: OpenTelemetry logs and Starlette TestClient/httpx. Pip check clean. Database fixtures require disposable yellaride_test and explicit activation; Redis separately requires RUN_REDIS_TESTS. The verifier checked the physical cluster, address, port and empty tables before enabling fixtures. Previous coverage XML and archived M04 results are not current evidence.

## Verification matrix

AI numbers map to ADM identifiers. Flow means exercised through an integrated scenario rather than a standalone test.

|Module|Implemented|Unit tested|API tested|Integration tested|External dependency|Final status|
|---|---|---|---|---|---|---|
|AI01 request|Yes|Yes|Yes|Replay, schedule, area|Spring identity|Locally integrated|
|AI02 collection|Yes|Schema/GPS|Yes|Profile, GPS, H3|Upstream snapshots|Locally integrated|
|AI03 availability|Yes|Schema|Yes|Busy, held, expired, versioning|Spring release|Locally integrated|
|AI04 nearby|Yes|Via flow|Yes|GiST, radius, cap, order|Service polygons|Locally integrated|
|AI05 distance/ETA|Yes|Yes|Yes|OSRM route/table, Redis, simulated ORS|Regional graph, ORS key|Live local services tested; ORS blocked|
|AI06 eligibility|Yes|Via flow|Yes|Account, capacity, duty, GPS, state races|Authoritative state|Locally integrated|
|AI07 prediction|Yes|Yes|Fallback/health|Synthetic train, evaluation and registry refusal|Mature outcomes|Awaiting genuine training data|
|AI08 scoring|Yes|Yes|Via flow|Weights, ordering and snapshots|Field evaluation|Locally integrated|
|AI09 optimization|Yes|Yes|Batch preview|Greedy and Hungarian; coverage variant offline|Marketplace policy|Local batch integration|
|AI10 dispatch|Client|Yes|Yes|HTTP, conflicts, resume, concurrent dispatch|Java ledger and devices|Mock integration tested; live blocked|
|AI11 response|Yes|Yes|Yes|Duplicate/late events, retry, cancellation|Spring callbacks and timers|Mock integration tested|
|AI12 monitoring|Yes|Via flow|Yes|PostGIS metrics and label export|Telemetry and training data|Locally integrated|

## Performance

[Raw benchmark](../../test-results/benchmark.txt): 100 seeded pickups per supply size, 2 km, cap 20, real PostGIS with synthetic linear ETA. Four threads include connection costs. Assignment P95 uses 100 repetitions of a 20-request batch. Not endpoint capacity.

|Drivers|Serial retrieval + score P50/P95/P99 ms|4-thread P95 ms|Queries/s (4 threads)|Greedy / original / coverage P95 ms|Matched of 20|
|---:|---|---:|---:|---|---|
|100|1.532 / 2.401 / 2.927|4.457|789.59|0.022 / 0.056 / 0.039|14 / 15 / 15|
|1,000|2.318 / 3.470 / 3.885|6.559|775.52|0.055 / 0.114 / 0.109|20 / 20 / 20|
|10,000|7.265 / 8.459 / 9.291|10.312|439.71|0.085 / 0.110 / 0.109|20 / 20 / 20|
|25,000|12.217 / 13.832 / 16.385|15.865|279.02|0.123 / 0.131 / 0.117|20 / 20 / 20|

[CPU ranking](../../test-results/ranking.json): 500 synthetic feature/score/sort iterations at 5/20/50 candidates, P95 0.052/0.161/0.412 ms. [Provider probe](../../test-results/providers.json): 30 two-origin local OSRM table calls including M04 conversion, P50/P95/P99 6.947/8.535/9.722 ms. Roads 1.67 and 0.69 km, ETAs 2.98 and 1.53 min. Real Redis expiry, malformed JSON recovery, pool disconnect/reconnect and four concurrent reads passed; not a server failover test.

The FastAPI smoke used these local services with synthetic profiles, excluded an unverified driver, rejected the first offer, reassigned, accepted, confirmed, recorded pickup and completion, and checked stored offers and metrics. No real Spring or device delivery.

[ML diagnostic](ML_PIPELINE.md) · [development report](DEVELOPMENT_PROGRESS.md) · [reproduction](DEPLOYMENT_GUIDE.md)

## Historical evidence — inherited before 2026-12-29

<details><summary>Previous local report, original run date unrecorded</summary>

### Previous local verification

Windows, Python 3.11.9, PostgreSQL 17 with PostGIS. Temporary password-protected loopback clusters used disposable data and were stopped after each check. The application’s existing database was untouched.

|Check|Observed result|
|---|---|
|Baseline, parent venv|838 passed, 3 failures connecting to the unavailable test DB, 1 Redis skip. Database file rerun on an isolated cluster passed all 6.|
|Final `python -m pytest -v --tb=short`, project .venv, YR_ISOLATED_TEST=1|850 passed, 1 skipped, 2 deprecation warnings in 21.88 s. Includes 442 passing pre-existing cases from files with eta, m04, distance_matrix or production_routing in their names.|
|Explicit RUN_REDIS_TESTS=1|The one real-Redis test failed separately. Connection refused at 127.0.0.1 port 6379. Mocked cache hit, miss, write and matching timeout behavior exercised.|
|Alembic c07_adm|Fresh upgrade and a separate upgrade over recreated original driver, GPS, ride and match schemas passed. Preserved the sample driver, ride and score and initialized state OFFLINE.|
|FastAPI, PostGIS and M04|Lifecycle test passed with real spatial filtering and M04 matrix, mock route responses and Spring. Concurrent same-attempt dispatch, conflict fallback, delivery failure and DB pool disposal, resume, rejection, duplicate replay, retry, acceptance, confirmation, pickup, completion, cancellation, scheduled activation and export tested. Pool disposal simulates reconnection, not a process crash.|
|HTTP and simulation|Existing YellaRide Swagger returned 200 on port 8000. Separate reload process on 18001 returned 200 and final OpenAPI listed all ten matching routes. Temporary process stopped. Simulation returned ACCEPTED and two RETRY_REQUIRED states.|
|Offline learning|Seed 7, 4,000 synthetic rows, smoke01. Logistic models selected for both classification tasks and linear regression for residuals. Cancellation recall was zero at threshold 0.5. These are pipeline checks only. Synthetic registry refusal tested. No live model enabled.|
|Dependencies|Local pip check passed. Python 3.11 requires skipping the old asyncio backport. Warnings concern OpenTelemetry logging and Starlette TestClient/httpx.|

## Measured component latency

`python -m scripts.benchmark_matching` used 100 seeded pickup points per supply size, a 2 km search, cap 20, disposable indexed copies, PostgreSQL sessions, synthetic linear ETA inputs and weighted scoring. Four-thread measurements include connection startup. Each assignment measurement repeats the first 20 requests 100 times after warming SciPy. Each entry is P50 / P95 / P99 in milliseconds.

|Drivers|Serial retrieval + scoring|Four workers per request|Greedy batch|Hungarian batch|Greedy → Hungarian summed score|
|---:|---|---|---|---|---|
|100|4.614 / 5.373 / 5.878|7.473 / 13.142 / 194.520|0.049 / 0.052 / 0.065|0.124 / 0.149 / 0.272|11.180 → 12.093|
|1,000|15.916 / 20.458 / 23.152|17.038 / 21.196 / 22.769|0.143 / 0.157 / 0.172|0.264 / 0.344 / 0.515|17.026 → 17.042|
|10,000|124.078 / 134.534 / 140.774|122.096 / 133.022 / 144.100|0.175 / 0.212 / 0.346|0.320 / 0.493 / 0.728|17.143 → 17.146|

Mean candidate counts were 6.79, 20 and 20. An alternate nearest-neighbor ordering measured serial P95 of 7.010, 20.949 and 137.342 ms. Kept the original exact distance order. A tentative local regression budget for this fixture at 10,000 drivers is 160 ms retrieval P95 and 1 ms assignment P95. Repeat across larger samples with production-like cache, supply and database settings before setting an SLO. The test cluster used initdb’s small 400 kB shared buffer selection. These numbers exclude HTTP, external routing, Redis, production ML, dispatch and mobile delivery. No end-to-end production latency measured.

## Release gates

Verify real Redis, live OSRM/ORS availability, provider rates and traffic settings. Implement and exercise Spring ownership, locking, release, timeouts, retry delivery, authorization and reconciliation. Test cancellation races and full worker crash recovery under load. Review data retention, privacy and model outcomes with real labels. No production readiness claim.

</details>

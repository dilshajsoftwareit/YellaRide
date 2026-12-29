# Route optimization production readiness

**Decision — hold public release.** The audited checkout passed regression testing and live routing checks. Private staging is appropriate behind restricted ingress after packaging is verified. Public monitoring access, provider budgets and realistic load evidence remain unresolved.

[Architecture and monitoring](README.md) · [API examples](API.md)

## Scope and evidence

Reviewed the active YellaRide-ETA checkout on feature/eta-route-optimization with Python 3.10.0. The alternate directory named in the request was absent. The checkout has existing tracked changes to app/main.py and app/core/config.py. The optimization package, its tests, scripts, documentation and recent evidence are untracked. A deployment built from the current committed tree would omit these files. The audit added documentation, an opt-in benchmark and separate reports without changing application behavior.

### Historical regression records

Counts below come from JUnit suite attributes. The suites overlap and must not be added together. All listed suites have zero failures and zero errors.

| Existing report in reports/ | Passed | Skipped | Seconds |
|---|---:|---:|---:|
| m04_regression_tests.xml | 764 | 1 | 10.065 |
| m04_integration_tests.xml | 24 | 0 | 1.048 |
| m04_final_regression.xml | 824 | 1 | 13.880 |
| eta_monitoring_regression.xml | 840 | 1 | 14.747 |
| m04_acceptance_regression.xml | 841 | 0 | 15.033 |
| production_routing_tests.xml | 68 | 0 | 2.971 |
| full_regression_tests.xml | 783 | 1 | 18.377 |
| [m05_final_regression.xml](../../../reports/m05_final_regression.xml) | 1,021 | 0 | 16.758 |

The historical M05 report is a full-project run with 180 M05 cases. The older live_routing_verification.json records successful OSRM, ORS and ETA checks, with provider latencies of about 971 and 742 ms. That report exercises the earlier ETA pipeline. No separate saved M05 live journey report was found before this audit. Prior module notes describe browser checks and intermittent provider failures.

### Current verification

- [New JUnit report](../../../reports/route_optimization_audit.xml) — 1,021 passed, zero failures, errors or skips. The 180 M05 tests and 841 earlier tests ran with Redis integration enabled. Pytest reported 12.16 seconds and two deprecation warnings affecting telemetry and TestClient.
- The Node map interaction test passed. All ten M05 operations returned 200 in an isolated TestClient session with fixture provider and cache responses. It also confirmed access to operational data without credentials. The browser was not rerun in this audit.
- [New live benchmark](../../../reports/route_cache_latency.json) — all five ASGI requests returned HTTP 200 and used M04 ETA. Two repeats recorded Redis hits in fresh service instances. The three-route request reached both providers and returned two distinct candidates. The benchmark intentionally stopped that pair because short results bypass cache writes.

## Performance

Milliseconds, measured sequentially. The nearest-rank P95 equals the maximum in every group here. A single observation has no useful distribution.

| Evidence and request | Samples | Minimum | Average | Maximum | P95 |
|---|---:|---:|---:|---:|---:|
| Historical HTTP, one route, hit | 10 | 23.765 | 56.212 | 190.608 | 190.608 |
| Current ASGI, one route, hit | 2 | 18.624 | 20.682 | 22.740 | 22.740 |
| Current ASGI, one route, miss | 2 | 729.851 | 822.243 | 914.634 | 914.634 |
| Current ASGI, three requested, miss | 1 | 2179.761 | 2179.761 | 2179.761 | 2179.761 |

The [historical benchmark](../../../reports/m05_route_performance.json) contains ten cached single-route OSRM recommendations using M04 and no uncached samples. The new script uses the same example journey, isolated UUID namespaces and 90-second expiry. Its timer includes ASGI processing, serialization, Redis and real provider I/O on misses, excluding client-to-server network and service construction. Fresh application cache keys cannot guarantee cold upstream provider caches. Different transports and sample sizes preclude an improvement claim.

When OSRM falls short, ORS runs sequentially. That adds provider latency and geometry comparison cost. A target above the available road count can repeat this cost on every request. No multi-route hit was observed in this run. There is no concurrency, throughput, saturation, regional or sustained tail-latency evidence. Before agreeing to a latency objective, benchmark hits, misses, short results, provider outages and Redis loss separately with realistic concurrency, quotas and repeated runs. Use controlled transports for stress tests.

## Historical monitoring snapshot

The [saved process snapshot](../../../reports/m05_monitoring_summary.json) covers 360.33 seconds of uptime. Keep these figures internal. It is independent of both benchmark datasets.

- 13 successful optimizations from 13 calls, zero failures, 100% success and 0% failure. Service latency averaged 415.697 ms, ranged from 7.822 to 4487.807 ms and had P95 of 4487.807 ms. These timings cannot be partitioned by cache status from this snapshot.
- 14 distinct candidates scored, 1.08 per success. All 13 recommendations were OSRM and balanced. All 13 had M04 ETA, zero provider-duration fallbacks. There were no rerouting evaluations or triggers.
- OSRM had two successful attempts, two valid routes and mean latency 948.303 ms. ORS had one successful attempt, three valid routes and mean latency 3088.968 ms. Each reported zero no-route, unavailable and timeout events. The secondary count was one. An ORS contribution does not imply an ORS recommendation.
- Eleven Redis hits, zero local hits, two misses and 84.62% combined hit rate. One local entry, two local misses, no recorded evictions, expirations, invalid entries, read errors or write failures. A zero counter alone does not rule out errors swallowed by the shared cache layer.

## Release gates

| Priority | Finding | Required evidence for release |
|---|---|---|
| Blocker | Monitoring and cache statistics lack application authorization. Health also discloses provider configuration. Public ingress policy was not verified. | Restrict these paths to a private network immediately. Apply the access policy below and verify it through real ingress. |
| Blocker | The working package is untracked and absent from the committed deployment source. | Review the full file inventory and build a clean artifact containing Python modules and visualization HTML. Verify startup, tests and all paths from that artifact. Keep operational reports private. |
| High | Sequential providers, short-result retries, per-call HTTP clients and no visible M05 request coalescing or quota enforcement. | Confirm provider contracts, concurrency budgets and timeouts. Exercise simultaneous identical misses, 429s, Redis loss and slow providers. Verify bounded calls and recovery before rollout. |
| High | Geometry in cache values and requests, external provider calls, third-party tiles and CDN assets. Hashing the lookup key does not anonymize routes. | Restrict Redis and logs, review access and expiry, verify TLS and review location sharing, attribution and tile policies. Confirm route IDs and coordinate-bearing URLs are excluded from public logs. |
| High | M03 connects to loopback. Separate hosts may use separate Redis servers. Metrics reset per worker. | Verify cross-host cache visibility and expiry with the deployment topology. Centralize worker counters, HTTP failures, timing histograms and alerting. |
| Medium | HTTPX timeouts are wrapped as RouteProviderError. Only RouteTimeoutError increments the timeout counter. M03 can turn Redis read failures into misses. | Test timeout classification at both transport and engine layers. Confirm telemetry distinguishes unavailable, timeout, corrupt data and ordinary miss. |
| Medium | Rerouting accepts client geometry without an explicit point limit. The city projection can merge close parallel roads. | Bound body size and geometry complexity at ingress. Test very long routes, bridges, parallel streets and regional edge cases against reviewed paths. |
| Medium | Legacy and live routing code use different scoring and fallback conventions. | Retain separate contracts. Verify any shared refactor with both sets of tests. |

### Access policy recommendation

The new documentation records a recommendation only. No authorization guard was installed. Protect all three /api/v1/routes/monitoring endpoints and /api/v1/routes/cache/stats. Keep the detailed health response private or expose a separate minimal public probe. Follow [the existing ETA metrics endpoint](../../../app/api/eta_metrics.py) with a dedicated operator credential, X-Metrics-Token header, constant-time comparison and Cache-Control no-store. Fail closed if the credential is absent or shorter than 32 characters. Keep credentials out of query strings, browser code and documentation. Restrict transport to TLS and rotate credentials through the deployment secret store.

Test disabled configuration (503), missing and invalid credentials (401), authorized private access (200), no-store headers and public ingress denial. Check that ordinary route requests still work independently. Hiding OpenAPI entries alone does not authorize callers. See [OWASP guidance on function-level authorization](https://owasp.org/API-Security/editions/2023/en/0xa5-broken-function-level-authorization/).

### Maintenance findings

The earlier app/services/alternative_routes.py defaults to 60/40. It is outside the M05 live scoring path, which uses 70/30 and minimum-based normalization. The legacy provider, cache and geometry helpers also serve different schemas. Avoid replacing one implementation with another without parity tests. In M05 fallback.py the success branch assigns provider counts and status twice. This is redundant but does not double-count attempts. The demo verification app is separate from app.main. Keep it out of production launch commands.

## Reproduce privately

Use the existing development database and Redis. The live measurement sends the repository benchmark journey to configured providers, leaves only expiring test keys and replaces its own output file. The older benchmark script overwrites its historical JSON, so it was not rerun.

```powershell
Set-Location D:\YellaRide\YellaRide-ETA\YellaRide-Intelligence
.\venv\Scripts\Activate.ps1
python -V
$env:RUN_REDIS_TESTS = '1'
python -m pytest -q --tb=short --junitxml=reports/route_optimization_audit.xml
node --test tests/step121_map.test.cjs
python -m scripts.measure_route_cache_latency
python -m uvicorn app.main:app --host 127.0.0.1 --port 8121
```

Run the [API examples](API.md) in another terminal. If provider status reports unavailable, check outbound connectivity, credentials, quota and timeout logs without printing secrets. If rollout causes sustained provider errors or cache failures, withdraw public traffic, restore the last verified deployment and check the earlier route and ETA endpoints before resuming.

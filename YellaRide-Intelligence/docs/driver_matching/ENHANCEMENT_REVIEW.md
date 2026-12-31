# Matching enhancement review | 30 December 2026

**Decision: ready for staged integration testing, not production approval.** Review scope: inventory of 106 application Python files, targeted inspection of matching, persistence, scoring, routing, ML and monitoring, and the full local regression suite. This was not a line-by-line audit of every source file or a live deployment. No schema migration, new dependency, model promotion or production dispatch was performed.

## Changes and evidence by module

| Module | Finding and action | Evidence or limitation |
|---|---|---|
| AI01 Request processing | Added opt-in Redis rolling-minute quotas with server time and atomic updates. GPS retains an independent budget. Defaults to existing local quotas. | Two Redis clients shared a test budget. Real multi-worker failover remains to test. |
| AI02 Driver data | Preserved versioned profiles, freshness and accuracy checks. | GPS cutoff regression and existing profile tests. No live handset tested. |
| AI03 Availability | Recheck the actual routed IDs rather than an unrelated nearest-20 list. Continue searching if eligibility changes and more rows remain. | Mid-routing state-change tests. Spring still owns final reservation. |
| AI04 Nearby search | One bounded nearest-first pool, normally 100; advance through distance rings and 20-driver chunks only when needed. | Regression for qualifying driver 21. Diagnostic nearby limit unchanged. |
| AI05 ETA | Zero-road, zero-time pickups stay at zero even with positive ML residuals. Retained provider recovery rather than inventing routes on outage. | Zero-distance unit case and separate Monaco OSRM lifecycle. No claim of regional accuracy improvement. |
| AI06 Eligibility | Apply existing vehicle, capacity, duty, state, GPS and exclusion predicates during recheck, including batch previews. | Rejection, stale location and capacity tests; no relaxed eligibility. |
| AI07 Prediction | Count ML versus fallback evaluations and pickup model usage. | Synthetic inference exercises the scoring path, not production artifact approval. |
| AI08 Ranking | Documented exact weighted components, fairness inputs and tie breaks; retained weights to avoid unvalidated changes. | No evidence to justify reweighting; compare outcomes by vehicle and driver cohort before changes. |
| AI09 Optimization | Single pass through sorted radius groups. Snapshot monitoring data under lock and sort outside it. | Local timing differences below do not establish a general speedup. |
| AI10 Dispatch | Preserve idempotent reserve/dispatch and conflict handling. | Simulated authority only. Verify durable holds in Spring. |
| AI11 Reassignment | Automated reject, expire, accept, confirm, pickup and complete across three distinct offers. | Test explicitly drives retry calls. No second production scheduler. |
| AI12 Monitoring | Added baseline routing MAE, pickup counts, candidate and prediction telemetry, and a read-only terminal dashboard. | Local dashboard smoke-tested against running demo. Restart required for new fields. |

## Performance and tests

| Measure | Earlier | Enhanced |
|---|---:|---:|
| Full suite | 2,091 passed | 2,094 passed, 0 failures/errors/skips |
| Matching including optional soak (overlaps full suite) | 1,251 passed | 1,254 passed |
| 50-client p95, full run | 681 ms | 736 ms |
| 100-client p95, full run | 1,914 ms | 2,070 ms |
| 50 / 100 clients, second run | 884 / 2,060 ms | 827 / 1,862 ms |
| Ten minutes, 5 requests/s | 3,000 successes | 3,000 successes |
| Sustained p95 | 100.36 ms | 94.03 ms |
| Process CPU seconds / peak traced Python bytes | 187 / 18,869,344 | 197.91 / 19,161,312 |
| 25,000 rows, four-worker retrieval p95 | 16.35 ms | 19.26 ms |
| Retrieval throughput | 310.84/s | 290.97/s |

Sustained p95 was 6.3% lower, while retrieval throughput was 6.4% lower. Host load and run variance were not controlled. The retrieval benchmark averaged 20 candidates, not the full 100-depth service path. Bursts use five drivers, soak one, in-process clients, raised rate limits and simulated routing. No production SLO was provided. Do not use this as a capacity guarantee.

Monaco smoke passed with PostGIS, Redis, real local OSRM and simulated Spring. Two dependency deprecations remain (OpenTelemetry logs and Starlette TestClient). [Full XML](../../test-results/pytest-results.xml), [matching and soak XML](../../test-results/matching-results.xml), [retrieval benchmark](../../test-results/benchmark.txt), [provider results](../../test-results/providers.json).

## Modified files

- [Settings](../../app/core/matching_config.py), [authentication and quotas](../../app/core/matching_access.py), [metrics](../../app/core/matching_monitoring.py)
- [Search](../../app/services/driver_matching_service.py), [repository](../../app/repositories/driver_matching_repository.py), [batch API](../../app/api/driver_matching.py)
- [Scoring](../../app/matching/scoring.py), [feedback](../../app/matching/feedback.py), [dashboard](../../scripts/watch_matching.ps1)
- [Pre-integration tests](../../tests/matching/test_preintegration.py), [scoring tests](../../tests/matching/test_scoring_properties.py)
- [API notes](API_DOCUMENTATION.md), [deployment and rollback](DEPLOYMENT_GUIDE.md), this report. Test outputs above were regenerated.

## Release checks

1. Restart a staging instance. Compare MATCH_SEARCH_DEPTH=20 versus 100 on identical dense and sparse fleets with real routing. Check query plans, pool waits, timeouts and the frequency of successful later batches. Keep the old depth if the additional cost exceeds the agreed budget.
2. Test MATCH_SHARED_LIMITS=true on multiple workers with a dedicated Redis instance. Confirm GPS isolation, 429, outage 503 and recovery before rollout. Default false preserves single-worker behavior.
3. Exercise Spring reservation races, expiry timers, duplicate callbacks, notification delivery and restart recovery using the [handoff](SPRING_BOOT_INTEGRATION.md).
4. Evaluate approved historical data before any model promotion. Compare pickup errors on the same trips and monitor acceptance calibration and workload disparity. Do not treat synthetic accuracy as field accuracy.
5. Use [baseline reproduction steps](PREINTEGRATION_ACCEPTANCE.md) with -RedisPort 16381 also on the optional soak command to include the Redis-specific test. Enable -Benchmark on the full command for the retrieval report.

# Matching acceptance — 30 December 2026

Ready for integration testing, not production sign-off. No agreed latency budget was supplied.

| Check | Observed locally |
|---|---|
| Full suite | 2,091 passed; two dependency deprecation warnings |
| Matching including optional soak | 1,251 passed; overlaps the full suite |
| 50 / 100 synchronized clients | Full-suite p95 681 / 1,914 ms; second run 884 / 2,060 ms |
| Ten minutes at 5 requests/sec | 3,000 recommendations succeeded; p95 100.36 ms |
| Test process during soak | 187 CPU seconds; 18,869,344 peak traced Python bytes, not host or database memory |
| Separate Monaco lifecycle | Real OSRM and PostGIS, simulated Spring; rejection, explicit reassignment, acceptance, confirmation, pickup, completion and metrics passed |

AI01–04: validation, replay, profile and availability exclusions, stale GPS, 50/51 m accuracy boundary, expanding search and hard radius cap. AI05–09: routing outage and fallback, vehicle, capacity and duty filters, synthetic trained inference, scoring and assignment. AI10–12: duplicate callbacks, expired responses, retry limits, concurrent reservations against a simulated authority, pickup error and latency metrics.

Bursts use five eligible drivers and the sustained test uses one with refreshed GPS. These are in-process recommendation requests with mocked routing/cache and raised rate limits, not 100 dispatches. The separate 25,000-driver benchmark measures retrieval, not this API workload. Runs overlapped on the same machine. Do not extrapolate to production.

## Reproduce in PowerShell from the project root

With test Redis on 16381 and Monaco OSRM on 15001:

~~~powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\verify_matching.ps1 -RedisPort 16381 -Monaco
$env:YR_MATCHING_SOAK='1'
try {
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\verify_matching.ps1 -MatchingOnly
} finally { Remove-Item Env:YR_MATCHING_SOAK -ErrorAction SilentlyContinue }
~~~

Inspect the properties in the two JUnit XML reports under test-results. The matching report is overwritten on each run.

## Outstanding decisions

1. Agree peak demand, p95 and error limits; retest with representative live dependencies.
2. Agree [reservation, expiry, retry and callback ownership](SPRING_BOOT_INTEGRATION.md). Verify Spring triggers reassignment and allows only one live hold and notification for competing rides.
3. Use [historical model review](ML_PIPELINE.md) or explicitly accept statistical fallback for integration. Synthetic fixtures do not qualify for production promotion.

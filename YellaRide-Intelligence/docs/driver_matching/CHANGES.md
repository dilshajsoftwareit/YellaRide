# Driver matching: reliability and speed changes

## Bugs fixed

Each was reproduced against the previous code before it was fixed.

| # | What happened before | Now |
|---|---|---|
| 1 | Moderate, heavy or severe traffic rejected every driver (NO_DRIVER) | Traffic-adjusted routes are accepted |
| 2 | A driver standing exactly at the pickup was rejected | Eligible, `eta_source=AT_PICKUP` |
| 3 | If routing ran out of time, finished routes were thrown away too | Finished routes are kept |
| 4 | An unexpected error on one route failed the whole match | Only that driver is skipped |
| 5 | Search stopped after enough drivers were routed, even if all scored too low | Search widens until enough drivers qualify |
| 6 | Routing outage was stored as NO_DRIVER | 503 `routing_unavailable`, nothing stored |
| 7 | A reassign that timed out left the ride unable to be reassigned | The same call resumes it |
| 8 | An offer that expired before delivery was exported as a driver refusal | Not labelled |
| 9 | GPS updates used up the rate limit shared with matching | Separate `LOCATION_RPM` |

## Historical speed measurements (inherited, before 2026-12-29)

Measured on one development machine with a simulated router (20 ms per call),
so treat these as comparisons, not production figures.

| Measure | Before | After |
|---|---|---|
| Router requests for 20 drivers | 20 | 1 |
| Single match through uvicorn, median | 481 ms | 47 ms |
| 20 concurrent requests, throughput | 6.4/s | 33.7/s |
| 20 concurrent requests, correct results (of 200) | 14 | 200 |
| `scripts.benchmark_matching`, 10,000 drivers, median | 34.9 ms | 5.8 ms |

With 100,000 drivers inside one 10 km circle the search query still takes about
300 ms. A query that matches no vehicle at all can be slower than before
(33 ms against 22 ms at 10,000 drivers).

## 2026-12-29 verification changes

See [current evidence](TESTING_REPORT.md). The previous 1,912-case summary predates this review. Existing settings LOCATION_RPM and MATCHING_ROUTE_TABLE are retained. No new package or migration required.

- Validate individual table cells and road measurements before rounding. Bound table queue time and separate provider configurations in Redis keys.
- Re-query eligible candidates after M04; rerank remaining drivers. Keep Spring authoritative when local holds expire.
- Forward correlation IDs, keep reserve/dispatch keys stable and mark the actual delivered selection. Reject ambiguous credential-bearing Spring URLs and shared service secrets.
- Add optional coverage-first Hungarian policy, benchmark all three strategies and test optimality against exhaustive small assignments. Keep legacy defaults.
- Add attempt-level decision rates, cache error counters, chronological cancellation threshold diagnostics, isolated verification, local provider smoke and source-only packaging.

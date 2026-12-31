# Candidate Filtering and Progressive Search Enhancement

## Current behavior before this change

The PostgreSQL query applies mandatory eligibility predicates before its
candidate limit. A driver must be active, document-verified, `AVAILABLE`, not
on an active ride, not reserved, have a supported vehicle/capacity and duty,
have a fresh accurate GPS location, be inside the requested radius, and not be
excluded for a previous failed offer. The remaining rows are ordered by exact
PostGIS distance.

The service then routes candidates in batches of `MAX_DRIVER_CANDIDATES`
(default 20), while the initial database page is `MATCH_SEARCH_DEPTH` (100).
It stops after enough routed candidates meet `MIN_MATCH_SCORE` and returns the
best requested matches (default five).

## Enhancement

The initial page remains 100 eligible, nearest-first rows. If that page does
not yield enough suitable matches because of routing failures, stale GPS,
availability changes, or low matching scores, the service now requests the
next page using deterministic `(distance, driver_id)` ordering. Pages are
fetched in controlled batches of 100 and are bounded by
`MATCH_MAX_SEARCH_DEPTH` (default 500). Only each page's 20-driver routing
batches are sent to the ETA pipeline. Search stops immediately when the
requested number of candidates meet the score threshold or when the maximum
depth/radius is exhausted.

This gives an adaptive strategy:

| Strategy | Candidate work | Accuracy behavior | Cost/latency |
| --- | --- | --- | --- |
| Fixed 100 | Always evaluates only the first page | Can miss a suitable driver when the first page is unusable | Predictable, lowest upper bound |
| Progressive 100 → 200 → … → 500 | Expands only after an insufficient result | Recovers from poor, stale, unavailable or unroutable first pages | Default; bounded routing and database work |
| Evaluate all 500 | Routes every eligible driver | Highest search coverage | Unnecessary routing cost and latency |

The implemented progressive strategy is the recommended default. It does not
route all 500 drivers when the first page already produces enough good matches.
It still cannot mathematically guarantee the global best driver among all 500
without evaluating all 500; that is an intentional accuracy/cost trade-off.

## Ranking and offer behavior

Every routed candidate is ranked using road ETA, geographical distance,
acceptance probability, cancellation-derived reliability, and idle/utilization
priority. The response is limited to the top five by default, and the first
ranked eligible driver is the initial offer. A later offer/reassignment still
uses the existing exclusion and retry lifecycle.

## Verification

Added coverage verifies that low-scoring drivers on the first page cause a
second page to be fetched and that the suitable driver on that page is selected.
Existing eligibility, GPS freshness, route failure, reassignment, ETA and
matching tests remain unchanged.

The repository's existing isolated benchmark already measures 100, 1,000,
10,000 and 25,000 stored-driver datasets. Those measurements are database
retrieval benchmarks with the configured candidate cap; they are not evidence
that all stored drivers are routed for one request. A new production-like
comparison should be rerun with the isolated PostgreSQL/Redis verification
script after the local Python environment is available.

## Configuration

```text
MATCH_SEARCH_DEPTH=100
MATCH_PROGRESSIVE_BATCH=100
MATCH_MAX_SEARCH_DEPTH=500
MAX_DRIVER_CANDIDATES=20
TOP_K_DRIVERS=5
```

Increasing `MATCH_MAX_SEARCH_DEPTH` should require a new load test and routing
cost review. It should not be increased merely because more drivers exist in
the radius.

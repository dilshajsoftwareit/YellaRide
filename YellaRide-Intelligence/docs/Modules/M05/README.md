# Route optimization

[API reference and PowerShell examples](API.md) · [Production readiness and measured results](Production-readiness.md)

The main application recommends one driving path and returns up to four alternatives. The requested count includes the winner. A smaller set is valid. A successful response alone does not establish that all providers worked.

## Request lifecycle

```mermaid
flowchart TD
    A[Client] --> B[FastAPI validation]
    B --> C[Monitored optimization service]
    C --> D{Valid Redis snapshot?}
    D -->|Yes| E[M04 ETA for every candidate]
    D -->|No| F{Local hit?}
    F -->|Yes| E
    F -->|No| G[OSRM full driving geometry]
    G --> H{Enough distinct roads?}
    H -->|Yes| J[Validated unique candidates]
    H -->|No or failed| I[ORS driving-car]
    I --> K[Merge and deduplicate]
    K -->|Usable roads| J
    K -->|None| L[No route or provider error]
    J -->|Complete and healthy| M[Store raw candidates locally and in Redis]
    M --> E
    J -->|Partial| E
    E --> N[Score all candidates and limit output]
    N --> O[Recommendation and ranked alternatives]
    O --> P[GeoJSON and Leaflet selection]
```

[app/main.py](../../../app/main.py) installs the optimization, monitoring and visualization routers and creates one monitored service per application process. [live.py](../../../app/route_optimization/live.py) supplies the two transports, M04 adapter and live cache to the existing factory. The caller selects the response format through its endpoint. GeoJSON conversion happens after optimization. Rerouting evaluation is a separate operation.

The existing location, driver, service-area and GPS APIs remain independent. The older single-route API uses its own routing service. M05 reuses M03 cache infrastructure and M04 ETA calculation. It does not invoke the legacy calculation endpoint, multi-stop optimizer or driver repositories for each candidate.

## Provider selection and geometry

- [FallbackRoutingProvider](../../../app/route_optimization/fallback.py) calls OSRM first. The configured base URL receives GET /route/v1/driving/{longitude,latitude;longitude,latitude} with overview=full, geometries=geojson, steps=false and target minus one extra paths (false for one).
- If distinct OSRM paths fall short, ORS receives POST /v2/directions/driving-car/geojson using the configured base URL and authorization header. Coordinates are longitude first. Units are meters. For multiple paths the target is min(requested, 3), weight_factor 1.4 and share_factor 0.6. An absent key makes ORS unavailable. Provider bodies and keys should stay out of logs.
- Adapters validate LineStrings, coordinate ranges, at least two distinct points and positive finite meters and seconds. Malformed candidates are discarded. Empty results are different from entirely invalid nonempty collections. OSRM NoRoute/NoSegment and recognized ORS 404 codes 2009/2010 represent no route. A valid survivor is returned even if the other attempt failed. If nothing survives, the last provider exception takes precedence over no-route outcomes.
- HTTPX uses REQUEST_TIMEOUT (default 10 seconds). The live engine gives each provider the configured value plus one second. The outer routing budget is twice that per-provider budget plus 0.5 seconds, including cache work. M04 tasks have their own timeout. These are distinct from end-to-end HTTP latency.
- [Similarity](../../../app/route_optimization/route_similarity.py) keeps the earliest match. Exact coordinate arrays collapse immediately. Otherwise, length difference must be at most the greater of 50 m and 3% of the longer distance. In a common local projection, sample 100 positions along each path and require at least 98 within 15 m of the opposite path in both directions. If durations differ by more than 15% of the larger duration, all samples must match. Work runs in a worker thread. Very close parallel roads and short detours can be misclassified.
- The live ID is the provider name, an underscore and the first 16 hexadecimal characters of SHA-256 over the Python representation of ordered float (longitude, latitude) tuples. It is stable across rank changes. Provider changes, resampling or geometry edits can change it. It is not a persistent trip identifier.

## ETA and scoring

M04ETAProvider supplies ETAEngine with a candidate-specific RouteETAResult resolver. It reuses the provider distance, duration and traffic-aware flag, disables M04 routing fallback and avoids further road lookups. M04 applies configured traffic and correction logic. A traffic-aware input avoids a second traffic adjustment. Scenarios are estimates, not live traffic feeds. Predictions run concurrently. If any prediction is unavailable or invalid, the integration clears all predicted ETAs and uses original seconds for the entire comparison.

[RouteScoringEngine](../../../app/route_optimization/scoring.py) uses the distinct candidate set before the response limit. Let T be effective seconds divided by the minimum effective seconds and D be meters divided by minimum meters in that set.

| Preference | Score | Tie order after score |
|---|---|---|
| fastest | T | effective seconds, meters, route ID |
| shortest | D | meters, effective seconds, route ID |
| balanced | 0.70 × T + 0.30 × D | effective seconds, meters, route ID |

Lower wins. For example, 600 s and 12 km versus 720 s and 10 km yield balanced scores 1.06 and 1.14. The first wins balanced and fastest. The second wins shortest. Scores depend on the competing set and are not probabilities. The service asks the engine for all valid candidates, ranks them, then slices the output. Direct engine callers retain the default early limit.

## Cache operation

[LiveCache](../../../app/route_optimization/live.py) specializes [DistributedRouteCache](../../../app/route_optimization/distributed_cache.py) and uses M03 CacheService and its Redis client. The current client targets loopback port 6379, database 0. Processes share data only when connected to the same Redis instance.

- Keys follow `yellaride:optimization:roads:v2:<target>:<digest>`. SHA-256 covers the representation of the provider chain, both base URLs, ORS credential presence, driving profiles, alternative factors, origin, destination and requested count. The credential value is excluded. Preference and traffic do not affect raw road paths.
- Reads try Redis first, then the local 1,000-entry LRU with expiry. Redis operations have a 750 ms wrapper timeout each. A local hit can still incur Redis latency. Both tiers use positive integer M05_ROUTE_TTL, default 300 seconds. A Redis hit does not populate the local tier.
- On a live miss, only a batch reaching the target without unavailable providers is written. Local storage precedes Redis. Failure to persist remotely leaves the local copy usable. The raw batch can contain more routes than the response. It retains IDs, provider counts/status, geometry, distance, time and traffic flags. ETA and score are recalculated even on hits.
- Redis reads check coordinate validity, distinct points, unique consistent IDs, target completeness, provider metadata and traffic flags. Invalid live entries fall through to local or fresh routing. LiveCache disables explicit deletion. Valid replacements overwrite the key or the bad value expires. M03 may translate Redis errors and malformed JSON to misses before M05 can count them.
- Debug repeated misses by comparing target with total_candidates, provider_status, TTL, selected Redis instance and invalid_entries. A complete repeat with the same coordinates and a different preference should reuse roads. Never flush Redis for a test.

## Rerouting and visualization

[ReroutingEngine](../../../app/route_optimization/rerouting.py) checks GPS accuracy worse than 50 m, elapsed time below 30 s and missing path segments in that order. Each suppresses rerouting. Otherwise it measures the nearest segment distance. A deviation of at least 100 m takes priority. Failing that, an increase must reach both 120 s and 20% relative to a positive previous ETA. Reductions count as zero. The decision does not replace the route automatically.

Open /api/v1/routes/visualization and choose Optimize Route. The form uses the default normal traffic scenario. Leaflet consumes the full GeoJSON lines, fits both endpoint markers and all paths, then selects the recommendation. A card or path changes the highlighted ID and active summary without changing the server recommendation. Resubmission resets layers and selection. Check the GeoJSON response, unpkg access and tile connectivity for blank maps. Selection is local and is not recorded as a driver decision.

## Monitoring

All counters below are **process-local**. A restart clears them. Redis shares candidates, not these counters. Scrape each worker separately with a protected collector. Aggregate counts by interval and recompute ratios. Use centralized latency histograms for fleet percentiles.

| Field group | Interpretation |
|---|---|
| requests, errors | Wrapped optimization calls, successes, failures and exceptions by class. Failure percentage is failed / total × 100 when total is positive. Pre-service validation failures and post-service conversion errors are outside this measure. |
| latency | Service time for successes and failures. Most recent 10,000 samples, arithmetic mean, extrema and sorted nearest-rank P95 at ceil(0.95 × n). |
| routes, providers, preferences | Distinct candidates scored and average per success, recommended provider and preference counts. These exclude user clicks and differ from provider attempts. |
| eta, duration_sources | Recommended ETA present or absent, percentage over successes and source counts including m04_eta and provider_duration. |
| cache_statuses, cache.statistics | Successful request cache labels versus actual Redis/local hits, misses, read errors, write failures, invalid entries and local size, expirations and evictions. Combined hit rate uses both hit tiers over lookups. |
| routing.provider_attempts | For each provider, attempts, success, no_route, unavailable, timeout subset, valid paths before merging, success percentage and mean attempt latency. Cache hits skip attempts. fallback_count includes successful supplementation. |
| rerouting | Evaluations, triggered decisions and all reason counts, tracked separately from optimization. |
| infrastructure.eta | Enabled and configured flags only. No live dependency probe. |

See [metrics](../../../app/route_optimization/monitoring/metrics.py) and [provider metrics](../../../app/route_optimization/monitoring/provider_metrics.py) for definitions. Compare service errors with HTTP status counters and provider attempts before attributing latency or outages.

# YellaRide matching architecture

React Native → Spring Boot → authenticated FastAPI routers → DriverMatchingService → PostGIS → M04 production matrix → predictions → sorted shortlist. Spring requests dispatch, atomically reserves a driver and sends the offer. Callbacks update a durable projection. Read [API](API_DOCUMENTATION.md), [Spring contract](SPRING_BOOT_INTEGRATION.md), [schema](DATABASE_DESIGN.md), [model workflow](ML_PIPELINE.md), [operations](DEPLOYMENT_GUIDE.md) and [test evidence](TESTING_REPORT.md).

## Module ledger

Each row describes the implemented Python path. “Local” includes automated local verification. External dependencies are release gates.

|Module|Input → output and implementation|Verification and limits|
|---|---|---|
|ADM01 request|Booking → validation or unique recommendation projection. Coordinates, normalized vehicle and type, aware times, schedule, area ST_Covers and body fingerprint.|Local foundation and lifecycle. Spring must supply stable IDs, time and authorization.|
|ADM02 collection|Full versioned profile and GPS → drivers, driver_locations, sampled location_history and H3 cell. Existing GPS filter checks age, accuracy and speed.|Local lifecycle. Profile statistics require upstream synchronization.|
|ADM03 availability|Increasing state version → explicit state, hold and active ride. Only AVAILABLE is eligible. GPS cannot release holds.|Local state, stale GPS and BUSY checks. Expiration and release require Spring.|
|ADM04 search|Pickup and cap → distinct geographical candidates via GiST ST_DWithin, distance order and expanding rings.|PostGIS lifecycle and benchmark. One nearest-first KNN query up to the cap, routed ring by ring. Search stops at K drivers above the score threshold or the global cap.|
|ADM06 eligibility|SQL checks active, verified, duty, capacity, vehicle, availability, timestamp, accuracy, radius and exclusions. Active pickup area checked before search. Failed routes excluded.|Local lifecycle. No driver-specific licensing zones in source data. SQL exclusions are not individually logged.|
|ADM05 ETA|Eligible origins → one pickup. Redis cache, then one OSRM table request, then the production ETA engine per driver (retry, provider fallback, shared semaphore, traffic). Failures are isolated per driver. Redis caches successful routes for 30 s.|M04 regression + simulated OSRM route and table servers. Local OSRM route and table verified on the Monaco road extract; service-area routing and live ORS remain unverified. Provider driving profiles are shared across vehicle types. No claim of live traffic or separate bike routing.|
|ADM07 predictions|Feature snapshots → smoothed acceptance, cancellation and utilization or approved batch model predictions. ETA residual added to routing minutes.|Local pipeline with synthetic data. Genuine labels and approval outstanding.|
|ADM08 ranking|ETA, road km, acceptance, reliability and idle → normalized components, ordered ranks and top K.|Local ordering, ties and nonfinite checks. Weights need field validation.|
|ADM09 optimization|Single greedy shortlist or independent batch preview with feasible unique pairings and explicit unmatched requests.|Local rectangular and conflict tests. Spring must revalidate each selected edge.|
|ADM10 dispatch|Attempt → reserve → dispatch → OFFERED. Durable intent, idempotency key, conflict fallback and database row locks.|Local simulated authority and HTTP retry. No live Java or mobile integration.|
|ADM11 response|Authenticated event → guarded transition → optional bounded retry. Cancelled and confirmed rides cannot be reassigned.|Local lifecycle, duplicate and late-response tests. Spring schedules timeout events and retry calls.|
|ADM12 monitoring|Events + snapshots → aggregate metrics, outcome export and offline evaluation by group.|Local database export checks. No production traffic, centralized telemetry or automatic promotion.|

## Scoring and prediction

Times use minutes, lengths use km. Clamp each component to [0,1]. Initial score is 0.35 × (1 − pickup ETA/30) + 0.20 × (1 − road km/MAX_SEARCH_RADIUS_KM) + 0.20 × acceptance + 0.15 × reliability + 0.10 × idle priority. Components are clamped before summing. Ties prefer lower ETA, lower road distance then lexical driver ID. MIN_MATCH_SCORE applies after ranking. Lower the distance weight if validation shows excess correlation with ETA.

Statistical acceptance = (accepted + 3)/(accepted + rejected + 5). Driver cancellation = (driver cancellations + 1)/(completed + driver cancellations + 10). Reliability is one minus that risk, so cancellation enters once. Utilization = active seconds/max(1, eligible online seconds). Idle priority mixes 75% capped idle hours with 25% unused utilization. Zero exposure gets a prior, missing speed is imputed offline. Provider failures never receive a fabricated road ETA. The private legacy comparison helper exists only for the original test.

Batch uses thresholded edges. Greedy processes longer waits first. SciPy minimizes 1 − score with infinite forbidden edges and a private unmatched cost of 1 − threshold + 0.001 + up to 0.1 for ten minutes of waiting. The assignment policy protocol and injected batch predictor permit experiments offline. OR-Tools, boosted models, RL, extra brokers, duplicated Redis GEO storage and a second ETA engine were unnecessary for these constraints.

The optional hungarian_coverage policy charges n+1 per unserved row, more than all n feasible edge costs together. Among maximum-cardinality matches it maximizes summed eight-decimal scores and uses bounded waiting time to break quality ties. Only edges above or equal to the configured floor qualify. The .99/.26 versus .26 example trades one .99 assignment for two totaling .52; this can raise waits for high-quality pairs. Greedy remains default and the original Hungarian policy is unchanged. A synthetic 4 min/2 km vs 6 min/3 km example (idle priorities .2/.8) favors the idle driver at default weights but flips at ETA .43 and idle .02. Do not retune without measured outcomes.

See [progress and inventory](DEVELOPMENT_PROGRESS.md).

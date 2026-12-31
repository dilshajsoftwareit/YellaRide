# Deployment checks

Follow the [Windows setup](../../README.md) in an isolated environment first. The previous Alembic baseline was empty. Review generated DDL and actual existing table definitions, test on a clone and back up before migration. Enable PostGIS via a database administrator. The runtime role should not own DDL. Use private networking, verified TLS on deployment links, and a TLS proxy or service mesh where clients use local plaintext. Do not expose Swagger, driver positions, dispatch or metrics at public ingress. Restrict existing unrelated API routes at the gateway too.

Use independent high-entropy inbound and outbound secrets. Disable access logging for ride and driver paths or redact identifiers upstream. Configure reverse-proxy body limits, request deadlines, provider quotas, distributed rate controls and secret rotation. MATCHING_RPM is a shared per-process cap across internal calls. Configure it for real GPS volume. GPS updates are counted separately under LOCATION_RPM (default 6000). MATCHING_ROUTE_TABLE (default true) uses the OSRM table service; confirm your OSRM serves `/table` with distance annotations. It falls back to single routes otherwise. If the database uses JIT compilation, measure matching queries with `jit=off` at high driver density. Redis is optional for matching performance. It must be isolated from untrusted writers. The direct Python Redis connection uses configured host, port and DB without credentials. Use a protected endpoint or local tunnel.

Tune SEARCH_RADII and MAX_DRIVER_CANDIDATES from measured supply. DEFAULT_SEARCH_RADIUS_KM is included in the configured expansion sequence. Omitted radius uses the largest configured ring. Explicit radius caps selection at that value. M04 has a shared semaphore of eight per loop and bounded retries. PAIR_TIMEOUT and MATCH_TIMEOUT bound routing and matching work, not database pool waits or Spring calls. Set DB statement and lock timeouts and proxy deadlines accordingly. Confirm DRIVER_OFFER_TIMEOUT_SECONDS and retry policy with Spring. A stuck offer requires owner reconciliation.

Run isolated regression, authenticated synthetic smoke tests, dispatch contract tests with Spring staging, Redis TTL checks and provider quota/load tests. Monitor P95/P99, no-driver and timeout rates, conflicts and delayed callbacks before increasing traffic. Keep ML disabled until [review](ML_PIPELINE.md). Export metrics to centralized monitoring. Worker samples retain the latest 2,000 values and reset on restart. Aggregate database metrics scan retained events, so avoid high-frequency scraping on large datasets. Roll back the client and disable dispatch first. The migration is additive and forward only.

## Monaco verification (development only)

Run in the inner project folder with Docker Desktop on Linux containers, Python .venv and PostgreSQL 17/PostGIS installed. Ports 16381 and 15001 must be free. Data: [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [Geofabrik Monaco extract](https://download.geofabrik.de/europe/monaco.html). The graph is temporary, not a YellaRide service-area map. Use the pinned test image only for isolated reproduction, not as a production recommendation.

```powershell
$data = Join-Path (Get-Location) '.venv/osrm-check'
New-Item -ItemType Directory -Force -Path $data | Out-Null
Invoke-WebRequest -UseBasicParsing https://download.geofabrik.de/europe/monaco-latest.osm.pbf -OutFile "$data/monaco.osm.pbf"
$image = 'osrm/osrm-backend:v5.25.0'
docker run --rm -v "${data}:/data" $image osrm-extract -p /opt/car.lua /data/monaco.osm.pbf
docker run --rm -v "${data}:/data" $image osrm-contract /data/monaco.osrm
docker run --rm -d --name yr-test-road -p 127.0.0.1:15001:5000 -v "${data}:/data" $image osrm-routed /data/monaco.osrm
docker run --rm -d --name yr-test-cache -p 127.0.0.1:16381:6379 redis:7-alpine
try {
    .\scripts\verify_matching.ps1 -RedisPort 16381 -Monaco -Benchmark
} finally {
    docker stop yr-test-road yr-test-cache
}
```

The optional checks use synthetic identities and an in-process Spring double. They contact no real users. For release obtain a backed-up schema clone, least-privilege credentials, service-region graph and ORS quota/key, Spring staging URL and independent tokens, device builds and labeled data. Rehearse process termination between reservation and dispatch, durable outbox recovery, release on expiry, cancellation races and redelivery against the Java ledger. Monitor cache errors separately from normal misses.

Build a review archive with `python -m scripts.package_source` (exclusive-create). Only source, tests, Markdown docs, migration templates and enumerated configuration examples are included. Review content before sharing. Never distribute .env, model binaries, data, caches, local logs, virtual environments or coverage output. No credential value was identified in the example; if a populated environment file has previously left trusted storage, identify recipients and have its owner rotate affected secrets. The current download contains no Git history to audit.

## Optional shared budgets and bounded search

MATCH_SHARED_LIMITS defaults to false (existing per-process budgets). For a shared rolling 60-second window, configure all workers with the same trustworthy Redis instance, DB_NAME, REDIS_DB, MATCHING_RPM and LOCATION_RPM and set MATCH_SHARED_LIMITS=true. Use a dedicated non-evicting Redis database with scripting enabled and isolate environments. The key namespace is yr:limits:<DB_NAME>:matching or :gps. Redis unavailability fails closed with 503; 429 means budget exhausted. Restart all workers when switching modes. Do not rely on shared state during mixed-mode deployment.

MATCH_SEARCH_DEPTH defaults to 100. Set it equal to MAX_DRIVER_CANDIDATES to restore the old search breadth. Test dense and sparse areas with representative OSRM traffic before tuning depth. Additional candidates can increase database and routing costs. Recheck timeouts and driver freshness. Restart the demo after changes to load the updated server code.

For a local terminal dashboard run powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\watch_matching.ps1 from the project root with the fleet demo on 18002. Use -Once for one sample. Ctrl+C stops polling. Keep the token private.

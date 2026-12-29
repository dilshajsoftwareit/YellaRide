# M05 Step 121 implementation and verification

Run from the active feature/eta-route-optimization checkout. Python 3.10.0 and the
existing venv were used. No AGENTS.md was found. The original M05 package, scripts
and twelve tests were already untracked. Keep them together when reviewing changes.
The sibling ZIP lacks the newer aggregation files seen in a separate checkout.

## Reproduce on Windows

Use local settings for OSRM_BASE_URL, ORS_BASE_URL and ORS_API_KEY. Keep keys
out of logs and source control. Redis uses the M03 client. The full suite also
needs the existing development database. In PowerShell run

```powershell
Set-Location D:\YellaRide\YellaRide-ETA\YellaRide-Intelligence
.\venv\Scripts\Activate.ps1
python -V
python -m pytest -q -k m05 --tb=short
python -m pytest -q -k "not m05" --tb=short
node --test tests/step121_map.test.cjs
$env:RUN_REDIS_TESTS = '1'
python -m pytest -q tests/test_m05_distributed_redis_integration.py
python -m pytest -q -k m05 --tb=short
python -m pytest -q --tb=short
Remove-Item Env:RUN_REDIS_TESTS
python -m scripts.verify_step121
python -m scripts.verify_step121_map
python -m uvicorn app.main:app --host 127.0.0.1 --port 8121
```

The live scripts send example trips to routing providers. The first uses isolated
UUID test keys with expiry and deletes only those keys. The second launches
headless Chrome from Program Files with a temporary profile and local server.
It needs two distinct paths on the default trip. Its single-route request uses
normal application caching. The older live visualization entry point imports
app.main. The demo script remains separate for test fixtures.

In a second PowerShell window run

```powershell
$base = 'http://127.0.0.1:8121/api/v1'
Start-Process "$base/routes/visualization"
$trip = @{
  origin = @{latitude=17.6868; longitude=83.2185}
  destination = @{latitude=17.775; longitude=83.35}
}
$body = $trip + @{alternatives=3; preference='balanced'; traffic_level='normal'}
$result = Invoke-RestMethod "$base/routes/optimize" -Method Post -ContentType application/json -Body ($body | ConvertTo-Json)
$result | ConvertTo-Json -Depth 3
Invoke-RestMethod "$base/routes/monitoring/summary"
Invoke-RestMethod "$base/eta/calculate" -Method Post -ContentType application/json -Body ($trip | ConvertTo-Json)
$legacy = @{pickup=$trip.origin; destination=$trip.destination}
Invoke-RestMethod "$base/routes/calculate" -Method Post -ContentType application/json -Body ($legacy | ConvertTo-Json)
```

## Step checklist and data flow

1. **121.1 OSRM** uses configured driving directions, longitude then latitude,
   full GeoJSON and up to the requested count minus one additional paths.
2. **121.2 ORS** uses authenticated POST /v2/directions/driving-car/geojson,
   meters and at most three requested paths. Both adapters retain all points,
   validate LineStrings and positive meters/seconds, and use normal TLS checks.
3. **121.3 Aggregation** validates OSRM first. When distinct paths fall short,
   FallbackRoutingProvider supplements from ORS. Geometry-free legacy providers
   retain failure-only fallback. A single provider retains its IDs. Live IDs
   hash provider-specific geometry independently of ranking. Exact matches
   collapse. For lengths within 3% or 50 m, whichever is larger, compare 100
   equally spaced samples per direction in a local projection. At least 98
   must lie within 15 m of the other path, or all 100 if times differ by over
   15%. Earlier providers win duplicates. Rank before limiting. Direct engine
   callers retain their limit.
4. **121.4 ETA and ranking** injects each road's meters and seconds into M04
   through RouteETAResult. This bypasses further routing. Traffic-aware inputs
   bypass repeat adjustment. Normal, moderate, heavy and severe are configured
   scenarios. One failed prediction switches the whole batch to provider time.
   Scoring divides each measure by its batch minimum. Fastest uses effective
   time, shortest uses distance and balanced weights them 70/30. Lowest wins.
5. **121.5 Caching** checks Redis then local memory before provider calls. A
   digest covers endpoints, profiles, coordinates, requested count, credential
   availability and alternative settings. Scoring preference and traffic share
   raw candidates. M05_ROUTE_TTL defaults to 300 seconds. Failed or short
   batches bypass writes. IDs, geometry and provider metadata are checked on
   Redis reads. M04 and ranking rerun on hits. M03 can report read errors as
   misses. Stats distinguish Redis and local hits, misses and write failures.
6. **121.6 API** initializes one monitored service through the existing factory.
   Under /api/v1/routes, POST /optimize returns selected_route and alternative_routes.
   POST /alternatives lists ranked routes including the recommendation. POST
   /geojson returns a FeatureCollection with selected flags and metadata. All
   three accept origin, destination, alternatives (total 1-5), preference and
   optional traffic_level. Inspect requested_routes, total_candidates, total_routes,
   provider_counts, provider_status, cache_status and duration_source. Omitted
   providers were not called. duration_seconds is original and eta_seconds is
   nullable. POST /reroute/evaluate takes current_location and active_route.
   GET /health checks initialization. GET /cache/stats and GET /monitoring/metrics,
   /monitoring/infrastructure and /monitoring/summary expose process statistics.
7. **121.7 Map** opens at GET /visualization. Choose coordinates and Optimize
   Route. Leaflet consumes GeoJSON directly and fits paths plus both markers.
8. **121.8 Selection** click a line or activate a route button to change the
   active ID, ETA, provider and distance. The recommended label stays on the
   first path. A new request clears old layers and resets selection.
9. **121.9 Regression** baseline 1,003 passed and two skipped, including 163
   M05 passes and one M05 skip. With Redis enabled the final suite passed
   1,017 tests including 176 M05 and 841 earlier tests. One offline Node map
   test passed. Two dependency warnings concern OpenTelemetry and TestClient.
10. **121.10 Live verification** from 17.6868, 83.2185 to 17.775, 83.35,
    OSRM supplied one and ORS three, yielding two distinct roads (649 and
    405 points in the initial run). Destination 17.689, 83.22 yielded one
    13-point road. Destination 17.72, 83.31 with target one returned 340
    points and reused Redis across instances with a higher heavy scenario ETA.
    Chrome verified two Leaflet layers, card/path selection and one-route
    reset with two markers. Earlier route and ETA calculation calls returned
    HTTP 200. Automated main-app checks cover rerouting and monitoring.
    On repeat live runs either provider sometimes became unavailable. Both
    fallback directions returned roads, with some requests taking about 21 s.
    One Chrome run timed out at the provider stage. The retry passed with
    649 and 405 points. The one-route Redis repeat took about 10 ms.

## Troubleshooting and limits

- 422 indicates invalid input. Check latitude and longitude and use different
  endpoints. 404 means no available road. 503/504 indicate provider failure
  or timeout. Check connectivity, base URLs, ORS key and quota. Missing ORS
  can still yield usable OSRM routes. Three distinct paths are never guaranteed.
- Repeated misses are expected below target. Check Redis connectivity, TTL,
  cache statistics and provider status. Do not flush Redis.
- If the map is blank, check browser access to unpkg and OpenStreetMap tiles.
  Provider geometry and counts can change between calls.
- The overlap heuristic is tuned for city trips. Nearby parallel roads can
  merge. Long-distance performance and geographic edge cases need evaluation.
  Production sign-off requires deployment load, quota and access-control review.
  This check does not establish real-time traffic accuracy or navigation safety.

## Change inventory

Created under app/route_optimization were live.py, route_similarity.py and
adapters/live_ors.py. Updated __init__.py, models.py, engine.py, service.py,
fallback.py, cached_provider.py, cache_serializer.py, distributed_cache.py,
api_converters.py, api_router.py, api_schemas.py, geojson.py, adapters/live_osrm.py,
adapters/osrm.py, adapters/ors.py, adapters/utils.py, monitoring/metrics.py and
visualization/index.html. Updated app/main.py, app/core/config.py and
scripts/verify_live_osrm.py and scripts/verify_live_route_visualization.py.
Added scripts/verify_step121.py, scripts/verify_step121_map.py,
tests/test_m05_step121.py, tests/step121_map.test.cjs and this document.

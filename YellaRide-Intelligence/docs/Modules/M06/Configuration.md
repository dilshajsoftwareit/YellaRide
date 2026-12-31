# Configuration, accessibility and monitoring

[Overview](README.md) · [API](API-Reference.md)

## Settings

Use process environment variables or a private **.env.pickup** in the project root. Process values take precedence. Do not add M06 fields to the main .env because the existing Settings class rejects extra fields. Keep secrets out of source control. Restart the app after a change. The list below is a non-secret configuration example.

```dotenv
M06_ENABLED=true
M06_VISUALIZATION_ENABLED=true
M06_DEMO_ENABLED=false
M06_MONITORING_ENABLED=true
M06_SEARCH_RADIUS_METERS=150
M06_MAX_WALKING_DISTANCE_METERS=200
M06_MAX_CANDIDATES=5
M06_MAX_GPS_ACCURACY_METERS=100
M06_MIN_ETA_SAVINGS_SECONDS=30
M06_REQUIRE_PASSENGER_CONFIRMATION=true
M06_ENDPOINT_TOLERANCE_METERS=25
M06_REQUEST_TIMEOUT_SECONDS=10
M06_OVERALL_TIMEOUT_SECONDS=35
M06_CONCURRENCY=3
M06_ENABLE_CACHING=true
M06_CACHE_TTL_SECONDS=120
M06_CACHE_VERSION=v1
M06_SNAPPING_PROVIDER=osrm
M06_PEDESTRIAN_PROVIDER=ors
M06_REGISTRY_PATH=
M06_ETA_WEIGHT=0.45
M06_DISTANCE_WEIGHT=0.20
M06_WALKING_WEIGHT=0.25
M06_ACCESSIBILITY_WEIGHT=0.10
```

Use positive distances, deadlines and TTL. Request walking distance can be zero. Candidate and concurrency limits are integers 1–10. The savings setting may be zero but a proposal still needs positive improvement. Weights must be finite, nonnegative and sum to 1. The cache version must be alphanumeric. Passenger confirmation cannot be disabled. Either pickup provider may be set to disabled. Driver selection and provider fallback belong to M05. The legacy pickup config field enable_provider_fallback does not override M05. Turning off M06 caching leaves M05 driving cache policy intact.

OSRM_BASE_URL, ORS_BASE_URL and ORS_API_KEY come from existing settings. Configure service roots without directions suffixes. OSRM nearest uses /nearest/v1/driving/. Walking uses the authenticated /v2/directions/foot-walking/geojson endpoint. The separate M05 driving integration uses /v2/directions/driving-car/geojson. For HTTP 410 inspect the configured root, actual profile, provider account, quota and service response with the optional live verifier. Never redirect walking to a vehicle endpoint. TLS verification remains enabled.

## Trusted pickup registry

No verified location dataset ships with M06. With a blank registry, live road evidence remains unknown. Discovery still shows roads and can provide a driving baseline. It cannot prove stopping permission. A missing or malformed registry does not unlock recommendations.

M06_REGISTRY_PATH points to an operator-controlled JSON array. Relative paths resolve against the project root. Keep real records outside version control. An empty array is valid. Each record uses these fields.

| Field | Requirement |
|---|---|
| latitude, longitude | Numeric WGS84 coordinates matching a candidate exactly. No permission is extrapolated to a nearby point. |
| source | Short, non-sensitive attribution from the operator's reviewed evidence. The API returns it. |
| verified_at, expires_at | Timezone-aware timestamps. The current time must fall within the validity window. |
| road_type | Recognized classification. Without a recognized class an unrestricted point remains unknown. |
| vehicle_access, stopping_allowed | Both require explicit true for eligibility. False takes priority over designation. |
| is_private | Explicit false required. Private points are conservatively excluded even if a driver might have an exception. |
| pedestrian_access | True required for relocation. False restricts access. Missing evidence prevents an alternative proposal. |
| is_designated_pickup | Optional Boolean. Only affects an otherwise verified point. |

Duplicate coordinates or invalid records disable the whole registry. An operator must authenticate the source, verify temporal restrictions and applicable authorization independently, secure the file and reload it after revocation. A label alone cannot authenticate evidence. The code checks format, time and consistency. It cannot independently establish legal standing, crossing safety, curb conditions or wheelchair access.

Road scores are residential 0.90, living_street 0.85, service 0.80, unclassified 0.75, tertiary 0.70, secondary 0.60 and primary 0.50. Motorways, trunk roads and links, footways, cycleways, pedestrian streets, steps, paths, bridleways and construction roads are excluded by policy. Other unresolved classifications remain unknown. A designated point scores 1 only after applicable evidence checks.

## Monitoring

The pickup summary uses the existing M04 process variable ETA_METRICS_TOKEN and X-Metrics-Token header. The token must be at least 32 characters. Missing or short configuration and disabled monitoring produce 503. With a configured token, missing or incorrect credentials produce 401. Successful output uses no-store. Use an authorized private terminal and never print the credential.

```powershell
$headers = @{ 'X-Metrics-Token' = $env:ETA_METRICS_TOKEN }
Invoke-RestMethod 'http://127.0.0.1:8121/api/v1/pickup/monitoring/summary' -Headers $headers
```

The live and demo sections are separate. Counters are **process-local**, guarded by a lock and reset at restart. The last 1,000 observations per series supply the arithmetic mean and nearest-rank P95. Series use milliseconds for stages, seconds for driver and effective savings and meters for walks. Savings and walking averages cover proposals requiring confirmation. Absent counters have no observations.

- requests and successful include validation and discovery. optimization_requests, optimization_successful and optimization_failed cover optimize, compare and geojson. A completed no_valid_candidate is a successful evaluation. Pre-service schema rejection is outside these counters.
- optimized, original_retained, no_valid_candidate, confirmation_required, generated, eligible, restricted and unknown describe decisions and candidate counts. Access counts include discovery-only calls.
- roads_calls, walk_calls and access_calls count calls to pickup providers. driver_calls counts M05 comparisons, which may be cached. driving_cache_hit and driving_cache_miss describe their routing cache. Inspect M05 provider metrics separately for upstream attempts.
- snapping_failures, driver_failures, walking_failures, access_failures, provider_timeouts, cancelled and deadline_exceeded distinguish incomplete operations. A lower layer can classify a transport timeout as generic unavailability.
- redis_hits and redis_misses count raw reads. hit, miss, local_hit, corrupt, expirations, redis_failures and bypass describe subsequent handling. A corrupt Redis hit can become an application miss.

Structured logs carry an opaque request ID, mode, operation, elapsed time and outcome. No raw request body is logged by the pickup service. Protect proxy logs, provider requests, cache values and reports. Central collection and endpoint-level authentication for the wider application remain deployment responsibilities.

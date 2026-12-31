# Pickup API and interactive map

[Overview](README.md) · [Settings and monitoring](Configuration.md) · [Recorded synthetic responses](Synthetic-Examples.json)

Use http://127.0.0.1:8121/docs for the generated schemas. The main app exposes the following operations. Route names are relative to **/api/v1/pickup**.

| Method | Path | Success response |
|---|---|---|
| POST | /validate | GPS class, direct geographic distance, effective walking allowance, optimization_allowed, warnings and timings. No map provider calls. |
| POST | /candidates | Original and nearby points with access evidence, validation and evaluation=access_only. Full eligibility has not been established. |
| POST | /optimize | Advisory result, comparison, metrics and reasons for every candidate. |
| POST | /compare | Same server-side generation, verification and ranking as optimize. Clients cannot assert candidate evidence. |
| POST | /geojson | FeatureCollection with result containing the complete advisory response. |
| GET | /health | Enabled and configured flags, registry presence/error, demo, cache and visualization state. No remote availability guarantee. |
| GET | /visualization | Local HTML with Leaflet and the interaction controls. |
| GET | /monitoring/summary | Restricted live and demo process-local counters and measurements. Requires X-Metrics-Token. |

## Request

All POST operations accept the same strict JSON body. Coordinates require finite numeric latitude in [−90,90] and longitude in [−180,180]. driver_id is required, trimmed, nonblank and at most 128 characters. Use a non-sensitive opaque identifier. Missing or null accuracy disables relocation. Distances and accuracy must be nonnegative. Walking allowance defaults to 200 m, alternatives to true and mode to live. No extra fields, client ETA, score, access evidence or geometry are accepted.

```json
{
  "driver_id": "local-driver",
  "driver_location": {"latitude": 17.715, "longitude": 83.29},
  "passenger_location": {"latitude": 17.72, "longitude": 83.3},
  "gps_accuracy_meters": 8,
  "max_walking_distance_meters": 200,
  "allow_alternative_pickup": true,
  "mode": "demo"
}
```

After [starting with demo enabled](README.md), run in another PowerShell window.

```powershell
$base = 'http://127.0.0.1:8121/api/v1/pickup'
$sample = Get-Content -Raw docs/Modules/M06/Synthetic-Examples.json | ConvertFrom-Json
$body = $sample.request | ConvertTo-Json -Depth 6
Invoke-RestMethod "$base/health"
foreach ($operation in 'validate','candidates','compare','optimize','geojson') {
    $value = Invoke-RestMethod "$base/$operation" -Method Post -Body $body -ContentType 'application/json'
    $value | ConvertTo-Json -Depth 15
}
Start-Process "$base/visualization#demo"
```

See the [monitoring instructions](Configuration.md#monitoring) for the restricted GET.

## Interpret the result

The following excerpt comes from the synthetic scenario. Full validation, discovery and optimization responses and GeoJSON features are in the linked fixture. The actual GeoJSON endpoint includes the optimization result alongside features.

```json
{
  "status": "optimized",
  "requires_passenger_confirmation": true,
  "eta_savings_seconds": 170,
  "distance_savings_meters": 700,
  "effective_savings_seconds": 170
}
```

- **optimized** means the recommended_candidate is an alternative awaiting consent. The full alternative_candidates list includes this proposal and rejected points. Check candidate_id and decision_reasons.
- **original_retained** means the verified, routable original is kept. The recommended_candidate is the original and savings are zero.
- **no_valid_candidate** returns a null recommendation. Keep the original input visible for review. Do not automatically send a driver to an unverified location.
- eligible indicates a scored candidate. meets_recommendation_rules is a stricter alternative-only flag. A qualifying point need not win. Access-only responses leave both flags false. No flag indicates acceptance.
- Each candidate carries accessibility, location, route provider, driving meters and seconds, walking meters and seconds, effective pickup seconds, driver and passenger waits and optimization_score. Missing measurements remain null. metadata carries evidence, verification status, component scores, rank, walking geometry, route identifiers and cache/source details as applicable.
- Top-level metadata includes mode, request_id, operation_ms, pickup cache events, validation and common duration source for comparisons. Driver cache status is in candidate metadata.driving_cache. The response includes warnings, processing_time_ms and X-Request-ID.
- GeoJSON uses [longitude, latitude]. Point roles include driver, passenger, original, proposal, accessible, restricted and unknown. Driving and walking lines carry the associated candidate_id. No line is generated for an absent path.

## Errors and degraded results

| HTTP | Meaning |
|---|---|
| 200 | Evaluation completed. Inspect outcome, warnings and missing metrics even when providers fail. |
| 401 | Invalid or missing monitoring credential when the endpoint is configured. |
| 403 | Synthetic mode was requested without explicit enablement. |
| 404 | Visualization disabled or page missing. |
| 422 | Invalid body, unexpected field, coordinate or noncanonical demo passenger point. |
| 500 | Unexpected processing failure. Use the opaque request ID for investigation. |
| 503 | Pickup disabled or monitoring disabled or unconfigured. |
| 504 | Overall pickup deadline exceeded. |

## Visualization

In live mode only real route geometries are drawn. The demo passenger location is fixed and synthetic paths and permissions stay isolated. Choose a point or candidate button to inspect ETA, distances, walking, waits, eligibility, access attribution, provider, score and cache information. The choice only changes the displayed details. Orange denotes the original marker with a passenger ring, green the proposal, purple other accessible points, red restricted points and gray unknown points. Blue paths show vehicle travel and dashed green paths show walks. Original and proposal labels take precedence over access colors. The panel shows the underlying access status.

Reset clears previous geometry, selection and pending requests. When Leaflet cannot load, a coordinate-only SVG preview uses the same returned features. Leaflet assets and map tiles require network access. The demo routing and recommendation pipeline does not require live provider calls. Never use the fictional geometry for navigation.

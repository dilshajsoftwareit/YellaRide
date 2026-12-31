# Internal matching API

Use the `/api/v1` prefix. All operations below require `Authorization: Bearer <MATCHING_TOKEN>`. Missing configuration disables access. One trusted Spring service controls the entire fleet. No end-user token is accepted. Spring must authorize each ride and driver before forwarding. Send an optional alphanumeric, underscore or hyphen X-Request-ID of up to 80 characters. Responses echo it or generate a new ID.

## Endpoints

|Method and suffix|Body → 200 response|
|---|---|
|POST /matching/validate-request|Booking → ride_id, status VALID or existing state and service_area_id. No writes.|
|POST /matching/drivers|Booking → ranked matches, recommended_driver, status, attempt, strategy, prediction_mode, counts and rejection totals. Reuse for ranking. No separate rank route.|
|POST /matching/{ride_id}/activate|Empty → ranking when the schedule is due. Never dispatches.|
|POST /matching/batch|`{"strategy":"hungarian","requests":[…]}` → list of ride_id and recommendation or null. 1–20 distinct new instant bookings. Preview only.|
|GET /matching/{ride_id}/status|Current attempt, state, driver, offer and expiry. Use for dispatch state, including fallback to a lower rank.|
|POST /matching/{ride_id}/dispatch|`{"attempt":0}` → current state after requesting Spring reservation and delivery.|
|POST /matching/{ride_id}/reassign|Current attempt → fresh ranked response with incremented attempt.|
|POST /matching/events|Event → current state, including on identical replay.|
|GET /matching/metrics|Worker distributions and aggregate event counts, rates, pickup distance, waiting seconds and ETA MAE.|
|GET /matching/models/health|enabled, version and ready. No training or promotion endpoints.|
|PUT or GET /drivers/{driver_id}/profile|Full Profile → synchronized profile. GET takes no body.|
|PUT or GET /drivers/{driver_id}/availability|Full Availability → current authoritative snapshot.|
|GET /drivers/{driver_id}/statistics|Acceptance, completion, utilization fractions and idle seconds.|
|POST /drivers/location|GPS → driver_id, H3 and status. Legacy is_available ignored.|
|POST /drivers/nearby|Coordinates, optional radius_km and limit → geographical list. Diagnostic only.|

## Examples

Use the live UTC commands in the [README](../../README.md). The timestamp below only illustrates the wire format.

```json
{"ride_id":"YR1001","passenger_id":"P101","pickup":{"latitude":17.6868,"longitude":83.2185},"destination":{"latitude":17.72,"longitude":83.31},"vehicle_type":"AUTO","ride_type":"INSTANT","requested_at":"2026-12-28T09:00:00Z","passengers":1,"traffic_level":"normal","limit":5,"radius_km":10}
```

IDs use 1–100 ASCII letters, digits, underscore or hyphen. Vehicle accepts BIKE, AUTO, CAR or SUV. SCHEDULED requires future scheduled_at after requested_at. Booking times require offsets. Supply both IDs and requested_at together. Legacy coordinate-only searches without IDs remain stateless. A different payload on the same ride returns 409. Replays retrieve the stored ranking with current status. Check status for the actual offer.

Example response subset for empty supply
```json
{"ride_id":"YR1001","status":"NO_DRIVER","attempt":0,"matches":[],"recommended_driver":null,"total_candidates":0,"eligible_candidates":0}
```

distance_km is geographical. road_distance_km and routing_eta_minutes come from M04. pickup_eta_minutes and legacy eta_minutes include a model residual only when model_version is populated. eta_source identifies the provider, or AT_PICKUP when the driver is already at the pickup point. ROUTED is a source quality category, not a probability. Rank one is a recommendation. total_candidates counts rows after SQL eligibility, before routing. See Swagger for complete response schemas.

Send each object separately to profile, availability and location respectively
```json
{"profile_version":1,"vehicle_type":"AUTO","vehicle_capacity":3,"is_active":true,"documents_verified":true,"duty":["INSTANT","SCHEDULED"],"accepted_rides":60,"rejected_rides":10,"completed_rides":55,"cancelled_rides":2,"online_seconds":7200,"idle_seconds":600,"active_seconds":4200}
```
```json
{"state_version":1,"state":"AVAILABLE"}
```
```json
{"driver_id":"D1","latitude":17.69,"longitude":83.22,"accuracy":5,"speed":12,"heading":90,"timestamp":"2026-12-28T09:00:00Z"}
```

Replace GPS timestamp with current UTC. Speed in km/h, heading in degrees, accuracy in meters. RESERVED and OFFERED require active_ride_id and reserved_until. BUSY requires active_ride_id. OFFLINE, AVAILABLE, SUSPENDED and PAUSED cannot carry a ride. Publish a new version after release.

```json
{"event_id":"E1","ride_id":"YR1001","driver_id":"D1","offer_id":"O1","kind":"DRIVER_ACCEPTED"}
```

DRIVER_ACCEPTED and DRIVER_REJECTED require an unexpired offer. OFFER_EXPIRED requires elapsed expiry. DRIVER_UNAVAILABLE and ASSIGNMENT_FAILED permit retry. PASSENGER_CANCELLED may omit both references. RIDE_CONFIRMED follows acceptance. PICKED_UP requires actual_pickup_minutes from the same origin time used for routing and optionally waiting_seconds. COMPLETED follows pickup. DRIVER_CANCELLED is separate. See [Spring](SPRING_BOOT_INTEGRATION.md).

Errors use JSON detail. 401 invalid service token, 404 unknown identifier, 409 conflicting state or replay, 422 invalid data or outside area, 429 local rate cap (GPS updates have their own LOCATION_RPM budget), 503 unavailable storage, authority or routing (`routing_unavailable`: drivers exist but none could be routed, nothing stored, send the same request again after Retry-After, with a capped number of retries), 504 exhausted matching budget. Retry transport failures with the identical operation key and read status first.

### Transport and replay

X-Request-ID (1–80 ASCII letters, digits, underscore or hyphen) is echoed or generated and forwarded to Spring. Replay the identical booking, including the original timezone-aware requested_at. Reuse event_id only for the same callback. 401 means internal auth failed; 409 requires status reconciliation; 422 denotes invalid input or service area; 429 requires backoff. On ambiguous reserve/dispatch failure read status then replay the same attempt. Do not switch drivers on a timeout. See [mobile boundary](SPRING_BOOT_INTEGRATION.md#mobile-boundary--proposed-contract-not-deployed) for proposed app operations.

Batch strategy accepts greedy (default), hungarian or hungarian_coverage. The latter maximizes coverage before quality and wait tie-breaking, never bypassing MIN_MATCH_SCORE. Rejections include eligibility_changed when the post-routing query no longer returns a candidate. Matching success and no-driver rates count decisions (including retries), not unique bookings; null means no decisions. Cache failures and latency samples are process-local, not fleet totals.

## Search, scoring and worker monitoring (30 December 2026)

The matching request limit still defaults to 5 and is bounded by MAX_DRIVER_CANDIDATES (20 by default). This is not the retrieval depth. One nearest-first query retrieves up to max(MATCH_SEARCH_DEPTH, MAX_DRIVER_CANDIDATES), normally 100. Each configured distance ring is evaluated in chunks of at most 20 by default. Processing stops when enough currently eligible drivers clear the score threshold, the pool is exhausted, or the time budget expires. It does not promise a global optimum across unvisited candidates. The nearby diagnostic remains separate.

To explain a result, multiply each returned components value by its active weight. Defaults: ETA 35%, distance 20%, acceptance 20%, reliability 15%, idle 10%. Idle combines 75% waiting-time priority and 25% unused capacity. Ties use pickup ETA, road distance and driver ID in order. These are ranking contributions, not causal explanations of the prediction model.

GET /api/v1/matching/metrics adds pickup.routing_mae_minutes, pickup.ml_pickups and pickup.pickup_count. Compare routing and corrected MAE on comparable traffic; the aggregate includes fallback trips. Worker counts ml_decisions and fallback_decisions count recommendation evaluations including previews, not unique bookings. Worker samples candidates_routed measure attempted candidates, not successful routes. In shared-limit mode a Redis error returns 503 rate_limiter_unavailable; retry with bounded backoff after the indicated delay.

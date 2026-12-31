# Contract for the authoritative backend

This is the implemented client contract, pending agreement and live tests with Java.

1. Spring authenticates users, checks passenger and driver ownership and sends original ride IDs and immutable UTC booking payloads to FastAPI. Only this internal service receives MATCHING_TOKEN. Publish full driver state and profile snapshots with separately increasing positive versions.
2. POST the booking to `/matching/drivers`. For scheduled rides Spring calls `/{ride_id}/activate` at or after scheduled_at. Only a recommendation can proceed to dispatch.
3. POST `/{ride_id}/dispatch` with the returned attempt. The Python client sends HTTPS POST to SPRING_URL plus `/reserve` then `/dispatch`. Both carry a separate SPRING_TOKEN bearer, a stable `Idempotency-Key` of ride:attempt:driver:operation and JSON fields ride_id, attempt, driver_id, offer_id (null on reserve) and timeout_seconds. The default per-operation HTTP timeout is 2 seconds.
4. Reserve atomically checks the live booking, driver availability, profile, GPS, conflicts and attempt. Enforce unique active holds for both ride and driver. Return 409 only for a definitive driver conflict. Return 200 with `{"offer_id":"unique_reference","expires_at":"2030-01-01T00:00:15Z"}` using actual server expiry. Replaying the key must return the same outcome. Dispatch checks expiry and cancellation and queues exactly one offer through a durable outbox. Return a 2xx response before callbacks.
5. Spring releases expired, failed, rejected or cancelled holds in its own transaction and updates availability. Deliver callbacks in order, retrying the same event_id. After RETRY_REQUIRED or NO_DRIVER call reassign with the current attempt and dispatch the new recommendation. A confirmed ride requires a separate RIDE_CONFIRMED callback. Driver cancellations after acceptance are terminal feedback here. Spring handles subsequent booking recovery.
6. After transport loss or restart read status. Replay the original booking for a pending instant attempt or activate again for a due schedule. Replay dispatch for RESERVING or RESERVED with identical attempt. Never pick another driver on ambiguous I/O. A 503 `routing_unavailable` from drivers, activate or reassign stores no result: repeat the identical call with a capped backoff. A repeated reassign resumes the interrupted attempt and does not use up another one. Reconcile stranded attempts with the Spring ledger. A callback submitted while Python awaits the dispatch response can deadlock until timeout, so deliver asynchronously.

In development use `python -m scripts.simulate_matching` and the disposable database lifecycle test. Neither connects to a phone. No broker, scheduler or production Spring implementation is bundled.

## Mobile boundary — proposed contract, not deployed

Neither React Native app nor the Java service is in this checkout. Reuse Spring's authenticated user sessions, notification delivery and subscription transport. No new broker is assumed. Never give mobile clients MATCHING_TOKEN or SPRING_TOKEN, raw alternative candidates, scores, or access to the internal routes. Spring derives account IDs from authentication and checks ride ownership and the current offer on every action. Use separate inbound and outbound service credentials. Forward a sanitized X-Request-ID for tracing, not for deduplication.

|Proposed Spring operation|Body / response and rules|
|---|---|
|Passenger POST /rides|Idempotency-Key; pickup and destination {latitude,longitude}, vehicle_type, passengers, ride_type, optional scheduled_at with offset. Spring creates ride_id, passenger_id and requested_at once. Return 202 with ride_id, revision and status.|
|Passenger GET /rides/{id} or ride.updated|Return revision, status, pickup_eta_minutes and only after confirmation the permitted driver/vehicle details. Map recommendation and reservation to SEARCHING, retries to REASSIGNING, exhaustion to NO_DRIVER.|
|Passenger POST /rides/{id}/cancel|Stable action_id and observed revision. Cancel and release in Spring, then send PASSENGER_CANCELLED.|
|Driver PUT /me/availability and POST /me/location|State preference or timestamped position, accuracy, heading and speed. Spring resolves conflicts, increments state_version and forwards the driver snapshot. GPS never releases a hold.|
|Driver offer.created / GET /me/offers/current|Target the reserved driver only. Return offer_id, ride_id, expiry, pickup, trip summary and revision. Expire by server time; do not rely on mobile timers.|
|Driver POST /me/offers/{id}/response|action_id, revision, ACCEPT or REJECT. Check ownership, expiry and active hold in one transaction; return 409 for stale responses. Replay the same action_id without re-delivery.|
|Driver GET /me/trip and POST /me/trip/events|Return current trip revision. Allow PICKED_UP, COMPLETED or permitted cancellation only in the correct state. Derive pickup minutes and passenger wait from trusted timestamps.|

Use monotonically increasing revisions per entity. Ignore duplicates; on gaps/reconnect fetch authoritative state before rendering or accepting an offer. Spring persists callbacks in its outbox, reuses event_id on retry, and publishes RIDE_CONFIRMED separately. Test offline delivery, competing accept/cancel, duplicate push, clock skew and restart on staging devices before sign-off.

```mermaid
sequenceDiagram
    participant P as "Passenger app"
    participant S as "Spring Boot"
    participant A as "FastAPI"
    participant D as "Driver app"
    P->>S: Submit ride
    S->>A: Validate and match
    A-->>S: Ranked candidates and attempt
    S->>A: Dispatch attempt
    A->>S: Reserve then dispatch with distinct stable keys
    S-->>A: Durable offer queued
    S->>D: Offer with expiry
    D->>S: Accept or reject
    S->>A: Authenticated outcome event
    alt Accepted
        S->>A: Confirm ride
        S-->>P: Confirmed driver and ETA
    else Rejected or expired
        S->>A: Reassign current attempt
        S-->>P: Reassigning or no driver
    end
```

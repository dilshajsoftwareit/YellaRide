# YellaRide matching integration contract

## Service catalog
Spring owns passenger authorization, bookings, exclusive driver holds, expiry timers and notification delivery. FastAPI owns recommendations, attempt history and matching feedback. The mobile apps talk to Spring, not directly to the internal matching API.

## API endpoints inventory
See [requests, responses and examples](../../../../../docs/driver_matching/API_DOCUMENTATION.md) and [Spring responsibilities](../../../../../docs/driver_matching/SPRING_BOOT_INTEGRATION.md). Prefix all paths with /api/v1. Send Authorization: Bearer <MATCHING_TOKEN> from the trusted backend only. Keep the separate outbound SPRING_TOKEN off mobile devices. Do not implement /demo routes in production.

## Management and observability endpoints
GET /matching/models/health: enabled does not imply ready. Check prediction_mode on an actual recommendation as well. GET /matching/metrics: compare event counts before and after, pickup MAE and worker p95. Worker samples are local to one process.

## DTOs and contracts
Publish versioned profile and availability snapshots separately and fresh GPS with UTC timestamps. Nearby is diagnostic (up to 100); recommendation uses a separate 20-candidate default. The requested radius is a ceiling, not a starting radius. Preserve the exact booking on retry. Use the attempt from the response, never infer it from the number of clicks.

## Communication patterns
FastAPI sends synchronous HTTPS reserve and dispatch calls with a two-second timeout per call. Spring must enforce uniqueness transactionally and persist idempotency keys. A reserve 409 permits trying another driver. On ambiguous delivery read status and replay the same attempt, not a new reservation. Send asynchronous callbacks after acknowledging dispatch. Reuse event_id only on identical retries. For routing_unavailable respect Retry-After and bound retries. Do not rely on an automatic Python retry worker.

## Service technology matrix
| Boundary | Technology | Test substitute |
|---|---|---|
| Booking and dispatch | Spring HTTPS JSON | Simulated authority |
| Ranking and state | FastAPI, SQLAlchemy, PostGIS | Disposable PostgreSQL |
| ETA and cache | OSRM HTTP, Redis | Monaco map or fixture routes |
| Prediction | scikit-learn | Isolated synthetic model, not production-approved |

## Service communication sequence
```mermaid
sequenceDiagram
    participant S as "Spring"
    participant A as "Matching API"
    participant D as "PostGIS"
    participant R as "OSRM"
    S->>A: Match booking
    A->>D: Find eligible drivers
    D-->>A: Nearby candidates
    A->>R: Request pickup routes
    R-->>A: Distances and durations
    A-->>S: Ranked recommendation and attempt
    S->>A: Dispatch attempt
    A->>S: Reserve then dispatch
    S-->>A: Offer and delivery acknowledgement
    A-->>S: OFFERED
    alt Rejected or expired
        S->>A: Send rejection or expiry event
        A-->>S: RETRY_REQUIRED
        S->>A: Reassign current attempt
        A-->>S: Next recommendation or no driver
    else Accepted
        S->>A: Send acceptance then confirmation
        S->>A: Send pickup then completion
        A-->>S: COMPLETED
    end
```

## Integration acceptance exercise
1. Create a fresh ride with two eligible drivers. Dispatch attempt 0 and return DRIVER_REJECTED before expiry. Verify RETRY_REQUIRED. Spring must release the hold, call reassign with attempt 0, then dispatch the returned attempt for a different driver.
2. Use the new offer and driver IDs for all following callbacks. Send DRIVER_ACCEPTED before expiry, RIDE_CONFIRMED, PICKED_UP with actual_pickup_minutes, then COMPLETED. Use distinct event IDs. Read status and verify the same ride in PostgreSQL.
3. Race two separate rides for one driver. Require only one live reservation and notification. Replay callbacks and confirm counts do not increase. Simulate a lost dispatch response and reconcile against the Spring ledger.
4. Repeat with no response: Spring submits OFFER_EXPIRED only after expiry, then runs the same retry flow. Bound retries and surface NO_DRIVER when supply is exhausted.

# Pre-integration matching API contract

This contract is for review before Spring Boot and mobile integration. It does
not perform external integration and does not prescribe a transport client.

## Common rules

- Base path: `/api/v1/matching`
- Authentication: `Authorization: Bearer <internal matching token>`.
- Optional correlation: `X-Request-ID` containing 1–80 letters, digits, `_`, or `-`.
- The service returns the correlation ID in the response `X-Request-ID` header.
- JSON validation rejects unknown fields and invalid identifiers with HTTP 422.
- Retry only `503 routing_unavailable` and transient transport failures, with
  bounded exponential backoff. Do not blindly retry `409` or `429`.
- Booking operations must carry a stable `ride_id`; repeated requests are
  idempotent and conflicting payloads return `409 ride_payload_conflict`.

## Endpoints

| Method | Path | Purpose | Expected success |
|---|---|---|---|
| POST | `/validate-request` | Validate booking and service area | `200 Validation` |
| POST | `/drivers` | Recommend eligible drivers | `200 DriverMatchingResponse` |
| GET | `/{ride_id}/status` | Read persisted matching state | `200 Status` |
| POST | `/{ride_id}/dispatch` | Send/record an offer attempt | `200 Status` |
| POST | `/{ride_id}/activate` | Activate a scheduled ride | `200 DriverMatchingResponse` |
| POST | `/{ride_id}/reassign` | Resume a failed or rejected attempt | `200 DriverMatchingResponse` |
| POST | `/events` | Consume driver lifecycle events | `200 Status` |
| GET | `/models/health` | Report approved ML inference readiness | `200 JSON` |
| GET | `/metrics` | Read matching operational metrics | `200 JSON` |
| POST | `/batch` | Preview multi-ride assignment | `200 Pair[]` |

## Error contract

| HTTP | Detail | Integration action |
|---:|---|---|
| 401 | `internal_service_required` | Fix service authentication; do not retry |
| 409 | `ride_payload_conflict`, `attempt_changed`, `retry_not_allowed`, `ride_changed`, `cancelled` | Refresh state and reconcile |
| 429 | `rate_limited` | Honor rate limit/backoff |
| 503 | `routing_unavailable` | Retry with bounded backoff |
| 503 | `rate_limiter_unavailable` | Fail closed and retry after the supplied header |
| 504 | `matching_timeout` | Retry only with the same idempotency/ride identity |

## Simulated end-to-end scenarios

The pre-integration test suite should exercise these without a Spring Boot or
mobile dependency:

1. Validate a booking, request drivers, and persist the recommendation.
2. Dispatch an offer and consume acceptance.
3. Consume rejection/expiry, exclude the failed driver, and reassign.
4. Retry the same booking and verify idempotent state is returned.
5. Request ETA and verify non-negative, source-labelled values.
6. Send duplicate/conflicting payloads and verify `409` responses.
7. Burst requests with shared Redis limits and verify `429`/`503` behavior.

The authoritative Pydantic schemas are in `app/schemas/driver_matching.py` and
the route implementations are in `app/api/driver_matching.py`.


# M04 - ETA REST API Integration

## Framework

FastAPI with Pydantic request and response validation.

## Base URL

http://127.0.0.1:8000/api/v1/eta

## Endpoints

| Method | Path | Function |
|---|---|---|
| POST | /distance | Aerial and road distance |
| POST | /calculate | General ETA |
| POST | /pickup | Pickup ETA |
| POST | /destination | Destination ETA |
| POST | /matrix | Distance and ETA matrix |
| POST | /multi-stop | Multi-stop journey ETA |

## Architecture

FastAPI Router
    -> Pydantic Validation
    -> Production ETA Factory
    -> Existing ETA Services
    -> Production Routing Adapter
    -> OSRM / ORS

## Features

- Asynchronous request processing
- Structured request and response schemas
- Provider fallback
- Optional estimated routing fallback
- Timezone-aware departure timestamps
- Calculation timeout protection
- HTTP exception handling
- Matrix request limits
- Swagger and OpenAPI documentation
- Automated REST API tests

## Initial API Limits

- Calculation timeout: 60 seconds
- Matrix pair timeout: 45 seconds
- Matrix concurrency per request: 4
- Maximum matrix pairs per request: 25
- Estimated fallback: Disabled by default

These limits are provisional and should be evaluated
during performance testing.

## HTTP Status Codes

- 200: Successful response
- 422: Invalid request
- 503: Routing or ETA unavailable
- 504: Calculation timeout

A matrix response can include failed cells even
when its HTTP status is 200.

## Estimated Fallback

Optional query parameter:

allow_estimated_fallback=true

Estimated road distances and travel durations
are approximate and must not be considered
verified road-routing results.

## Run Application

    python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload

## API Documentation

- /docs
- /redoc
- /openapi.json

## Automated Testing

    python -m pytest tests/test_eta_api.py -v

Expected test cases: 31

Record actual test and coverage results after
execution.

## Current Limitations

- Authentication and access controls are pending.
- Current road-routing profiles use car driving.
- Traffic adjustment uses configured multipliers.
- Advanced Redis route caching is not connected.
- No automatic stop reordering.
- No driver assignment.
- No guaranteed live traffic information.
- Production load testing is pending.

## Next Step

Step 108 - Performance Testing and Optimization.

# YellaRide API Gateway

Reactive Spring Cloud Gateway service for YellaRide.

## Technology baseline

- Java 21
- Spring Boot 3.5.7
- Spring Cloud 2025.0.0
- Spring Cloud Gateway Server WebFlux
- Netflix Eureka discovery
- Maven

## Package structure

```text
com.mobility.apigateway
├── ApiGatewayApplication.java
├── config
│   ├── GatewayConfiguration.java
│   └── GatewayRoutesConfig.java
└── filter
    └── RequestCorrelationFilter.java
```

Tests mirror the production packages under `src/test/java`.

## Routes

All public paths are preserved. The gateway does not strip or rewrite `/api/v1`.

| Public path | Eureka service ID |
|---|---|
| `/api/v1/users/**` | `user-profile-service` |
| `/api/v1/driver/**`, `/api/v1/drivers/**` | `driver-service` |
| `/api/v1/vehicles/**`, `/api/v1/documents/**`, `/api/v1/ownership/**`, `/api/v1/verifications/**` | `vehicle-service` |
| `/api/v1/bookings/**` | `ride-booking-service` |
| `/api/v1/trips/**` | `trip-management-service` |
| `/api/v1/fares/**` | `fare-pricing-service` |
| `/api/v1/payments/**`, `/api/v1/wallets/**` | `payment-wallet-service` |
| `/api/v1/sos/**`, `/api/v1/emergency-contacts/**` | `safety-sos-service` |
| `/api/v1/reviews/**` | `rating-review-service` |
| `/ws`, `/ws/**` | `realtime-websocket-server` (WebSocket) |

Notification, Support, and Scheduling routes are intentionally not included because they were not confirmed as implemented services.

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `SERVER_PORT` | `8080` | Gateway HTTP port |
| `EUREKA_CLIENT_SERVICEURL_DEFAULTZONE` | `http://localhost:8761/eureka/` | Eureka server |
| `YELLARIDE_ROUTES_USER_PROFILE` | `lb://user-profile-service` | Optional User Profile route destination override; use a directly reachable HTTP(S) URI for local WSL development |
| `YELLARIDE_CORS_ALLOWED_ORIGINS` | `http://localhost:3000,http://localhost:5173` | Explicit browser origins, comma-separated |
| `GATEWAY_CONNECT_TIMEOUT_MS` | `3000` | Upstream connection timeout |
| `GATEWAY_RESPONSE_TIMEOUT` | `10s` | Upstream response timeout |
| `ACTUATOR_HEALTH_DETAILS` | `when_authorized` | Health detail exposure |

Use the exact frontend origins in each environment. Do not use wildcard origins with credentials.

## Security boundary

The gateway routes requests and adds `X-Correlation-Id`. It does **not** replace downstream authentication or authorization. Downstream services must continue validating Bearer JWTs and enforcing role/resource permissions. This preserves the existing YellaRide security boundary and avoids making the gateway a single point of authorization-policy drift.

Driver KYC review and approval remain Admin-only in the Driver/Vehicle domain services. The gateway must not grant Operations document-review permissions.

## Build and run

```bash
# Build and run tests
mvn clean verify

# Run locally
mvn spring-boot:run
```

Eureka should be available at `http://localhost:8761/eureka/`, and the downstream services must register using the service IDs above.

## Important integration checks before production

This ZIP is a complete gateway baseline based on the previously confirmed YellaRide route map and version conventions. Before replacing an existing repository service, compare the actual current frontend request paths and each downstream controller mapping. In particular, confirm the document/ownership/verification path prefixes against the current Vehicle Service API.

Also validate:
- service-to-service network access and Eureka health;
- gateway and downstream timeout budgets;
- request/response size limits and upload behavior for KYC documents;
- rate limiting and abuse controls at the edge;
- centralized error response consistency;
- TLS termination, trusted proxy configuration, and production CORS origins;
- integration tests for every route and WebSocket upgrade;
- metrics, tracing, and alerting in the deployment environment.

Do not consider the service production-ready solely because Maven tests pass.

# YellaRide Driver Service

Existing Java backend source supplied for YellaRide, retained and packaged with its domain-specific implementation.

## Technology
- Java 21
- Spring Boot 3.5.7
- Maven
- PostgreSQL + Flyway
- Redis, RabbitMQ and Eureka client dependencies
- Spring Security / OAuth2 Resource Server
- Service port: 8082

## Package structure
`src/main/java/com/mobility/driverservice/` contains:
- `config/` – security and document OTP provider configuration
- `controller/` – driver registration, auth, profile, vehicle, documents, KYC, payout, availability, training and selfie endpoints
- `dto/` – request/response contracts
- `entity/` – driver, profile, availability, documents, payout, selfie and vehicle assignment entities
- `enums/` – driver, document, verification and availability states
- `exception/` – domain exceptions and global error handling
- `integration/` – User Profile client and OTP provider interfaces
- `mapper/` – entity/DTO mapping
- `repository/` – Spring Data repositories
- `service/` – domain workflows and storage/encryption services
- `util/` – utility package

Flyway migrations V1–V11 are in `src/main/resources/db/migration/`.

## Important: frontend integration boundary

The uploaded Driver App's `src/services/api/realAdapter.ts` calls APIs from several backend domains. This Driver Service implements only the driver-domain subset. It is not the entire YellaRide backend.

### Driver-domain API routes present in this service
- `GET /api/v1/driver/profile`
- `PATCH /api/v1/driver/profile`
- `PUT /api/v1/driver/vehicle`
- `GET /api/v1/driver/vehicle`
- `PUT /api/v1/driver/bank`
- `GET /api/v1/driver/bank`
- `GET /api/v1/driver/documents`
- `POST /api/v1/driver/documents` (multipart upload)
- `POST /api/v1/driver/documents/{type}/otp/send`
- `POST /api/v1/driver/documents/{type}/otp/verify`
- `POST /api/v1/driver/selfie` (multipart upload)
- `POST /api/v1/driver/kyc/submit`
- `POST /api/v1/driver/training/complete`
- `PATCH /api/v1/driver/availability`
- `GET /api/v1/driver/availability`

Additional registration routes currently use `/api/v1/drivers/...`; inspect `DriverController` and `DriverAuthController` before wiring registration/login.

### Frontend calls not implemented by this Driver Service
The current Driver App real adapter also calls:
- `/api/v1/auth/otp/send`, `/verify`, `/register`, `/refresh`, `/logout`
- ride lifecycle routes under `/api/v1/driver/rides` and `/api/v1/rides`
- wallet and rewards routes under `/api/v1/driver/...`
- safety routes under `/api/v1/safety/...`
- emergency contacts, support tickets, ride chat and notifications

These should be routed to their respective YellaRide backend services (or implemented in the relevant service). Do not point those calls at this Driver Service and assume they exist.

The separate KYC adapter (`src/services/kyc/realKycAdapter.ts`) calls `/kyc/...` routes. These are not all represented by the Driver Service's `/api/v1/driver/kyc` controller; configure that adapter to the dedicated KYC provider/service or implement a deliberate gateway mapping.

## Security and sensitive files
- The ZIP intentionally excludes `.env`, the JWT PKCS#12 keystore, local uploaded driver documents, logs and Maven `target/`.
- Never commit real credentials, encryption keys, private documents or keystores.
- `PAYOUT_ENCRYPTION_KEY` must be configured. Keep the same key for the same database; changing or losing it can make already encrypted payout values unreadable.
- Configure `DRIVER_JWT_KEYSTORE`, `DRIVER_JWT_KEYSTORE_PASSWORD`, `PAYOUT_ENCRYPTION_KEY`, `DB_PASSWORD` and `INTERNAL_SERVICE_API_KEY` using your secure local environment.
- `X-User-Id` is only safe when set by a trusted authenticated gateway that strips any client-supplied copy. Do not trust arbitrary client-provided identity headers.
- The document OTP fallback provider is not a production SMS integration. Configure an authorized provider before production use.
- Local document storage must be persistent and private in deployment.

## Database caution
The service uses Flyway and Hibernate `ddl-auto: validate`. Back up the database before applying migrations. Do not delete Flyway history or reset a shared database to force migrations through. Inspect `flyway_schema_history` and the actual schema first if the database already contains some migrations.

## Configure and run in WSL

From the service directory:
```bash
java -version
mvn -version
```

Set the required environment variables in the shell or IDE Run Configuration. Example (replace every value with your actual local configuration):
```bash
export SERVER_PORT=8082
export DB_URL=jdbc:postgresql://localhost:5432/mobility_platform
export DB_USERNAME=mobility
export DB_PASSWORD='YOUR_DB_PASSWORD'
export DRIVER_JWT_KEYSTORE='/absolute/path/to/driver-jwt.p12'
export DRIVER_JWT_KEYSTORE_PASSWORD='YOUR_KEYSTORE_PASSWORD'
export PAYOUT_ENCRYPTION_KEY='YOUR_EXISTING_BASE64_ENCRYPTION_KEY'
export INTERNAL_SERVICE_API_KEY='YOUR_INTERNAL_SERVICE_KEY'
```

Optional infrastructure variables:
```bash
export REDIS_HOST=localhost
export REDIS_PORT=6379
export REDIS_PASSWORD=''
export RABBITMQ_HOST=localhost
export RABBITMQ_PORT=5672
export RABBITMQ_USER=mobility
export RABBITMQ_PASSWORD='YOUR_RABBITMQ_PASSWORD'
export EUREKA_CLIENT_SERVICEURL_DEFAULTZONE=http://localhost:8761/eureka/
export USER_PROFILE_BASE_URL=http://localhost:8083
export DRIVER_DOCUMENT_STORAGE='/absolute/path/to/private-driver-documents'
```

Then:
```bash
mvn clean compile
mvn test
mvn spring-boot:run
```

Health endpoint:
```bash
curl http://localhost:8082/actuator/health
```

The supplied source archive contained no `src/test` Java test classes. A successful compile is not equivalent to end-to-end API verification. Validate each endpoint with Bruno/Postman and your actual database/infrastructure before frontend integration.

## Frontend base URL
Set `EXPO_PUBLIC_API_URL` in the Driver App to the reachable API host, for example:
- Android emulator: `http://10.0.2.2:8082`
- Physical Android device: `http://<YOUR-LAN-IP>:8082`
- iOS simulator: `http://localhost:8082`
- Expo web: use a host reachable from the browser

For a physical device, ensure the computer and phone share a network and the service binds to a reachable interface. For production, route through the API Gateway over HTTPS.

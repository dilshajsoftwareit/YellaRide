# YellaRide Driver Service

This is the Driver Service source project prepared from the supplied `driver-service(1).zip`.

## Included corrections

- Corrected `DriverService` personal-details repository call to `findByDriver_Id(...)`.
- Added the missing `DriverPayoutDetailsRepository`.
- Added the missing `DriverPayoutDetailsService` used by `DriverPayoutController`.
- Replaced the unavailable `HttpHeaders.X_CONTENT_TYPE_OPTIONS` constant with the literal `X-Content-Type-Options` header.
- Renamed the driver-training Flyway migration to `V11__add_driver_training_fields.sql` so Flyway can discover it.
- Made `DriverMapper.updateEntity` safe when the optional licence number is omitted.
- Added `.env.example` with the environment variables required by `application.yml`.

## Requirements

- Java 21
- Maven 3.9+
- PostgreSQL
- Redis and RabbitMQ if the corresponding integrations are enabled in your environment
- Eureka server if service registration is required in your environment

## Import into STS

1. Extract this ZIP to a new folder.
2. In STS select **File -> Import -> Maven -> Existing Maven Projects**.
3. Browse to the extracted `driver-service` folder.
4. Select its `pom.xml` and finish the import.
5. Right-click the project -> **Maven -> Update Project**; select **Force Update of Snapshots/Releases**.
6. Use **Project -> Clean**.

Import this extracted project as a separate project first. Do not overwrite your current working folder until you have compared the files and confirmed the new project builds.

## Configure local environment

Copy `.env.example` values into your shell or run configuration. The application requires `PAYOUT_ENCRYPTION_KEY` at startup.

Generate a 32-byte Base64 key:

```bash
openssl rand -base64 32
```

Use the same key for subsequent runs against the same database. Losing/changing this key makes existing encrypted payout values unreadable. Never commit the real key or database credentials.

Set your actual PostgreSQL, Redis and RabbitMQ credentials. Ensure the `mobility_platform` database exists and that the configured user has the required privileges.

## Build

From the `driver-service` directory:

```bash
mvn clean compile
```

Then:

```bash
mvn test
```

The supplied source did not contain automated test classes, so `mvn test` will currently primarily verify test-phase compilation and Maven lifecycle success; it is not a substitute for API integration tests.

## Database migration caution

The project uses Flyway and Hibernate `ddl-auto: validate`. Back up your database before applying migrations. The V11 migration filename has been corrected so Flyway can discover it. If a database has already recorded V11 or has been manually modified, inspect `flyway_schema_history` and the actual `drivers` table before running the application. Do not delete Flyway history or reset a shared database to make the migration pass.

## Important integration/security notes

- `DocumentOtpProviderConfiguration` includes a fallback OTP provider that is not a production OTP integration. Configure an authorized provider before relying on document OTP verification.
- Driver endpoints use `X-User-Id`; in a deployed environment this header must be injected by a trusted authenticated gateway after removing any client-supplied version. Do not trust arbitrary client headers for identity.
- Payout details are encrypted at rest and masked in responses. The `verified` flag is reset when details change; a real bank/UPI ownership verification workflow is still required before marking payout details verified.
- Document storage is configured as a local directory by default. Use persistent private storage in deployment and ensure uploaded files are not publicly exposed.

## Verification status

The source corrections above were made against the supplied ZIP. A Maven build was not run in the preparation environment because Maven is not installed there. Run `mvn clean compile` in your STS terminal/Ubuntu environment and resolve any environment-specific or remaining compiler errors before API testing.

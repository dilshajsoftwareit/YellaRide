# YellaRide Vehicle Service

A starter Spring Boot microservice for vehicle registration and basic vehicle management.

## Technology
- Java 17
- Spring Boot 3.5.7
- Spring Web, Spring Data JPA, Bean Validation
- PostgreSQL
- Flyway
- Maven

## Import into Spring Tool Suite (STS)
1. Extract this ZIP file.
2. Open STS.
3. Select **File → Import → Maven → Existing Maven Projects**.
4. Browse to the extracted `yellaride-vehicle-service` folder.
5. Select the `pom.xml` and click **Finish**.
6. Wait for Maven dependencies to download.

## Database configuration
This starter uses the existing YellaRide PostgreSQL database by default:
- Database: `mobility_platform`
- Username: `mobility`
- Password default: `mobility` (override this for your local environment)
- Port: `5432`

Set environment variables if your local credentials differ:
- `DB_URL`
- `DB_USERNAME`
- `DB_PASSWORD`

Flyway creates the `vehicles` table on application startup. The application uses
`ddl-auto: validate`; do not switch to `create` or `update` when using Flyway.

The database user needs permission to create the table and index. PostgreSQL's
`gen_random_uuid()` is available in supported modern PostgreSQL versions.

## Run
From the project folder:

```bash
mvn clean install
mvn spring-boot:run
```

Service URL: `http://localhost:8083`

Health check: `http://localhost:8083/actuator/health`

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/v1/vehicles` | Register a vehicle |
| GET | `/api/v1/vehicles` | List all vehicles |
| GET | `/api/v1/vehicles/{id}` | Get vehicle by ID |
| GET | `/api/v1/vehicles/driver/{driverId}` | List vehicles for a driver |
| PATCH | `/api/v1/vehicles/{id}/status?status=ACTIVE` | Update vehicle status |

### Sample registration request

```json
{
  "driverId": "7d7a3a42-88f7-4e3c-a83d-8cc5c6c62d11",
  "type": "BIKE",
  "registrationNumber": "AP 31 AB 1234",
  "make": "Honda",
  "model": "Activa",
  "year": 2024,
  "fuel": "PETROL",
  "colour": "Black",
  "ownership": "OWN",
  "ownerMobile": null,
  "ownerConsentVerified": false,
  "declarationAcceptedAt": "2026-12-02T10:30:00+05:30"
}
```

## Architecture and service boundary
Package root: `com.mobility.vehicleservice`

- `controller`: REST endpoints
- `service`: business logic
- `repository`: Spring Data JPA
- `entity`: persistence model
- `dto`: request and response objects
- `mapper`: entity/DTO conversion
- `enums`: vehicle categories and statuses
- `exception`: API exception handling

Vehicle Service owns vehicle records. `driverId` is stored as a UUID reference only;
there is deliberately no cross-service database foreign key or dependency on the
Driver Service database. Driver existence validation can be added later through a
service-to-service API or event contract.

This is a basic starter. Vehicle documents, RC/DL verification-provider integrations,
verification history, authentication/authorization, Eureka registration, and
automated tests for each API are not included yet.

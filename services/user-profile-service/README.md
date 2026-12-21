# YellaRide User Profile Service

Java 21 / Spring Boot 3.5.7 service for passenger user identity/profile data. Package root:
`com.mobility.userprofileservice`

## Included modules
- User registration and user profile update/read
- Passenger profile read/update
- User address create/list/update/delete
- User preferences read/update
- PostgreSQL persistence and Flyway schema migration
- DTO validation, consistent API errors, CORS and Actuator health
- OTP authentication is intentionally separate: registration creates `phoneVerified=false`; this service does not send or verify OTPs.

## Run locally
Prerequisites: JDK 21, Maven 3.9+, PostgreSQL 15/16.

Create database/user (or use your existing `mobility` database):
```sql
CREATE USER mobility WITH PASSWORD 'mobility';
CREATE DATABASE mobility OWNER mobility;
```
If they already exist, make sure the password in `DB_PASSWORD` matches the actual PostgreSQL role password. The prior YellaRide runtime log showed `password authentication failed for user "mobility"`; a Maven compile alone does not validate DB connectivity.

Set environment variables if needed:
```bash
export DB_URL=jdbc:postgresql://localhost:5432/mobility
export DB_USERNAME=mobility
export DB_PASSWORD=your_actual_password
mvn clean spring-boot:run
```
Service: `http://localhost:8083`; health: `GET /actuator/health`.
Alternative: `docker compose up --build`.

## API base URL
`http://localhost:8083/api/v1/users`

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/register` | Create user, passenger profile and default preferences |
| GET | `/{userId}` | Get user |
| GET | `/by-phone/{phoneNumber}` | Find user by registered phone |
| PUT | `/{userId}` | Update full name/email (phone is immutable) |
| GET | `/{userId}/passenger-profile` | Get passenger profile |
| PUT | `/{userId}/passenger-profile` | Update passenger profile |
| POST | `/{userId}/addresses` | Add address |
| GET | `/{userId}/addresses` | List addresses |
| PUT | `/{userId}/addresses/{addressId}` | Update address |
| DELETE | `/{userId}/addresses/{addressId}` | Delete address |
| GET | `/{userId}/preferences` | Get preferences |
| PUT | `/{userId}/preferences` | Update preferences |

## Example requests

Register:
```http
POST /api/v1/users/register
Content-Type: application/json
```
```json
{
  "fullName": "Test Passenger",
  "email": "passenger@example.com",
  "phoneNumber": "+919876543210"
}
```
The response includes `id`; retain it for the subsequent passenger-profile, address and preference calls. Email is optional. Phone number is unique. `phoneVerified` is false until your separate OTP/auth flow verifies it.

Update basic profile:
```json
{"fullName":"Updated Passenger","email":"updated@example.com"}
```

Update passenger profile:
```json
{"profilePhotoUrl":"https://cdn.example.com/profile.jpg","dateOfBirth":"2001-05-12","gender":"Prefer not to say"}
```

Add address:
```json
{
  "addressType":"HOME",
  "addressLine1":"Door 12, Sample Street",
  "addressLine2":"Near Main Road",
  "landmark":"City Park",
  "city":"Visakhapatnam",
  "state":"Andhra Pradesh",
  "postalCode":"530001",
  "country":"India",
  "latitude":17.6868,
  "longitude":83.2185
}
```

Update preferences:
```json
{
  "preferredLanguage":"en",
  "pushNotificationsEnabled":true,
  "emailNotificationsEnabled":false,
  "smsNotificationsEnabled":true
}
```

## Frontend integration (Axios)
```javascript
import axios from "axios";
export const userProfileApi = axios.create({
  baseURL: "http://<YOUR-DEV-MACHINE-LAN-IP>:8083/api/v1",
  headers: { "Content-Type": "application/json" }
});
export const registerPassenger = (payload) =>
  userProfileApi.post("/users/register", payload);
export const getUser = (userId) => userProfileApi.get(`/users/${userId}`);
export const updateUser = (userId, payload) =>
  userProfileApi.put(`/users/${userId}`, payload);
export const getPassengerProfile = (userId) =>
  userProfileApi.get(`/users/${userId}/passenger-profile`);
export const updatePassengerProfile = (userId, payload) =>
  userProfileApi.put(`/users/${userId}/passenger-profile`, payload);
export const getAddresses = (userId) => userProfileApi.get(`/users/${userId}/addresses`);
export const addAddress = (userId, payload) =>
  userProfileApi.post(`/users/${userId}/addresses`, payload);
export const getPreferences = (userId) =>
  userProfileApi.get(`/users/${userId}/preferences`);
```
For a physical Android device, replace localhost with your computer's LAN IP and ensure both devices share the network. For Android emulator use `10.0.2.2`; for iOS simulator use `localhost`. For Expo web use the browser-accessible host. Configure the matching origin in `CORS_ALLOWED_ORIGINS`.

## API error shape
```json
{
  "timestamp": "2026-12-17T10:00:00Z",
  "status": 400,
  "error": "Bad Request",
  "message": "Validation failed",
  "path": "/api/v1/users/register",
  "validationErrors": {"fullName":"must not be blank"}
}
```

## Important integration boundaries
- This service is deliberately OTP-provider agnostic. Connect the existing MSG91 OTP/auth workflow separately; do not put MSG91 secrets in the app.
- No JWT filter is included here. The existing architecture assigns authentication/token validation to the API Gateway/auth layer. Until that is connected, these endpoints are directly reachable on the service port; do not expose this service publicly.
- This package provides the 12 documented user/profile operations represented in the prior UserService implementation notes. Confirm exact URL naming against your frontend API calls before merging if your current frontend uses a different route convention.

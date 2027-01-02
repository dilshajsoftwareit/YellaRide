# YellaRide Passenger App API endpoints

## Passenger requests

Prefix each path with the HTTPS origin in `EXPO_PUBLIC_PROFILE_API_URL`. Use JSON. All seven requests under `/users/me` send `Authorization: Bearer <accessToken>` and `X-Expected-Account: <accountId>`. For SMS login, the account ID is the 10-digit phone number.

| Method | Path | Request body | Result |
|---|---|---|---|
| POST | `/auth/otp/send` | contact | Sends SMS and returns success |
| POST | `/auth/otp/verify` | contact, otp | Returns success and accessToken on approval |
| GET | `/users/me` | None | Profile or 404 for a new user |
| POST | `/users/me` | Profile fields including name | Creates profile |
| PUT | `/users/me` | Changed profile fields | Updates profile |
| GET | `/users/me/rewards` | None | Reward progress |
| POST | `/users/me/rewards/sync` | rideId | Returns confirmed, with HTTP 202 when pending |
| GET | `/users/me/reward-wallet` | None | Balance and transactions |
| POST | `/users/me/reward-wallet/pay` | rideId, amount | Debits rewards and returns ok and balance |

Use strings for contact and the six-digit otp. Amount is a positive integer in rupees.
Profile fields are name, email, gender, photo, dob, addressLine, area, city and pincode. Use null to clear email. The server derives the phone number from the session. Changing a previously saved gender requires support.

See [Postman examples](Passenger.postman_collection.json) and the clients in [auth.ts](src/services/auth.ts), [userProfile.ts](src/services/userProfile.ts) and [rewards.ts](src/services/rewards.ts).

## Privileged routes in the bundled server

| Method | Path | Caller |
|---|---|---|
| PUT | `/support/profiles/:id` | Support or admin correcting name or gender |
| POST | `/internal/reward-rides` | Ride service reporting a completed ride |

See [server handlers](server/profileApi.mjs) and [integration notes](server/README.md).

## Development only

When the backend URL is absent in development and Metro is available, the app uses the Metro origin and an `X-Demo-Account` UUID for these [demo routes](server/demoRewards.mjs).

| Method | Path | Body |
|---|---|---|
| GET | `/__yellaride-demo/rewards` | None |
| POST | `/__yellaride-demo/rewards/sync` | rideId, completedAt |
| GET | `/__yellaride-demo/reward-wallet` | None |
| POST | `/__yellaride-demo/reward-wallet/pay` | rideId, amount |

## External services

- The [SMS server](server/smsOtp.mjs) sends POST requests to `https://verify.twilio.com/v2/Services/{serviceSid}/Verifications` and `https://verify.twilio.com/v2/Services/{serviceSid}/VerificationCheck`.
- The [map](src/components/maps/AppMap.tsx) loads tiles with GET `https://tile.openstreetmap.org/{z}/{x}/{y}.png`.
- Google Maps and WhatsApp URLs open sharing or location links. They are outside the passenger backend.

The passenger source has no active booking, driver matching, live tracking, parcel or chat API routes. WebSocket examples in comments describe future work.

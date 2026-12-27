# Profile API

Use Node 24 and run `node --test server/check-profile.mjs` from Passenger_App for the loopback HTTP test.

Mount the server returned by `profileApi(new DatabaseSync(databasePath), authenticate)` behind HTTPS. Use a persistent SQLite file. The injected authenticate function must validate the bearer token against trusted, unexpired server sessions and return { userId, role } or null. The userId must match the stable account ID used by loginAs. Never use the test session map in deployment.

POST /users/me creates a profile. GET /users/me reads it. PUT /users/me updates editable fields and accepts a first gender. PUT /support/profiles/:id accepts identity corrections only from support or admin sessions.

## SMS login

Set EXPO_PUBLIC_PROFILE_API_URL to the deployed HTTPS origin without a trailing slash and rebuild the app. Provision existing accounts using the ten-digit national phone number as the profile ID. Only debug builds with no configured origin use the local demo. Release login fails closed without the origin.

Configure a six-digit [Twilio Verify service](https://www.twilio.com/docs/verify/api/verification) for SMS to India. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_VERIFY_SERVICE_SID in the server environment only. Configure provider spending limits and abuse controls before exposing the endpoints. Do not log request bodies or authorization headers.

POST /auth/otp/send accepts JSON with contact. POST /auth/otp/verify accepts contact and otp. The server rejects the demo code even if the provider happens to issue it. Approved checks issue a 30-day passenger session. The server stores only the token digest. The client uses Expo SecureStore before loading the profile. The injected authenticate function is optional for deployments using only SMS passenger sessions. Support and service access still require a trusted authenticator.

Run node --test server/check-sms-otp.mjs for the loopback and mocked provider tests. These tests never deliver SMS.

## 28-Day Reward

Run `node --test server/check-profile.mjs server/check-rewards.mjs` with Node 24. The API creates the reward tables in the existing SQLite database. Use a persistent database and the authenticated HTTPS origin described above. No additional client secret is needed.

The ride backend must call `POST /internal/reward-rides` after a final ride completion, using a server-only bearer session with role `ride-service`. Restrict this path to the internal network. The following example shows the event shape.

```json
{"userId":"stable-passenger-id","rideId":"unique-ride-id","status":"completed","completedAt":1767205800000}
```

Use the same stable account ID as the session. Send the actual completion timestamp in Unix milliseconds. Deliver final events in completion order per account, retrying failures with the same globally unique ride ID. Only completed rides count. A co-located ride service can instead use `rewardStore(db).recordRide(event)` after committing the completion. Never issue the service role to a passenger. The local demo's ride history is not a trusted event source.

Begin the feed at rollout. Historical on-device streaks and claim flags stay untouched and are not imported. Resolve outstanding legacy offers separately before enabling the replacement. For verified historical imports, replay in ascending order before enabling rewards.

* `GET /users/me/rewards` returns the current cycle's weekly day states, credit IDs, total days completed, amount earned, expiry date and time until the next India midnight. Home and Reward Progress use the same response.
* Count one distinct completed ride day in Asia/Kolkata. A gap of one full calendar day clears only the partial seven-day run. The next ride resumes at the first dot of that week. Seven consecutive dates credit INR 25 once, in the ride transaction. Finished weeks stay complete. Home and the calendar refresh on focus, foreground, sync and India midnight.
* After the fourth completed week, the balance can be spent through the end of the next seven India calendar days. The next wallet read, payment, progress read or new ride applies any remaining expiry once before funds can be spent. No expiry runs while Week 4 is incomplete. The next qualifying ride after expiry starts a new cycle.
* `POST /users/me/rewards/sync` accepts a ride ID from the signed-in app. Supply an optional fourth argument to `profileApi(db, authenticate, clock, lookupRide)` that looks up the authoritative ride by account and ID and returns the same event fields as the internal endpoint. Without a lookup, sync confirms only events already delivered by the trusted feed. The app never supplies production status, amount or completion time. Pending IDs are retried on focus. Historical phone records are never automatically imported.
* `GET /users/me/reward-wallet` returns the server balance and entries for the reward portion of the wallet.
* `POST /users/me/reward-wallet/pay` accepts a ride ID and positive integer rupee amount to debit this account's reward funds. Replays of the same payment are idempotent. The app continues to use its existing demo funds first. This debit is not proof of a settled fare. A production ride backend must verify the fare and payment before marking a ride paid.

### Development rides

Restart Metro so the new middleware is loaded. With no profile API origin, native development builds running from Metro use an isolated SQLite database in .expo/demo-rewards.sqlite. It accepts simulated completions for test funds only. The demo account key is a random ID scoped to the device account. No profile data or production credentials are sent to Metro. Run a trusted local development network only. Use Node 24. No existing phone history is scanned or backfilled.

Standalone builds do not include Metro. Set EXPO_PUBLIC_PROFILE_API_URL to the HTTPS profile service and provision real sign-in and verified completion events for deployed rewards. Review existing cycles and obtain approval before applying the new policy to a live database. The test database and synthetic rides must never be imported to production.

## Verified profile phones

For phone-based account IDs the API repairs stored profile phones on startup. For opaque IDs, authenticate(token) must supply verifiedPhone from the OTP login record. Those accounts are repaired on authenticated profile reads and saves. Client POST and PUT payloads must omit phone. Profile phones use +91 followed by ten national digits.

# Profile API

Use Node 24 and run `node --test server/check-profile.mjs` from Passenger_App for the loopback HTTP test.

Mount the server returned by `profileApi(new DatabaseSync(databasePath), authenticate)` behind HTTPS. Use a persistent SQLite file. The injected authenticate function must validate the bearer token against trusted, unexpired server sessions and return { userId, role } or null. The userId must match the stable account ID used by loginAs. Never use the test session map in deployment.

POST /users/me creates a profile. GET /users/me reads it. PUT /users/me updates editable fields and accepts a first gender. PUT /support/profiles/:id accepts identity corrections only from support or admin sessions.

Before enabling the client, provision existing profiles, replace demo OTP with trusted session issuance and store its accessToken in Expo SecureStore before loginAs. Set EXPO_PUBLIC_PROFILE_API_URL to the HTTPS origin without a trailing slash. Without this setting the demo stays on local storage. Configured requests fail closed without a token. Local photo URIs remain device-specific.

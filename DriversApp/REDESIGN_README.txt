YELLARIDE DRIVER — NAVY / YELLOW / WHITE
Source replacement package

INSTALLATION
1. Back up DriversApp/src or commit the existing branch.
2. Extract this archive. Copy the entire src directory into DriversApp, replacing the previous src.
3. Keep the original package.json, app.json, eas.json, node_modules, and root assets directory.
4. Run npm run typecheck, npm run lint, npm test, then npx expo start --clear.
5. Test on your Android device before producing a new APK.

WHAT CHANGED
- Dedicated native splash, welcome, login and OTP screens with editable/native text, real TextInput/OTPInput, buttons and state.
- Two generated photographic backgrounds (no phone frames, UI screenshots, fake form inputs or screenshot panels).
- Navy, white and yellow theme, flat cards, restrained animation, consistent primary buttons.
- Full-screen home map and Go Online/Offline actions. Three visible tabs: Home, Rides, Account.
- Existing internal Scheduled and Earnings navigation targets remain for compatibility; accessible via Rides and Account.
- Single home map for active ride route and ride requests. Ride lifecycle is rendered in contextual panels with no map embedded in each ride stage.
- Account demo entry points, active ride map recenter and demo controls; real location and route handling retained.
- Existing login OTP delivery/verification, lockout, resend, ride state management and payment logic retained.
- OTP verification now requires an explicit Continue tap rather than auto-submitting the sixth digit.
- Post-payment queued ride navigation test expectation updated to retain a Home map route beneath promoted ride.
- No new npm package dependencies.

VERIFY ON A REAL DEVICE
- Welcome screens, language switch, login/signup, phone picker, OTP verification, invalid OTP, retry/lockout and keyboard on small devices.
- Map tiles with network access, location permission, go-online checklist, reset to location, available rides.
- Simulated and real ride request, accept/decline, pickup, no-show, verify, active trip, payment, completion and queued ride promotion.
- Ride overlay positioning, scrolling, SOS, route recenter, demo drive, map continuity; hardware Back.
- Ride history, schedule, wallet, settings, KYC and other existing screens in light/dark mode.

VALIDATION
ZIP integrity, image file signatures, and local relative imports in changed sources checked.
The supplied archive is src-only, without package.json, dependencies, root fonts or Expo project configuration.
A full TypeScript build, lint, Jest suite and Android runtime/device UI checks were not possible in this environment.
The original project-root font files must remain in place.

ONBOARDING / SAFETY / REWARDS UPDATE
- Boot loader hydrates the session; the following interactive branded splash is page one of a swipeable intro carousel. Swipe either way, use dots, Back, Continue or Skip.
- New drivers: splash -> intro -> Login / Signup -> OTP -> permissions -> identity KYC -> vehicle details, RC and photos -> selfie -> submit and await approval -> activate -> four-page driver training -> Home.
- Previously approved, trained returning drivers resume Home. The pre-approved and trained demo login also resumes Home; use a new mock signup to exercise the complete first-time flow. Mock approval is available only in existing demo mode, not as a real verification override.
- Root navigation now excludes Main and ride overlay routes until authenticated, KYC approved/activated and training completion is confirmed. Training no longer runs before KYC submission. A failed training save does not unlock Home.
- Every My Documents row offers renew/re-upload. Identity submission is a combined Aadhaar/PAN/DL operation in the current API; replacing any of those requires checking the whole identity bundle and picking fresh images for the selected document. Vehicle, RC and vehicle photos use their existing verification screens.
- Native branded Home, Rewards & Streaks and Safety Centre layouts. Real state drives online status, streaks, calendar and reward balance. Nearby rides replaces a speculative demand heatmap because no demand API was supplied. Safety centre shares the current stored location; it does not present this as continuous tracking. Existing SOS opens an explicit two-second hold control.
- Added driver entry gate regression test source (not executed here).
- Device QA: create a new demo driver, finish identity/vehicle/selfie and review; approve through the existing mock review action, activate, finish training, restart and check Home. Retry incomplete training and verify that Home remains inaccessible. Re-upload a selected identity document, check required new images, review result. Test map zoom/recenter, Safety Centre contacts/report/SOS and Rewards month navigation.

LATEST UI / WALLET / RIDE COMPLETION UPDATE
- Native blue and yellow onboarding progress headers, gold intro and training actions, simplified training lesson cards. Authentication, KYC and completion gates retained.
- Home retains three tabs and map with clearer gold Go Online control. Pickup panel no longer displays individual or shared payout price.
- Safety Centre keeps only SOS, support, trusted contacts with loaded count, location sharing and reporting. Safety status/on-road tips removed from this page; onboarding training remains intact. SOS still uses the existing two-second hold screen.
- On trip completion, Home unmounts its map, and the ride overlay expands to full screen. Trip summary -> cash/UPI QR or wallet settlement -> paid receipt -> star rating (or skip) -> centralized post-payment navigation. Queued rides are no longer auto-advanced while the receipt is open, so feedback cannot be skipped by a background timer. A valid queued ride resumes with its map after the driver finishes or skips feedback. Scheduled ride prompts retain their existing navigation behavior.
- Feedback is driver-to-passenger, 1–5 stars, saved via the existing rate-rider API. It preserves the paid ride until settlement and queues the rating offline using the existing offline queue. Existing API and prototype wallet backend behavior otherwise unchanged.
- Wallet Home now opens the withdrawal form directly: current available balance, history, payout selection, amount, fee/ETA/remaining balance and withdrawal action. Management holds existing UPI/bank methods, verification and PIN settings. Transaction flow uses existing PIN/OTP authentication and withdrawal status/receipt/history. Previous wallet activity/dues dashboard is available via a secondary link.
- Integration-test source updated to assert that feedback preserves the paid active ride until settlement. No new packages. No device or TypeScript build available in this source-only workspace.
- QA: complete a solo cash ride, UPI QR ride and shared ride; check full-screen receipt/feedback and return to map. Test 1–5 star submission, skip, offline rating, backend failure and queued-ride promotion. Verify trusted contact count after add/delete and return. Test wallet amount validation, payout switching, PIN setup, authentication, tracker and receipt. Test onboarding on a new mock signup.

LATEST NAV / RIDE / PAYMENT PREMIUM UPDATE
- Unified royal blue, navy, white, gold default theme. Optional existing dark-mode preference retained. Ride tab uses car icon. Demo/live car marker uses a more detailed top-down sedan design.
- Incoming request expiry derives from queue deadline; acceptance checks deadline/GPS toggle/network. No fabricated fuel or pickup-distance values; route distance and ETA are available once the live route service provides estimates. Trip duration is not invented when unavailable.
- Pickup and active-trip map occupy more screen height. Arrival and completion swipes require reaching the confirmation threshold, not a short fling. Alternative arrival action asks for deliberate confirmation. Cancellation uses five reasons, selection, optional other text and explicit red confirmation with compact sheet and generic consequence text; actual fees must be returned by backend.
- Chat is full-screen, keyboard aware, autoscrolls and hides quick replies during typing. Emoji picker and contextual replies included. Attachment control informs the driver that upload service is unavailable; no fake upload. Safe-driving notice retained.
- Verification displays ride/passenger details, PIN/QR choices, and confirms only if backend returns STARTED. Existing API combines verify-and-start, so success screen says passenger verified and ride started, then Continue to active trip. A truly separate Verify then Start call needs a backend endpoint. Demo QR is restricted to mock backend. Shared production verification requires a server API and is deliberately blocked rather than trusting local data.
- Active trip omits payment/fare. Share Trip, call/chat retained. Completion displays actual ride fare breakdown, passenger fare vs net earnings and journey details.
- Payment: provider order reused and persisted; mock UPI is labelled demo and never intended for real collection. Polling does not automatically mark ride UPI paid; demo success explicitly simulated; failed/expired QR retry. Cash confirmation is separate. Backend must report completed before receipt. Production wallet/payment gateway is unconfigured in this source, so live UPI and withdrawal are blocked, and an illustrative wallet ledger is not posted for real ride receipts. Shared online payment is demo-only until backend support. No new production endpoint invented.
- Wallet withdrawal/payout management UI checks actual approved/trained driver and wallet KYC status. Training completion refreshes mock wallet KYC/PAN flags. Real withdrawals require configured gateway.
- Feedback and map restoration from prior release retained. Receipt remains full screen, then optional star feedback, then normal Home/next ride map.
- Added payment idempotency/source checks to existing test source. Run typecheck, lint, Jest and Expo Android QA on full project before release. Validate expiry, retry, actual backend verification errors, cash, mock UPI, wallet KYC and queue promotion.

ACCOUNT / KEYBOARD / RIDE ARTWORK HOTFIX (20 Dec 2026)
- Account shows five collapsed, accessible category cards, one expanded at a time. All existing options retained, Bank details grouped under Earnings & Payments, delete account under Legal & About with original confirmation, and trusted contacts count is live.
- Ride history, scheduled ride and online ride empty cards use the bundled realistic coastal-city vehicle image rather than a dashed route illustration. Other empty states use relevant icons without fake routes. Yellow primary actions. No remote image dependency.
- Scheduled rides has a back action to Ride history; demo timeline controls are collapsed by default and stay demo-gated. Driver training supports left/right swipe in addition to Next/Back; existing KYC and training completion gate remains.
- Corrects React Native ScrollView ref typing in Welcome and Chat. LiveNavMap demo state is updated from actual WebView events rather than synchronous setState inside its effect. Home demo signal is explicitly gated.
- Bottom sheets shrink their scrolling region and keep a fixed OTP/PIN verification footer above the keyboard; Android relies on native modal resize and iOS uses KeyboardAvoidingView. Verify on actual devices, including with larger fonts. Demo OTP display is explicitly demo-gated.
- This ZIP builds on the latest available source-only release, not a copy of newer local changes on your PC. The earlier screenshot's separate demand card is absent from this release; Home remains map-first and the marker follows the registered vehicle type. A floating gear not implemented in the supplied src cannot be changed here; if it persists in the APK, inspect root app configuration or device overlays.
- Static source checks and ZIP integrity verified; full npm typecheck, lint, Jest and Android runtime checks need the original project and dependencies. Do not overwrite app.json, package.json, lockfiles, environment files or root assets.

LANGUAGE CONSISTENCY UPDATE
- Adds Hindi and Telugu resources for 510 app copy entries, reusing existing translations for other static labels. Updates visible app-authored copy across login, OTP, account groups, training, Home, wallet, KYC, ride requests, passenger verification, trip completion, safety, rewards and other screens. Existing English remains the default.
- Locale changes subscribe through react-i18next; selected local language is respected across login and profile updates instead of being silently replaced by an English server default.
- Keeps internal API enums, cancellation identifiers, routes and wallet actions unchanged. Names, place addresses, registration numbers, messages, OTPs, QR data and payment codes are not translated. Some backend-generated errors/data, map labels, developer-only diagnostics and less common dynamic copy may still require localization.
- Localization resources checked for exact key parity and invalid static lookups. Added uiTranslationResources.test.ts for regression checks (not executed because archive has no project dependencies). Hindi/Telugu wording and text layout still require native-speaker and Android QA.
- QA: change languages in onboarding and in Account > Preferences > Settings; confirm login retains locale; open each category, incoming ride, pickup/verification, completed/payment/feedback, wallet PIN and safety; switch back to English; restart and check stored language. Run npm run typecheck, npm run lint, npm test.

BUG AUDIT / STABILITY UPDATE
- Source baseline: YellaRide_Multilingual_UI_Update.zip; previous white/navy/yellow design, navigation, account grouping and localization retained.
- Prevent repeated async button actions and ride acceptance after a missing/expired offer; block competing decline while accept is in flight. An expired offer is removed even if decline acknowledgement fails. A queued ride is no longer removed locally on unsuccessful cancellation. Going offline clears both incoming request representations.
- Failed offline actions remain in the queue; only successfully handled actions are removed. A concurrent flush is blocked, and newly added actions aren't discarded. Queued feedback preserves tags and comment; logout clears account-specific queued actions. The queue retries on reconnect/rehydration; server-side idempotency is still necessary for ambiguous write outcomes.
- HTTP client defaults to retrying GET/HEAD only, never automatically replaying writes on ambiguous network/5xx errors. One 401 refresh retry is retained. Refresh has a timeout, no-token refresh does not permanently lock the client, and stale refresh responses are checked against current tokens.
- Secure session tokens are restored before finishing hydration, orphaned authenticated snapshots are signed out, and old socket frames/close callbacks cannot modify a replacement connection. Real-mode mock fallback is disabled unless explicit demo/dev mode enabled. For internal demo APKs deliberately enable EXPO_PUBLIC_DEMO_MODE=true without a real backend URL; never do this in production.
- Live NetInfo subscription and retry checks use connectivity rather than pretending a connection exists. Demo manual offline scenarios remain available. Removed fabricated fuel estimate and replaced implied pickup distance in ride-list chips with pickup ETA. Nearby filter still uses existing approximate pickup-distance heuristic pending backend distance data.
- Account deletion no longer pretends to delete a real backend account. It directs drivers to support until a real deletion endpoint exists; demo local cleanup retained. Translated countdown and new deletion message; ToastHost resolves existing static localization mappings.
- Isolated source logic tests (Node 24, no npm dependencies): from this ZIP's extracted root, run node --experimental-transform-types audit-tests/regression.cjs. The harness strips types and injects controlled test doubles for the actual source methods; it is NOT the full Expo/Jest suite. 11 checks passed: no automatic write retry, GET retry, explicit 401 recovery, refresh after missing tokens, offline action retention, concurrent flush, pending rating delivery, socket replacement, stale/expired acceptance, expired decline, and double acceptance.
- Static locale key parity and mapping passed (2191 per language); edited .ts syntax parsed. Full typecheck/lint/Jest and Android runtime not run because only src is available. Verify OTP/session resume, release build with production configuration, switching network off/on, accept at expiry, pickup/cancel/complete/pay/feedback, wallet withdrawal, full account and translations on device. Backend authority, real payment/KYC providers and account-deletion API remain integration dependencies. No change to root config, packages or root assets.

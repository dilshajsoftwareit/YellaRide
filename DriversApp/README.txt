YellaRide Driver - Cumulative Multi-Stop, Navigation, Payment and Account Update

Extract into D:\Dilshaj\YellaRide_New\DriversApp (where package.json is located).
Merge src and replace matching files. This patch includes the previous navigation/UI, payment and account fixes, plus ordered passenger stops. It is not a complete project or APK. It does not replace assets, dependencies or build configuration.

Payment:
- Cash and UPI can be selected before payment is confirmed.
- Switching from unpaid UPI to Cash cancels the outstanding demo QR through the mock payment provider, then changes the selected method.
- Switching back creates a fresh QR order ID. The old QR cannot settle a new payment.
- If UPI settlement wins the cancellation race, the payment remains UPI; do not collect cash.
- Confirmed payments cannot be switched; the cash amount must be confirmed before continuing.
- Existing selected method is stored on the active ride, not just in the tab state.
- Cash primary action opens the cash confirmation dialog.
- New payment method labels and status messages are translated in English, Hindi and Telugu.
- Wallet and shared-ride payment workflows are not redesigned.

IMPORTANT: This repository contains a demo payment provider, and the live wallet/payment-provider adapter is unconfigured. Live UPI requires a backend provider implementing atomic cancellation and settlement checks. The app intentionally does not fake gateway cancellation or allow switching with an uncertain live payment. Do not send real money to demo QRs.

Previous navigation and tab styling improvements are included.
Validation: TypeScript and ESLint passed; Jest 29 suites and 184 tests passed (five new payment tests).
Android device verification and live gateway verification remain outstanding.

Account update:
- Delete Account is now an accessible, red outlined standalone action directly below Logout.
- Removed the duplicated hidden action from Legal & About.
- Cancel and explicitly labelled Delete account confirmation in demo mode use the existing local account deletion routine and return the user to authentication.
- Live mode explains deletion is unavailable and opens Support; real account deletion requires a server endpoint. No fake success is shown.
- TypeScript, ESLint and all 184 tests (29 suites) passed after this change.


Passenger multi-stop rides (new)
- Ordered passenger stops are shown between pickup and final drop on incoming requests,
  online requests, pickup/arrival screens, active trips, trip details and completion/payment summaries.
- During a solo trip, the map navigates to the next unvisited stop. Swipe to mark that
  stop reached; the next route leg becomes active only after acknowledgement.
- Completing the trip is blocked while any intermediate stop remains unvisited.
- A new passenger stop received through ride.updated updates the current route and
  displays a route-update notification. Pending request countdowns are preserved.
- Visited stops cannot be removed or reordered by a later route update.
- English, Hindi and Telugu labels included. Existing no-stop/shared ride behavior retained.

Demo walkthrough (demo mode only)
1. Go online.
2. On Home, tap Nearby rides, then choose Simulate multi-stop ride alongside the regular and shared ride simulations.
3. Accept the request and complete passenger verification using the existing demo flow.
4. On the active trip, swipe to acknowledge each stop in order.
5. Tap the demo Passenger adds a stop action in the active trip to simulate a mid-trip change.
6. Finish remaining stops, then swipe to complete the final trip.

Live integration contract (proposed; the passenger app and backend are not included)
- The incoming Ride object must include the full ordered stops array when applicable:
  stops: [{id, address, latitude, longitude, completedAt?}], routeRevision: 1
- Use the existing ride.updated socket event with payload:
  {id: rideId, routeRevision: 2, stops: [...full ordered array...]}
  Revision must increase monotonically. Stop IDs must remain stable; visited stops
  must be retained as the completed prefix with completedAt timestamps. Optional
  authoritative fare/distance data may accompany updates.
- POST /api/v1/rides/{rideId}/stops/{stopId}/complete
  Body: {routeRevision: currentRevision}
  Return the updated full Ride with acknowledged completedAt and a higher revision.
  The server must enforce authenticated ownership, order, revision, idempotent completion,
  and prevent final completion if stops remain. Added-stop fare changes must come from
  the server, not a local estimate. The driver client does not implement the passenger UI.
- Live passenger-to-driver end-to-end synchronization awaits backend implementation
  and device testing. No new dependencies or build configuration changes are required.

Latest validation (supersedes previous counts): TypeScript and ESLint passed;
Jest 30 suites, 189 tests passed, including five new multi-stop tests.
Android device visual and live backend testing have not been performed.

Menu placement update: the multi-stop simulator was moved from Account > Legal & About to Home > Nearby rides. It uses the existing demo-only, online-readiness gates. Existing regular/shared simulation actions remain unchanged.


OTP, notifications, and intro update
- The OTP boxes now use a full-size transparent native numeric input. On successful
  resend the previous code is cleared, and focus is requested once the enabled input
  has rendered. If Android Back hides the keyboard while the input remains focused,
  tapping the OTP area requests a fresh focus transition.
- Login, signup, and wallet OTP resend use the updated input behavior. Existing
  verification, cooldown, attempt limits, and backend validation remain in place.
- Swipe either left or right on in-app toast banners, general notification rows, or
  wallet notification rows to dismiss. A close button provides a tap alternative.
  Vertical scrolling and normal notification taps are preserved. General dismissed
  IDs are stored locally within the current login session so refreshing does not
  restore dismissed notifications; signing out clears those IDs. Wallet notices
  are removed from the local wallet snapshot. No server-side deletion is performed.
- Removed ONLY the introductory branding-only road screen shown in the screenshot.
  Three swipeable onboarding pages remain. Splash screen, language selection, skip,
  continue/back controls and the login/signup flow are retained.
- All previous cumulative updates, including Home > Nearby rides multi-stop simulation,
  are included; no additional dependencies, assets or build configuration required.

Latest validation: TypeScript and ESLint passed; Jest 31 suites, 193 tests passed.
Four additional tests cover swipe intent, direction, scrolling and dismissal persistence
across notification refresh. Android device testing (especially IME focus and gestures)
and live backend integration remain outstanding.


OTP duplicate digit display hotfix:
- Android was displaying the raw native OTP string over the individual digit boxes.
- Hide the entire full-size native input layer (opacity zero), not just the text colour.
- Retain the native numeric input, autofill, existing resend focus requests and
  digit validation. The visible boxes are now pressable fallback focus targets.
- Only src/components/OTPInput.tsx changes from the previous cumulative ZIP, so
  if the previous ZIP is already applied you may replace just that file.
- Verify on Android: enter a full demo OTP, hide/reopen keyboard, resend, and check that
  exactly one digit appears in each box. Check the wrong-code and wallet PIN flows too.
- Native Android rendering has not been device-verified in this environment.


Home and ride-panel update (latest):
- Original map-first blue/yellow/white Home layout inspired by the provided reference:
  compact online indicator, notification/account buttons, tappable daily earnings
  summary, map controls, Nearby rides, SOS, and online time/completed-trip distance.
  Existing Home/Rides/Account tabs remain; no extra tabs added.
- Earnings and online time use existing store/driver data. Distance is the sum
  of recorded completed rides on the current India calendar day (not live GPS odometer).
- Drag the grab handle up/down or tap it to expand/collapse pickup, arrival, and
  active trip panels. Fixed controls remain. See the map restoration update below. Incoming ride and cancellation sheets also support handle resizing.
  Scroll is retained only for overflow, especially long multi-stop/shared rides.
- Removed redundant Navigate to pickup heading and Mark as arrived button.
  Existing Start navigation, cancellation, SOS, call/chat, and Swipe when arrived remain.
- Boarding PINs (solo/shared) now use a single visible native four-digit numeric
  field rather than a hidden OTP overlay; prevent duplicate submit, clear invalid
  PINs, dismiss keyboard on verification, and re-enable entry when lockout expires.
  PIN/QR verification, backend checks, existing security limits and ride transitions remain.
- Verification, chat, call, trip completion and payment remain full-screen.
- No new dependencies; ride state, fare/payment, multi-stop, account and other prior
  fixes remain included. Latest test count: 32 suites, 195 tests, including two panel
  sizing tests. TypeScript and ESLint checked. Physical Android visual, resize gesture,
  and keyboard testing remain outstanding.

Map restoration and bottom navigation action (latest):
- The original fixed active-ride map height is restored; dragging the floating
  ride panel overlays the map instead of resizing its viewport. The Home map
  keeps its original full available height, map provider, route and controls.
- Retained the enhanced Home interface: blue branding, online status, earnings,
  notification/account shortcuts, Nearby rides, SOS, online time and distance.
- Moved the Go online/offline button into the bottom navigation bar. Home,
  Rides and Account remain the only visible navigation destinations. The Go
  button opens Home and invokes the existing readiness checklist or offline
  confirmation, and is hidden during an active ride.
- No dependency or backend changes. This cumulative patch includes prior fixes.
- Merge the src folder into DriversApp/src; do not delete the existing src folder.
- Device visual and interaction verification remains necessary.

Five-position bottom navigation correction (latest, supersedes earlier tab layout):
- Home | Rides | GO | Earnings | Account.
- GO is the raised 60 dp central circular action with navy fill and a yellow rim.
  It opens the existing online readiness checklist, or the existing Go Offline
  flow when already online. Disabled during an active ride.
- Earnings is restored as its own tab, using the existing EarningsStack.
- Scheduled rides still highlight Rides. Regular selected tabs use a slim indicator.
- Only src/components/glass/GlassTabBar.tsx changed since the map restoration ZIP.
  The Home layout, map, map sizing, and other screens are unchanged.
- Merge the src directory into the existing DriversApp/src folder. If the preceding
  cumulative update is installed, replacing just GlassTabBar.tsx is sufficient.

Floating boarding PIN update (latest):
- Verify rider boarding opens within the same draggable ride overlay as arrival;
  the existing map remains in the background, with no change to the Home map.
- The panel expands when verification opens and expands further when the keyboard
  is requested. PIN entry, error text, Verify & Start and QR action are fixed in
  the keyboard-aware footer; optional details retain overflow scroll only.
- Removed duplicate QR selection controls and redundant large visual elements.
  Actual QR scanning still uses its camera modal. Existing verification,
  lockout, shared passenger selection and demo-only security checks are retained.
- Shared passenger boarding in Active Trip retains the existing bottom sheet.
- The preceding five-position bottom navigation is unchanged.
- If the previous update is applied, replace only the two changed source files:
  src/navigation/RideOverlayStack.tsx and src/screens/ride/VerifyRideScreen.tsx.
  Otherwise merge the full cumulative src folder. Physical Android layout
  and keyboard testing remain necessary.

Inline arrival boarding verification (latest; supersedes separate verification panel):
- PIN field, Verify & Start Ride, QR camera and demo-only helper are directly
  within the existing I've Arrived floating panel. No VerifyRide route remains.
- The QR scanner replaces the inline controls while scanning; cancelling returns
  to PIN entry without navigation. Backend verification must succeed to start the ride.
- Arrival automatically expands the draggable sheet; the map is still behind it.
  The compact timer/no-show policy, passenger info, call/chat, shared ride details,
  route stops, SOS and queued rides remain. Main verification controls are fixed;
  optional overflow details can still scroll on small screens or larger fonts.
- The five-position nav bar and map component are unchanged.
- If the preceding ZIP is applied, replace these four source files only:
  src/screens/ride/VerifyRideScreen.tsx
  src/screens/ride/ArrivedScreen.tsx
  src/navigation/RideOverlayStack.tsx
  src/navigation/types.ts
  Otherwise merge the cumulative src folder. The VerifyRideScreen filename is
  retained for compatibility, but now exports inline BoardingVerification.
- Android visual/keyboard/camera testing remains necessary.

Floating verification step after arrival (latest; supersedes the inline arrival version):
- I've Arrived again has a Verify rider boarding action. It opens a separate
  verification step inside the existing draggable ride panel, not full screen.
- Reference layout: back arrow, passenger card, Enter PIN / Scan QR choices,
  four visible PIN boxes, demo-only helper, fixed Verify PIN & Start Ride and
  Scan QR Code actions. The QR camera stays inside the panel.
- Panel expands on entry and PIN focus; secondary details hide while the keyboard
  is visible. On smaller screens, content can scroll for overflow.
- Existing OTPInput uses a single native field; the optional new focus callback
  is used only for ride boarding to expand the floating panel.
- Backend verification must succeed before starting the active trip. The existing
  PIN lockout state is preserved if the driver returns to arrival and reopens
  verification in the same app session. Arrival timer, no-show, call/chat, SOS,
  shared ride and multi-stop functions remain.
- No changes to map components, Home dashboard, five-position nav, or payments.
- If the previous cumulative update is installed, replace these five source files:
  src/screens/ride/VerifyRideScreen.tsx
  src/screens/ride/ArrivedScreen.tsx
  src/navigation/RideOverlayStack.tsx
  src/navigation/types.ts
  src/components/OTPInput.tsx
- Otherwise merge the cumulative src folder. Android device keyboard, QR camera
  and layout testing remain necessary.

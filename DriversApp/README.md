# YellaRide Driver

Expo **SDK 58 + React Native 0.88 + TypeScript (strict)** mobile driver partner app for **YellaRide** (designed for Java Spring Boot core services and a Python FastAPI intelligence layer).

## Setup

```bash
npm ci
npx expo start --clear
```

Scan the QR code with **Expo Go (SDK 58)** on Android or iOS.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm start` | Start Metro bundler for Expo Go |
| `npm run android` | Start Metro and launch Android |
| `npm run ios` | Start Metro and launch iOS |
| `npm run typecheck` | Run strict TypeScript check (`tsc --noEmit`) |
| `npm run lint` | Run ESLint across the repository |
| `npm run format` | Format TypeScript and JSON files with Prettier |
| `npm test` | Run Jest unit and integration tests |
| `npm run check:android` | Export Android production bundle (`dist/`) |

## Visual Identity: Glassmorphism

The whole UI is built on frosted glass floating over a vivid aurora scene.

- **Scene** (`GlassBackground`): a deep indigo / violet / ocean gradient in dark mode and a soft lavender / sky / blush gradient in light mode, with large overlapping blue, violet, pink and aqua orbs for the glass to refract.
- **Glass panes** (`GlassSurface`, used by `Card` and `GlassCard`): native backdrop blur, a translucent fill, a diagonal light sheen, a bright specular line on the top edge, a gradient rim and a soft tinted shadow. Variants: `clear`, `frosted`, `strong`, `solid`, `tinted`.
- **Controls**: glossy gradient buttons (`primary`, `accent`, `online`, `danger`), frosted `secondary` buttons, glass icon buttons, badges, chips, inputs, OTP boxes, a custom glass toggle, slider and segmented control with a glowing gradient thumb.
- **Navigation**: a floating glass tab dock with a gradient active capsule, floating glass headers, glass bottom sheets, toasts and footers.
- **Data viz**: gradient arc dial, gradient progress bars, glass bar chart, glowing timeline dots, glass map frame.
- **Colour tokens**: everything lives in `src/theme/colors.ts` (`lightColors` / `darkColors`). Screens only use tokens, so changing the palette restyles the entire app. Gradient tokens: `primaryGradientStart/End`, `onlineGradientStart/End`, `dangerGradientStart/End`; glass tokens: `glassFill*`, `glassSheen`, `glassBorder*`, `glassBlurTint`.
- **Theme switch**: `themeMode` in the store (`light` / `dark`). Both palettes are fully glass-tuned.

**Blur and performance.** iOS and Android 12+ use native blur for surfaces that have a scene target. Older Android versions use a stronger translucent tint instead. If a low-end Android device scrolls poorly, set `BLUR_BY_DEFAULT = false` in `src/components/glass/GlassBackground.tsx`. Cards then keep their translucent fill, sheen and rim, while the tab bar, headers and sheets keep the blur. Reduced-transparency / reduced-motion accessibility settings automatically swap blur for solid panes and disable motion.

ArcDial shows progress against a named target. Home and Earnings share demo period totals and a daily demo goal of INR 1,500. Red signals SOS, errors and destructive actions; green signals availability.

## Go-Online Readiness Rules

The **Go-online readiness check** (`src/screens/home/GoOnlineChecklistSheet.tsx` & `src/utils/readiness.ts`) checks **only** two live requirements:
1. **GPS location active**: device location services enabled AND foreground location permission granted (`expo-location`).
2. **Internet connection**: live network connectivity (`@react-native-community/netinfo`).

Re-checks run automatically when the sheet opens and when the app returns to the foreground. Separate **Document expired** and **Account suspended** system state screens remain intact.

## Streaks & Distance Coins (Report Rules vs. Demo Rules)

**Defined by the report:**
- **Streak day**: Completing at least **1 qualifying ride** in an India-time calendar day (`Asia/Kolkata`, midnight boundary). Additional rides on the same day do not add extra streak days.
- **Milestones & resets**: Milestones at **10, 20, and 30 days**; missing a calendar day resets the streak to **0** (unless marked as a protected day for platform outages or platform-caused cancellations).
- **Optional participation**: Drivers can toggle `"Take part in streaks"` on or off in **Streaks**.
- **No invented cash values**: Milestone payout amounts, coin-to-rupee values, and redemption terms are not defined yet, so the UI shows `"Milestone reached"` badges and `"Coin value and redemption will be announced"` with zero rupee values.

**Demo rules (clearly marked in the app):**
- **Qualifying rides**: Completed trips count; cancelled or refunded trips are excluded (demo rule).
- **Distance coins**: `1 coin per 10 completed km` — eligible km accumulate and carry remainder km forward across trips (demo rule).

## New Screens

- **Streaks (`HomeStack → Streaks`)**: Reachable via the Home **Streaks** shortcut tile, the Home hero streak chip, and **Rewards**. Shows opt-in toggle, streak ring, milestone track (`10 / 20 / 30`), monthly activity calendar with protected-day legend, distance coins progress, coin ledger, and `"How it works"` sheet with a link to Support.
- **Online Rides (`HomeStack → OnlineRides`)**: Reachable via `"View live requests"` on the Home hero while online. Shows live incoming ride requests with filters (`All`, `Nearby (<2 km)`, `High fare`, `Surge`), sort toggle, per-card 15s `CountdownRing`, radar waiting state, nearest hotspot hint, and offline Go-Online empty state.

## Environment Variables & Switching to Real Backend

| Variable | Default | Description |
| --- | --- | --- |
| `EXPO_PUBLIC_API_URL` | *(unset)* | Base HTTPS URL of the backend gateway. Unset uses `mockAdapter`. |
| `EXPO_PUBLIC_WS_URL` | *(unset)* | WebSocket URL (`wss://...`) for live dispatch, chat, and GPS streaming. |

Set both in `.env` and restart with `npx expo start --clear` to switch from `mockAdapter` to `realAdapter`.

## Demo Credentials & What Is Simulated

- **Login Mobile**: `9876543210` • **Login OTP**: `123456` • **Ride PIN / QR**: `1234`
- **Simulated locally when `EXPO_PUBLIC_API_URL` is unset**: OTP delivery, KYC review decisions, simulated ride requests (`__DEV__` button + stream), streak/coin backend persistence, VoIP calls, SOS alerts, and wallet withdrawals.
- **Maps**: `<MapView>` uses `react-native-maps` when native `AIRMap` is registered and falls back to `<MockMap>` in Expo Go.

## Driver KYC Flow (Mock Mode & Real Provider Setup)

The end-to-end KYC workflow (`src/services/kyc/`, `src/store/kycSlice.ts`, `src/screens/kyc/`) covers **Stage A (Aadhaar -> PAN -> Driving Licence)** and **Stage B (Vehicle Details -> RC Upload & 3-Way VAHAN Tally -> Live Vehicle Photos)**, **Review & Decision Engine**, **Status / Re-upload (max 3 attempts -> forced review)**, and **Ongoing Compliance Monitoring** (30/15/7 day expiry reminders, auto-block on expiry, VAHAN re-sync, Stage B re-verification on vehicle change, and single-driver-online-per-RC locking).

### Running in Mock Mode (Offline Default)

By default, `EXPO_PUBLIC_KYC_PROVIDER` is unset (`mock`), so `kycService` runs offline using `createMockKycAdapter()`:
1. Register a new partner account (or log in with a non-preapproved mobile) to enter **S1 KYC Hub** directly.
2. Pre-approved demo login (`9876543210` / OTP `123456`) logs into the Home dashboard; from **Account -> System states preview (Demo)** you can simulate 7-day expiry reminders, DL expiry auto-block, VAHAN blacklisting, or co-driver RC online locks.

### Mock Test Values

| Flow | Valid / Happy Path | Failure / Edge Test Values |
| --- | --- | --- |
| **Aadhaar (S2–S4)** | `2367 1234 3243` + OTP `123456` (Verhoeff valid) | Name `"Mismatch Person"` -> Name mismatch; wrong OTP 3x -> temporary lock + forced review; `"Network Error"` -> timeout recovery |
| **PAN (S5–S6)** | `ABCDE1234F`, fuzzy match e.g. `"R Kumar"` vs `"Ramesh Kumar"` | `INVAL0000X` -> Invalid PAN; `MISMT1234F` -> Name mismatch |
| **Driving Licence (S7–S8)** | `TS0920190041822` (`LMV, MCWG`) | `TS09EXP20180001` -> Expired; `TS09SOON2020001` -> Expiring <30d warning; `TS09BIKE2020001` -> Bike-only (blocks Cab in S9) |
| **Vehicle & RC (S9–S11)** | `TS09EF4821` (Own Cab), `KA01AB1234` (Borrowed Cab, owner name ignored), `TS09BK2024` (Bike) | `TS09MM1111` (year `2020`/Petrol) -> Minor mismatch (editable); `TS09BL0000` -> Blacklisted RC; `TS09EI0000` -> Expired Insurance/Fitness |
| **RC & Vehicle Photos (S10, S12)** | Camera capture (`camera://mock-valid-...`) | Mock camera buttons for `Blur/Glare` and `Plate Mismatch` |
| **DigiLocker** | Available on S2, S5, S7, S10 | Includes sandbox scenario selector (`Valid`, `Name Mismatch`, `Expired`, `Blacklisted`) |

### Plugging In Real KYC Providers

Set `EXPO_PUBLIC_KYC_PROVIDER` (`digilocker` | `surepass` | `signzy` | `idfy` | `vahan`) and `EXPO_PUBLIC_API_URL` in `.env`, then restart with `npx expo start --clear`:

```env
EXPO_PUBLIC_KYC_PROVIDER=surepass
EXPO_PUBLIC_API_URL=https://api.yourdomain.com
EXPO_PUBLIC_DIGILOCKER_REDIRECT_URI=yellaride://kyc/digilocker/callback
```

> **Security notice:** Provider API keys, tokens, and OAuth client secrets (`Surepass`, `Signzy`, `IDfy`, `VAHAN`, `DigiLocker`) MUST be configured strictly on the backend API server and NEVER placed in `EXPO_PUBLIC_*` client environment variables.

## Driver Wallet UI (Static Prototype: W1–W15)

100% static local prototype with zero network calls (`fetch`/`axios`). All money is stored as integer **paise** and formatted as `Rs` with 2 decimals via `formatPaise()` in `src/utils/walletCalculator.ts`.

### File Structure
- `src/mock/wallet/`: Plain local seed files (`types.ts`, `config.ts`, `driver.ts`, `payoutMethods.ts`, `disputesAndOps.ts`, `seedDataset.ts`, `index.ts`) — 32 rides, 60+ reconciled ledger entries, 15+ transactions across all statuses, 3 payout methods, 6 withdrawals, 3 disputes, 3 monthly statements, and wallet notifications.
- `src/utils/walletCalculator.ts`: Pure integer-paise settlement calculator (`commission + GST + TDS + net === farePaise`) and `formatPaise()`.
- `src/store/walletPrototypeStore.ts`: Local in-memory Zustand store (`useWalletPrototypeStore`) — the single data layer read by all wallet screens.
- `src/components/wallet/`: Shared `WalletHeader`, `DemoControlsSheet`, `OtpPinSheet`, `FakeCheckoutSheet`, `WalletStatusChip`, `EarningsChart`, and loading/error helpers.
- `src/screens/wallet/`: Screens `W1WalletHomeScreen` through `W15DisputesScreen` plus `WalletNotificationsScreen`.

### Demo Controls & Test OTP / PIN
- **Open Demo Controls**: Long-press the title in any Wallet header OR tap the **Demo** pill on the top-right.
- **Test OTP**: `123456` • **Test Wallet PIN**: `1234` (used in `OtpPinSheet` for Withdraw, Add Payout Method, and Remove Payout Method).
- **Demo Controls Toggles**:
  - Wallet State Override (`Auto`, `Normal`, `Warning`, `Cash Disabled`, `Offline Blocked`)
  - `KYC Approved` (off locks Withdraw & Add Payout Method with KYC Hub redirect)
  - `PAN Present` (off triggers higher 5% no-PAN TDS warning & calculation)
  - `Force Next Withdrawal Result` (`SUCCESS`, `FAILED`, `REVERSED`, `TIMEOUT`)
  - `Wallet Frozen`, `Empty State Preview`, quick `Sim Online/Cash Ride`, and `Reset Demo Data`.

### Replace With API Later (Store Function Map)
Each action in `src/store/walletPrototypeStore.ts` can be swapped to a backend call without editing any screen:
- `getSummary()` -> `GET /wallet/summary`
- `simulateRide()` -> Replace with ride-settlement webhook / `GET /wallet/rides`
- `createTopup()` -> `POST /wallet/topups` (payment gateway order + webhook)
- `resolvePendingTopup()` -> `GET /wallet/topups/:orderId/status`
- `submitWithdrawal()` -> `POST /wallet/withdrawals` (with OTP/PIN verification token)
- `advanceWithdrawalSimulation()` -> `GET /wallet/withdrawals/:id` polling / webhook
- `addPayoutMethod()` -> `POST /wallet/payout-methods` (penny-drop / VPA verify)
- `setDefaultPayoutMethod()` -> `PATCH /wallet/payout-methods/:id/default`
- `removePayoutMethod()` -> `DELETE /wallet/payout-methods/:id`
- `raiseDispute()` -> `POST /wallet/disputes`
- `markNotificationRead()` / `markAllNotificationsRead()` -> `PATCH /wallet/notifications/read`

## Shared Rides, Subscriptions & Driver Expense Tracker

### 1. Shared Rides (Auto & Cab Only)
- **Vehicle Eligibility**: Only `auto` (capacity 3 seats) and `cab` (capacity 4 seats) receive and display shared rides; `bike` never receives shared rides.
- **Visual Separation**: Shared rides use the `shared` violet/teal theme tokens (`SharedRideChip`, `SeatDotsIndicator`, ordered `SharedStopsPreview`), a `[All | Solo | Shared]` segmented filter on **Online Rides** and **Rides** history, an `"Accept shared rides"` toggle (Home, Go-Online Checklist, Settings), and a `"Shared ON"` online header chip.
- **Trip Lifecycle & State Machine** (`src/utils/rideStateMachine.ts`, `src/utils/fare.ts`):
  - Per-passenger OTP verification before boarding/starting, per-passenger drop-off confirmation, and per-passenger no-show/cancellation without cancelling other riders.
  - Mid-route join offers (`SharedJoinOfferSheet`) validate seat capacity before adding stops and recalculating totals.
  - `splitFarePaise()` splits integer paise totals with zero rounding loss (remainder paise assigned deterministically).
- **DEMO Policy Values** (`src/config/policy.ts` -> `SHARED_RIDE_POLICY`):
  - `sharedDiscountPercent`: `20%` rider discount (DEMO)
  - `sharedDriverBonusPerExtraPassengerPaise`: `1,500` paise (`₹15`) per extra co-rider (DEMO)

### 2. Partner Subscriptions (Silver / Gold / Diamond)
- **Plans & Inheritance** (`src/config/subscriptionPlans.ts`): Three tiers (`silver`, `gold`, `diamond`) with monthly & yearly billing (17% annual saving) and lower-tier benefit inheritance ("Everything in Silver/Gold, plus..."). **All prices, commission discounts, payout limits, insurance covers, and coin multipliers are DEMO placeholders.**
  - **Silver (DEMO)**: `₹199/mo` / `₹1,990/yr`, `-2%` commission (`18%` vs `20%`).
  - **Gold (DEMO)**: `₹499/mo` / `₹4,990/yr`, `-5%` commission (`15%` vs `20%`).
  - **Diamond (DEMO)**: `₹999/mo` / `₹9,990/yr`, `-10%` commission (`10%` vs `20%`).
- **Profile Frames & Try-Before-You-Buy** (`src/components/AvatarFrame.tsx`, `src/components/subscription/TryTierSheet.tsx`): Tier-matched metallic rings (plus reduced-motion-aware Diamond shimmer) appear on all driver avatar placements (**Home header, Account, Edit Profile, Digital ID, Subscription**), never on rider avatars. `"Preview frame"` opens an interactive savings calculator using last month's mock earnings without mutating real subscription state.
- **Expiry & Settlement**: Subscriptions expire automatically past `renewsAt`, show a 3-day renewal banner beforehand, revert frame/benefits to `none` upon expiry/cancellation, and discount commission dynamically in fare breakdown and wallet settlement.

### 3. Driver Expense Tracker
- **Screens** (`EarningsStack`): `ExpensesHome` (entry card `"Earned vs Spent"` on Earnings + menu item in Account), `AddExpense`, `ExpenseDetail`, and `ExpenseHistory`.
- **Analytics & Storage** (`src/utils/expenseAnalytics.ts`, `src/store/expenseSlice.ts`): Integer-paise amounts, IST (`Asia/Kolkata`) period boundaries (`Today | Week | Month | Year | Custom`), previous-period % delta, category percentages guaranteed to sum to 100%, daily/monthly spend trends, net profit & cost-per-km (`expenses / km`), rule-based insights, 6-month seeded history (`src/mocks/expenseData.ts`), and CSV/summary sharing via `statementExporter.ts`.
- **Demo State Toggles**: **Account -> System states preview** includes toggles for subscription expiry/3-day warning and expense empty/error states.

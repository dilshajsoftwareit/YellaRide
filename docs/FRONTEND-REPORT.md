Historical frontend notes. See [the later Android build report](BUILD_REPORT.md) for completed build and launch tests.

﻿# YellaRide Android frontend report

The Expo SDK 58 root is yellaridePassengerApp/yellaride/YellaRidePass. The repository already contained extensive uncommitted changes. This inventory covers this session only.

## Changes

- Installed expo-splash-screen ~58.0.15 via Expo and eas-cli globally. Removed axios and its unused dependencies. No intentional SDK upgrades. Updated package.json, package-lock.json, app.json, metro.config.js and .gitignore. Created eas.json for an internal preview APK. Kept com.yellaride.passenger, existing icon assets, permissions and navigation.
- Added src/components/DemoMap.tsx, src/services/storageService.ts and src/services/localAccount.spec.ts. Removed src/config/api.ts and src/services/userApi.ts. Local searches use bundled places. Keyless Android builds use a schematic map with simulated routes, markers and panning. GPS still depends on device permissions. The map is illustrative.
- Changed services auth, authSession, userProfile, places, wallet, paymentPrefs, tickets and notifications, plus utils/callDriver. Removed remote registration. Demo OTP is 123456. The Google-labelled demo opens a local profile using the entered mobile. No identity verification occurs. Driver calls display a simulation message.
- AsyncStorage keys for wallet, coupons, payment preferences, addresses, riders, intercity recents, tickets and banner preferences use the active account ID. Migration runs for an existing session. Data with no known owner is left unassigned. Logout preserves account history. Deletion targets the active profile and scoped keys. The original phone remains the internal ID and can still be used to sign in after editing the displayed phone. Use fictional data only.
- Updated components NotificationBanner, ReceiptSheet, RequestHistorySheet, ScheduleBar and TimeWheel. Fixed hook, gesture, modal reset, time and render errors.
- Screen files edited under src/screens include auth/Login, Otp, ProfileSetup, onboarding/Splash, home/Home, booking/Search, profile/EditProfile, Settings, SavedPlaces, MyRewards, RideDetails, RaiseTicket, safety/SosActive, services/Intercity, ParcelPartyDetails, ParcelVehicle, SharedAuto and trip/TripSummary (all with Screen.tsx suffix). Changes include required email, editable phone, profile restoration, demo support, settings dialogs, banner preferences and simulated payment outcomes.

## Verification

Inventoried 69 screen files. Reviewed selected flows statically, including booking, notifications, payments and account management. No complete tap-through. Existing scheduled rides, history, coupons, notifications, language, parcel flows and gallery selection need Android verification. No matching full reference background was identified, so existing artwork was preserved. New strings have not been fully translated. Device restart, location, photo persistence, actual map gestures and all interactive flows remain unverified.

npm install completed. Expo install --check passed. Expo Doctor passed 20/20 on retry. TypeScript passed. Vitest passed 12 tests including mocked local account isolation and logout. Lint reported zero errors and 92 warnings. npm audit found six moderate findings including four production findings in the SVG dependency chain. The proposed forced downgrade was avoided.

Metro started with a cleared cache on localhost port 8081 and served an Android development bundle. Production Android export succeeded in android-preview. This contains Hermes bytecode and assets and cannot be installed as an APK. No Android SDK, adb or emulator was detected in the checked locations.

EAS login requires interactive authentication. Configuration and build attempts stopped before a cloud build could start. After signing in locally, run the following from the project root.

    eas login
    eas build:configure --platform android
    eas build --platform android --profile preview

No APK was generated. Install the resulting signed APK on an Android device and exercise the flows above before distribution.

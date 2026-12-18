# YellaRide

## Passenger app

This branch contains the Android passenger app. It runs locally with Expo and React Native. Users can search bundled locations, choose a vehicle, estimate fares, schedule or cancel rides, manage saved places, and review local trip history. The app also includes parcel and intercity screens, coupons, a demo wallet and English, Telugu and Hindi language options.

**Demo only.** Phone sign-in uses code `123456`. Google selection, driver assignment, support, fares and payments are simulations. Use fictional data. No SMS is sent and no real transport is booked. Device sharing and emergency dialer actions can open real external apps.

## Get started

Use Git, Node.js 24 and npm. On Windows choose a short checkout path to avoid long native filenames.

```powershell
git clone --branch Passenger_App --single-branch https://github.com/dilshajsoftwareit/YellaRide.git YR
Set-Location YR
npm.cmd ci
npx.cmd expo start --go --clear
```

Scan the QR code with an Expo SDK 58 compatible Expo Go on the same network. If the installed client does not support this SDK, use the standalone Android build below.

## Configuration and storage

No backend installation, database migration or required API key is needed. The app stores data on the device with AsyncStorage and uses SecureStore for selected account information. The default Android map is schematic. An optional Android-restricted Google Maps SDK key can be supplied as `GOOGLE_MAPS_API_KEY` in the build environment before generating native files. See [.env.example](.env.example). Never embed a private server key. Location, camera and notifications depend on device permissions.

## Android build on Windows

Install JDK 17 and Android command-line tools. Set JAVA_HOME and ANDROID_HOME if these are outside their standard locations. Accept the Android SDK license before installation. The scripts use Android platform 37, Gradle 9.4.1, NDK 27.1 and CMake 3.22.1. See [setup notes](docs/ANDROID_SETUP.md).

```powershell
.\setup-project.ps1
.\build-apk.ps1
.\install-apk.ps1
.\run-app.ps1
```

Build output is `android/app/build/outputs/apk/debug/app-debug.apk`. This debug build bundles JavaScript and runs without Metro. Connect one authorized phone or start a compatible emulator. The run script can start an existing virtual device and installs the APK before launching it. Production signing is not configured.

## Source layout

| Path | Purpose |
| --- | --- |
| index.ts, App.tsx | Entry point and providers |
| src/navigation, src/screens | Navigation and feature flows |
| src/components, src/theme, src/i18n | UI, themes and translations |
| src/services, src/context, src/data | Local persistence, state and sample data |
| assets | Bundled graphics and icons |
| app.json, app.config.js, withStandaloneDebug.js | Expo and native build configuration |
| android | Generated Android source, resources and Gradle wrapper |
| docs | Build notes, test scope and limitations |

The build script stages a fresh short-path copy and runs Expo prebuild. Keep native customizations in the Expo configuration or plugins so regeneration preserves them. Debug keystores are excluded from Git.

## Validation

```powershell
npm.cmd test
npx.cmd tsc --noEmit
npm.cmd run lint
npx.cmd expo install --check
npx.cmd expo export --platform android
```

If a deep Kotlin file is missing, reinstall from the lockfile in a shorter path. For a missing device, check `adb devices` and authorize USB debugging. For a signing mismatch, use a clean emulator to avoid losing existing local data. See [test coverage](docs/TEST_REPORT.md) and [limitations](docs/KNOWN_LIMITATIONS.md).

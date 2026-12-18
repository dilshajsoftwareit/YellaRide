# Verification results

- PASS for 13 Vitest tests in 5 files and TypeScript checking. Lint passed with 0 errors and 92 warnings.
- PASS for local Expo prebuild and Gradle debug assembly. The first install and subsequent upgrades succeeded on a dedicated Android 15 API 35 x86_64 emulator. Final offline cold start took 2873 ms according to adb. MainActivity remained resumed after Android Back. No fatal exception appeared in the collected app logs.
- PASS across the test builds for selecting English, skipping intro, local phone and demo OTP, entering a profile and date, skipping location and notification access, searching Beach and Airport offline, choosing auto and cash, simulated booking and driver assignment, cancellation and persisted history. FIRST50 reduced the confirmation price from 196 to 146 rupees.
- PASS on the final APK for offline upgrade, cold launch, persisted account and coupon, home, travel tab, route search and visible route markers. The earlier complete registration and cancellation flow was not repeated on the last map-only adjustment. Screenshots 01–28 cover intermediate builds, 29–31 cover the final APK.
- PASS for parsing all PowerShell scripts, setup, build verification mode, installation and launch. The full build was run in stages. The one-command fresh build script has not separately been run end to end.
- NOT RUN for remaining interactions listed in KNOWN_LIMITATIONS. No real payment or external support action was made. The temporary emulator was shut down after testing.

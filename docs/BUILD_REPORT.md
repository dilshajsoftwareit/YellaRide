# Android build report

PASS for YellaRide 1.0.0 (1), com.yellaride.passenger. Local Gradle assembleDebug completed 402 tasks. Final APK is 172,542,175 bytes, contains arm64-v8a and x86_64 libraries, DEX and assets/index.android.bundle, and launches com.yellaride.passenger.MainActivity.

    FINAL_ANDROID_BUILD/APK/app-debug.apk

SHA-256 3E1BFC7776F29EA771D84605092D94F5AC0E8CE1C5A836040F0B43114D0AFA50

PASS for Android Debug v2 signing, zipalign -c 4, aapt badging, apkanalyzer summary, APK ZIP entries, installation and offline cold launch. See LOGS/verification.txt for permissions, version and signature details. The second copy is at android/app/build/outputs/apk/debug/app-debug.apk.

The original dependency tree lacked a Kotlin file. A clean short-path install restored it. Retried interrupted Maven downloads and the emulator image. Limited CMake object paths to 240 characters after Ninja rejected an overlong path. withStandaloneDebug.js activates bundled JS and disables developer support when -PyellaStandalone is set. Rebuilt after improving the map and labels in DemoMap.tsx, SettingsScreen.tsx, TripSummaryScreen.tsx and OtpScreen.tsx.

BLOCKED for production signing. No production credentials were created. No publishing was performed. Use the scripts in README to rebuild.

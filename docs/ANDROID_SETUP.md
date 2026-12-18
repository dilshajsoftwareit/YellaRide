# Windows build environment

Use Node 24, npm, JDK 17 and the Android command-line tools. This machine uses Temurin 17.0.20, Node 24.21.0, Android SDK platform 37.0, build tools 37.0.0, NDK 27.1.12297006 and CMake 3.22.1. The Gradle wrapper downloads Gradle 9.4.1. Install command line tools under %LOCALAPPDATA%\Android\Sdk\cmdline-tools\latest or set ANDROID_HOME. The setup script sets paths for its process.

Use the commands in README. The scripts regenerate the Android project from app.json and the config plugin in a short build directory under the user profile. This avoids missing deep Kotlin paths on Windows. The source archive includes the generated native files and wrapper for inspection. Keystores are excluded. Expo prebuild supplies its standard debug key for local testing. Production signing requires separate private credentials.

The build workspace is retained for troubleshooting and can occupy several GB. For an incremental rebuild use the existing short staging folder after syncing sources. From its android folder run

    $env:NODE_ENV='production'
    .\gradlew.bat :app:assembleDebug -PyellaStandalone "-PreactNativeArchitectures=arm64-v8a" --max-workers=3

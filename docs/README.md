These reports describe the local Android build. APKs, screenshots, local paths and verification logs are excluded from Git. See the [project README](../README.md) for current setup.

﻿# YellaRide Passenger for Android

This package contains the frontend-only Expo app, Android build sources, scripts, verification logs and reports. See BUILD_REPORT for the current artifact status and TEST_REPORT for actual coverage. Use fictional data. Local demo login offers no security boundary.

From the project root in PowerShell run

    .\setup-project.ps1
    .\build-apk.ps1
    .\install-apk.ps1
    .\run-app.ps1

The build defaults to arm64-v8a and x86_64. Use .\build-apk.ps1 -Architectures 'arm64-v8a,x86_64' for both modern ARM phones and x86-64 emulators. The standalone build embeds the JavaScript bundle. Metro is only required during development.

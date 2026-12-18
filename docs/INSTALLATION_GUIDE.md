# Installation

Enable USB debugging and authorize the computer. Use adb devices to check authorization. Run .\install-apk.ps1 or specify -Serial for one of several devices. Installation uses adb install -r and will stop on a signature mismatch. No uninstall or data clearing is attempted.

Use .\run-app.ps1 to start the app and print recent AndroidRuntime and ReactNativeJS logs. Without a device it can start an existing compatible virtual device. Select an ABI matching your APK. Verify the SHA-256 value using Get-FileHash before sharing any APK.

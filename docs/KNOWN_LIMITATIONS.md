# Known limitations

- BLOCKED for distribution signing. No production keystore or upload credentials were supplied. Release APK and AAB were not generated. The standard Expo debug key is for testing only.
- NOT RUN on a physical ARM phone, tablets, landscape, other OS versions or OEM skins. The APK targets 64-bit ARM and x86 devices. Android API 24 or newer is required.
- NOT RUN for full gallery, camera, denied system prompts, chat, safety, completed payments, full trip progression, all parcel, intercity and reminder flows. No external messages or financial transactions were sent.
- Demo mode cannot authenticate a real identity. Use sample data only. Changing a displayed number can leave the original local account ID usable. Local storage and profile photos are not a secure remote account.
- No private backend is configured. Search runs against a limited local list. GPS and device geocoding can be unavailable. Offline pickup confirmation can show coordinates and history can display a generic pickup label.
- Lint warnings, dependency advisories and Gradle deprecation warnings are recorded in LOGS. The debug build includes development permissions and native libraries, increasing file size.
- Build scripts require Java, Node, npm, the Android command-line tools, prior license acceptance and Internet connectivity to fetch dependencies. Builds use short staging paths and retain their build caches. Running from a deeply nested directory without staging can lose Kotlin sources on Windows.

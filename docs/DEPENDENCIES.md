# Dependencies

See LOGS/dependencies.txt for the resolved top-level packages and package-lock.json for the full dependency tree. A clean npm ci restored a missing Expo autolinking Kotlin file. No additional JavaScript framework was required. The setup check passed.

npm audit --omit=dev reported four moderate findings in the css-what, css-select, react-native-svg and react-native-qrcode-svg chain. npm recommended a breaking downgrade of react-native-svg. It was not applied. See LOGS/audit.txt.

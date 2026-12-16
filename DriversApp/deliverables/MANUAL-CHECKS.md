# YellaRide Driver UI

The files/ directory follows the existing Expo project's paths. Apply these files to the matching base checkout. COMPLETE-SOURCE.md groups the full text files by task. The local artwork and font binaries are in files/assets with their font licences.

## Run the app

From the project directory run npm ci, then npx expo start. The added Expo package is expo-font (~58.0.12), already recorded in package.json and the lockfile. To install it separately on the matching Expo SDK, run npx expo install expo-font.

## Device test script

1. Use a 360 x 640 Android device profile and a 412 x 915 device profile. On iOS, also check the home indicator, the software keyboard and large text. Swipe the three introduction pages, switch language, skip to login, and use Get Started on the final slide.
2. In mock mode, sign in with 9876543210 and 123456. On native devices the app uses encrypted device storage. Try a wrong code and then the valid one.
3. With a new demo number, register a profile, address and bank details. Try a mismatched account confirmation, an invalid IFSC and an optional cheque photo. Review and edit before submitting.
4. Complete Aadhaar, PAN and DL in order. Check that the next document unlocks after confirmation. Open each thumbnail, zoom, replace and delete. Restart partway through and check the saved progress.
5. Enter the RC manually and compare the fields with the demo record. Change a field to see a mismatch. Check retry and manual review when the backend is unavailable. Use an authenticated backend linked to a licensed VAHAN provider for production verification. Set EXPO_PUBLIC_VAHAN_BACKEND_URL to the backend address and keep provider credentials on your server.
6. Capture four vehicle angles with the device camera. Retake a failed plate check. Verify Continue unlocks at 4/4. Finish the four training lessons.
7. Check Home, Earnings, Wallet and Account. Confirm the location card follows net earnings, both wallet links reach the same screen, and Edit Profile updates the avatar. Check the approved photo on the digital ID during a pending change.
8. Accept a demo request, navigate to pickup, verify the rider, complete and collect payment. Open the receipt from ride history. Compare a completed ride with a cancellation and apply a custom date range.
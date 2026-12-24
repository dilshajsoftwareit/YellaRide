# YellaRide background checks

The original stack checks used an Android 15 emulator with Expo Go, portrait 1080 × 2340 at 440 dpi. The isolated test app used the shared root wallpaper, theme provider, navigation stack, app screens and test route data. See the later development build checks below for the tabs.

**Pass** means the screen opened without a caught render error for that theme. These are smoke tests. They do not establish pixel accuracy, complete interaction coverage or a successful production APK run. The existing debug APK failed to launch with a development support manager error.

**Map substitute** means temporary test copies used react-native-maps in place of MapLibre, which Expo Go did not provide. The app still uses MapLibre. Native map rendering remains unverified. The SOS check did not trigger an alert or call.

## Stack routes

| Route | Blue | Pink | Coverage |
| --- | --- | --- | --- |
| Splash | Pass | Pass | Render |
| Language | Pass | Pass | Render |
| Intro | Pass | Pass | Render |
| Login | Pass | Pass | Render |
| WelcomeBack | Pass | Pass | Entry only, no saved welcome account |
| Otp | Pass | Pass | Render |
| ProfileSetup | Pass | Pass | Visual, selected each gender |
| Permissions | Pass | Pass | Render |
| NotificationPermissions | Pass | Pass | Render |
| Main | Pass | Pass | Map substitute |
| MyRating | Pass | Pass | Render |
| Search | Pass | Pass | Visual, keyboard and booking popup |
| RideSelection | Pass | Pass | Map substitute |
| AddStops | Pass | Pass | Render |
| PickupCheck | Pass | Pass | Map substitute |
| MapPin | Pass | Pass | Map substitute |
| PaymentOptions | Pass | Pass | Render |
| Offers | Pass | Pass | Render |
| BookingConfirm | Pass | Pass | Render |
| Searching | Pass | Pass | Map substitute |
| NoDriver | Pass | Pass | Render |
| DriverAssigned | Pass | Pass | Map substitute |
| LiveTracking | Pass | Pass | Map substitute |
| ShareTrip | Pass | Pass | Render |
| CancelRide | Pass | Pass | Render |
| TripSummary | Pass | Pass | Render |
| Rating | Pass | Pass | Render |
| ParcelBooking | Pass | Pass | Render |
| ParcelPartyDetails | Pass | Pass | Map substitute |
| ParcelDetails | Pass | Pass | Render |
| ParcelVehicle | Pass | Pass | Map substitute |
| ParcelReview | Pass | Pass | Render |
| ParcelSchedule | Pass | Pass | Render |
| ParcelAddress | Pass | Pass | Render |
| ParcelTracking | Pass | Pass | Map substitute |
| ParcelDelivery | Pass | Pass | Map substitute |
| ParcelCancel | Pass | Pass | Render |
| ParcelPayment | Pass | Pass | Render |
| ParcelRating | Pass | Pass | Render |
| Intercity | Pass | Pass | Map substitute |
| ReserveForLater | Pass | Pass | Render |
| EditProfile | Pass | Pass | Render |
| LanguageSettings | Pass | Pass | Render |
| Accessibility | Pass | Pass | Render |
| SavedPlaces | Pass | Pass | Render |
| Help | Pass | Pass | Render |
| HelpTopic | Pass | Pass | Render |
| RaiseTicket | Pass | Pass | Render |
| Tickets | Pass | Pass | Render |
| Payments | Pass | Pass | Render |
| Wallet | Pass | Pass | Render |
| WalletTransactions | Pass | Pass | Render |
| Passbook | Pass | Pass | Render |
| Settings | Pass | Pass | Render |
| YellaCoins | Pass | Pass | Render |
| YellaCoinTransactions | Pass | Pass | Render |
| MyRides | Pass | Pass | Render |
| RideDetails | Pass | Pass | Render |
| Safety | Pass | Pass | Render |
| EmergencyContacts | Pass | Pass | Render |
| RideStreak | Pass | Pass | Render |
| ReferEarn | Pass | Pass | Render |
| YellaGames | Pass | Pass | Render |
| YellaGame | Pass | Pass | One sample game |
| MyRewards | Pass | Pass | Render |
| Notifications | Pass | Pass | Render |
| SharedAuto | Pass | Pass | Render |
| SosActive | Pass | Pass | Idle only, automatic trigger disabled |
| Chat | Pass | Pass | Render |

## Transparent tabs in the Android development build

Checked the app on Android 15 with three-button navigation at 440 dpi, using 1080 × 2340 and 880 × 1562 displays and test profiles. The development build included MapLibre. Each color was checked at the top and bottom, using the smaller display to exercise scrolling when the content fit on the larger one. The system buttons were dark with the wave visible behind them.

| Surface | Blue | Pink | Coverage |
| --- | --- | --- | --- |
| Ride (Home) | Pass | Pass | Native map, compact and expanded sheet, reward button clears tabs |
| Schedule Ride | Pass | Pass | Opens Search as before. Checked the header and last recent place with the keyboard dismissed. |
| Travel | Pass | Pass | Header and last row of tiles clear the system bars and tabs |
| Profile | Pass | Pass | Title scrolls away and Log out clears tabs |

The earlier Expo Go check also covered the Booking ride for popup in both colors. On Search, the yellow pin and all three Recent places pictures rendered. The keyboard covered the lower wave, which returned when dismissed. Other modal states were not checked individually.

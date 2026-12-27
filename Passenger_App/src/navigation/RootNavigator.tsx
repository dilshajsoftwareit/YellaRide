import { useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { Platform } from 'react-native';
import { stackLayout, sceneBase, ScreenWrapper } from './ScreenWrapper';
import { TripGamesProvider, TripGameLayout } from '../games/TripGameLayout';
import { YellaGamesScreen } from '../games/GameLibrary';
import { YellaGameScreen } from '../games/YellaGames';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import MyRewardsScreen from '../screens/profile/MyRewardsScreen';
import MyRatingScreen from '../screens/profile/MyRatingScreen';
import type { RootStackParamList } from './types';
import ReferEarnScreen from '../screens/profile/ReferEarnScreen';
import ChatScreen from '../screens/trip/ChatScreen';
import HelpScreen from '../screens/profile/HelpScreen';
import HelpTopicScreen from '../screens/profile/HelpTopicScreen';
import RaiseTicketScreen from '../screens/profile/RaiseTicketScreen';
import PaymentsScreen from '../screens/payments/PaymentsScreen';
import TicketsScreen from '../screens/profile/TicketsScreen';
import MyRidesScreen from '../screens/profile/MyRidesScreen';
import RideDetailsScreen from '../screens/profile/RideDetailsScreen';
import SharedAutoScreen from '../screens/services/SharedAutoScreen';
import WalletScreen from '../screens/payments/WalletScreen';
import WalletTransactionsScreen from '../screens/payments/WalletTransactionsScreen';
import PassbookScreen from '../screens/payments/PassbookScreen';
import SettingsScreen from '../screens/profile/SettingsScreen';
import YellaCoinsScreen from '../screens/profile/YellaCoinsScreen';
import YellaCoinTransactionsScreen from '../screens/profile/YellaCoinTransactionsScreen';
import SafetyScreen from '../screens/safety/SafetyScreen';
import EmergencyContactsScreen from '../screens/safety/EmergencyContactsScreen';
import SosActiveScreen from '../screens/safety/SosActiveScreen';
import SplashScreen, { type Startup } from '../screens/onboarding/SplashScreen';
import OffersScreen from '../screens/booking/OffersScreen';
import LanguageScreen from '../screens/onboarding/LanguageScreen';
import IntroScreen from '../screens/onboarding/IntroScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import WelcomeBackScreen from '../screens/auth/WelcomeBackScreen';
import OtpScreen from '../screens/auth/OtpScreen';
import ProfileSetupScreen from '../screens/auth/ProfileSetupScreen';
import PermissionsScreen from '../screens/auth/PermissionsScreen';
import NotificationPermissionsScreen from '../screens/auth/NotificationPermissionsScreen';
import SearchScreen from '../screens/booking/SearchScreen';
import RideSelectionScreen from '../screens/booking/RideSelectionScreen';
import MapPinScreen from '../screens/booking/MapPinScreen';
import MainTabs from './MainTabs';
import BookingConfirmScreen from '../screens/booking/BookingConfirmScreen';
import SearchingScreen from '../screens/booking/SearchingScreen';
import NoDriverScreen from '../screens/booking/NoDriverScreen';
import DriverAssignedScreen from '../screens/booking/DriverAssignedScreen';
import PaymentOptionsScreen from '../screens/booking/PaymentOptionsScreen';
import LiveTrackingScreen from '../screens/trip/LiveTrackingScreen';
import ShareTripScreen from '../screens/trip/ShareTripScreen';
import CancelRideScreen from '../screens/trip/CancelRideScreen';
import TripSummaryScreen from '../screens/trip/TripSummaryScreen';
import RewardProgressScreen from '../screens/home/RewardProgressScreen';
import NotificationsScreen from '../screens/profile/NotificationsScreen';
import RatingScreen from '../screens/trip/RatingScreen';
import ParcelBookingScreen from '../screens/services/ParcelOverviewScreen';
import ParcelPartyDetailsScreen from '../screens/services/ParcelPartyDetailsScreen';
import ParcelDetailsScreen from '../screens/services/ParcelDetailsScreen';
import ParcelVehicleScreen from '../screens/services/ParcelVehicleScreen';
import ParcelReviewScreen from '../screens/services/ParcelReviewScreen';
import ParcelAddressScreen from '../screens/services/ParcelAddressScreen';
import ParcelTrackingScreen from '../screens/services/ParcelTrackingScreen';
import ParcelDeliveryScreen from '../screens/services/ParcelDeliveryScreen';
import ParcelCancelScreen from '../screens/services/ParcelCancelScreen';
import ParcelPaymentScreen from '../screens/services/ParcelPaymentScreen';
import ParcelRatingScreen from '../screens/services/ParcelRatingScreen';
import ParcelScheduleScreen from '../screens/services/ParcelScheduleScreen';
import IntercityScreen from '../screens/services/IntercityScreen';
import IntercityReserveScreen from '../screens/services/IntercityReserveScreen';
import EditProfileScreen from '../screens/profile/EditProfileScreen';
import LanguageSettingsScreen from '../screens/profile/LanguageSettingsScreen';
import AccessibilityScreen from '../screens/profile/AccessibilityScreen';
import SavedPlacesScreen from '../screens/profile/SavedPlacesScreen';
import { ParcelDraftProvider } from '../context/ParcelDraftContext';
import { IntercityTripProvider } from '../context/IntercityTripContext';
import { RidePlanProvider } from '../context/RidePlanContext';
import AddStopsScreen from '../screens/booking/AddStopsScreen';
import PickupCheckScreen from '../screens/booking/PickupCheckScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootNavigator(startup: Startup) {
  const [launching, setLaunching] = useState(true);
  const reduced = useReducedMotion();
  return (
    <RidePlanProvider><IntercityTripProvider><ParcelDraftProvider><TripGamesProvider><Stack.Navigator
      initialRouteName="Splash"
      screenLayout={stackLayout}
      screenListeners={({ route }) => ({
        transitionEnd: () => { if (route.name !== 'Splash') setLaunching(false); },
      })}
      screenOptions={{
        headerShown: false,
        contentStyle: sceneBase,
        presentation: 'card',
        animation: reduced ? 'none' : launching ? 'fade' : Platform.OS === 'ios' ? 'simple_push' : 'slide_from_right',
        animationDuration: 250,
      }}
    >
      <Stack.Screen name="Splash">
        {props => <SplashScreen {...props} {...startup} />}
      </Stack.Screen>
      <Stack.Screen name="Language" component={LanguageScreen} />
      <Stack.Screen name="Intro" component={IntroScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="WelcomeBack" component={WelcomeBackScreen} />
      <Stack.Screen name="Otp" component={OtpScreen} />
      <Stack.Screen name="ProfileSetup" component={ProfileSetupScreen} />
      <Stack.Screen name="Permissions" component={PermissionsScreen} />
      <Stack.Screen name="NotificationPermissions" component={NotificationPermissionsScreen} />
      <Stack.Screen name="Main" component={MainTabs} />
      <Stack.Screen name="MyRating" component={MyRatingScreen} />
      <Stack.Screen name="Search" component={SearchScreen} />
      <Stack.Screen name="RideSelection" component={RideSelectionScreen} />
      <Stack.Screen name="AddStops" component={AddStopsScreen} />
      <Stack.Screen name="PickupCheck" component={PickupCheckScreen} />
      <Stack.Screen name="MapPin" component={MapPinScreen} />
      <Stack.Screen name="PaymentOptions" component={PaymentOptionsScreen} />
      <Stack.Screen name="Offers" component={OffersScreen} />
      <Stack.Screen name="BookingConfirm" component={BookingConfirmScreen} />
      <Stack.Screen name="Searching" component={SearchingScreen} options={{ gestureEnabled: false }} />
      <Stack.Screen name="NoDriver" component={NoDriverScreen} options={{ gestureEnabled: false }} />
      <Stack.Screen name="DriverAssigned" component={DriverAssignedScreen} options={{ gestureEnabled: false }} />
      <Stack.Screen name="LiveTracking" component={LiveTrackingScreen} options={{ gestureEnabled: false }} />
      <Stack.Screen name="ShareTrip" component={ShareTripScreen} />
      <Stack.Screen name="CancelRide" component={CancelRideScreen} />
      <Stack.Screen name="TripSummary" component={TripSummaryScreen} options={{ gestureEnabled: false }} />
      <Stack.Screen name="Rating" component={RatingScreen} options={{ gestureEnabled: false }} />
      <Stack.Screen name="ParcelBooking" component={ParcelBookingScreen} />
      <Stack.Screen name="ParcelPartyDetails" component={ParcelPartyDetailsScreen} />
      <Stack.Screen name="ParcelDetails" component={ParcelDetailsScreen} />
      <Stack.Screen name="ParcelVehicle" component={ParcelVehicleScreen} />
      <Stack.Screen name="ParcelReview" component={ParcelReviewScreen} />
      <Stack.Screen name="ParcelSchedule" component={ParcelScheduleScreen} />
      <Stack.Screen name="ParcelAddress" component={ParcelAddressScreen} />
      <Stack.Screen name="ParcelTracking" component={ParcelTrackingScreen} options={{ gestureEnabled: false }} />
      <Stack.Screen name="ParcelDelivery" component={ParcelDeliveryScreen} options={{ gestureEnabled: false }} />
      <Stack.Screen name="ParcelCancel" component={ParcelCancelScreen} />
      <Stack.Screen name="ParcelPayment" component={ParcelPaymentScreen} options={{ gestureEnabled: false }} />
      <Stack.Screen name="ParcelRating" component={ParcelRatingScreen} options={{ gestureEnabled: false }} />
      <Stack.Screen name="Intercity" component={IntercityScreen} />
      <Stack.Screen name="ReserveForLater" component={IntercityReserveScreen} options={{ gestureEnabled: false }} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
      <Stack.Screen name="LanguageSettings" component={LanguageSettingsScreen} />
      <Stack.Screen name="Accessibility" component={AccessibilityScreen} />
      <Stack.Screen name="SavedPlaces" component={SavedPlacesScreen} />
      <Stack.Screen name="Help" component={HelpScreen} />
      <Stack.Screen name="HelpTopic" component={HelpTopicScreen} />
      <Stack.Screen name="RaiseTicket" component={RaiseTicketScreen} />
      <Stack.Screen name="Tickets" component={TicketsScreen} />
      <Stack.Screen name="Payments" component={PaymentsScreen} />
      <Stack.Screen name="Wallet" component={WalletScreen} />
      <Stack.Screen name="WalletTransactions" component={WalletTransactionsScreen} />
      <Stack.Screen name="Passbook" component={PassbookScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
      <Stack.Screen name="YellaCoins" component={YellaCoinsScreen} />
      <Stack.Screen name="YellaCoinTransactions" component={YellaCoinTransactionsScreen} />
      <Stack.Screen name="MyRides" component={MyRidesScreen} />
      <Stack.Screen name="RideDetails" component={RideDetailsScreen} />
      <Stack.Screen name="Safety" component={SafetyScreen} />
      <Stack.Screen name="EmergencyContacts" component={EmergencyContactsScreen} />
      <Stack.Screen name="ReferEarn" component={ReferEarnScreen} />
      <Stack.Screen name="YellaGames" component={YellaGamesScreen} layout={({ route, children }) => (
        <ScreenWrapper route={route}><TripGameLayout>{children}</TripGameLayout></ScreenWrapper>
      )} />
      <Stack.Screen name="YellaGame" component={YellaGameScreen} layout={({ route, children }) => (
        <ScreenWrapper route={route}><TripGameLayout>{children}</TripGameLayout></ScreenWrapper>
      )} options={{ gestureEnabled: false }} />
      <Stack.Screen name="MyRewards" component={MyRewardsScreen} />
      <Stack.Screen name="RewardProgress" component={RewardProgressScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="SharedAuto" component={SharedAutoScreen} />
      <Stack.Screen name="SosActive" component={SosActiveScreen} options={{ gestureEnabled: false }} />
      <Stack.Screen name="Chat" component={ChatScreen} />
    </Stack.Navigator></TripGamesProvider></ParcelDraftProvider></IntercityTripProvider></RidePlanProvider>
  );
}
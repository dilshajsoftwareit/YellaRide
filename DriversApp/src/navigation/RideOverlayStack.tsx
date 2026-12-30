import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { Keyboard, PanResponder, Pressable, View, useWindowDimensions } from 'react-native';
import { AppButton, IconButton } from '../components';
import { getRidePanelTop, recenterRideMap, setRidePanelTop, toggleRideMapDemo, useRidePanelTop } from '../components/rideMapSignal';
import { isDemoMode } from '../config/policy';
import { useTranslation } from 'react-i18next';
import { DEFAULT_RIDE_PANEL_TOP, RIDE_PANEL_STOPS, snapPanelTop } from '../utils/ridePanelLayout';
import { useTheme } from '../hooks/useTheme';

import { ActiveTripScreen } from '../screens/ride/ActiveTripScreen';
import { ArrivedScreen } from '../screens/ride/ArrivedScreen';
import { CallScreen } from '../screens/ride/CallScreen';
import { CancelledScreen } from '../screens/ride/CancelledScreen';
import { ChatScreen } from '../screens/ride/ChatScreen';
import { NavigateToPickupScreen } from '../screens/ride/NavigateToPickupScreen';
import { PaymentScreen } from '../screens/ride/PaymentScreen';
import { TripCompletedScreen } from '../screens/ride/TripCompletedScreen';
import { VerifyRideScreen } from '../screens/ride/VerifyRideScreen';
import { useAppStore } from '../store/useAppStore';
import { RideStatus } from '../types';
import { RideOverlayStackParamList } from './types';

const Stack = createNativeStackNavigator<RideOverlayStackParamList>();

class RidePanelDragController {
  private dragStart = DEFAULT_RIDE_PANEL_TOP as number;
  private height = 1;
  readonly panHandlers = PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 5 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderGrant: () => { this.dragStart = getRidePanelTop(); },
    onPanResponderMove: (_, g) => setRidePanelTop(this.dragStart + g.dy / this.height),
    onPanResponderRelease: (_, g) => setRidePanelTop(snapPanelTop(this.dragStart + g.dy / this.height)),
    onPanResponderTerminate: () => setRidePanelTop(snapPanelTop(getRidePanelTop())),
  }).panHandlers;
  setHeight(height: number) { this.height = Math.max(height, 1); }
}

function resolveInitialRideRoute(): keyof RideOverlayStackParamList {
  const ride = useAppStore.getState().activeRide;
  if (!ride) return 'NavigateToPickup';
  switch (ride.status) {
    case RideStatus.ARRIVED:
      return 'Arrived';
    case RideStatus.STARTED:
      return 'ActiveTrip';
    case RideStatus.COMPLETED:
      return ride.paymentStatus === 'completed' ? 'Payment' : 'TripCompleted';
    default:
      return 'NavigateToPickup';
  }
}

export function RideOverlayStack() {
  const initialRoute = resolveInitialRideRoute();
  const completed = useAppStore(s => s.activeRide?.status === RideStatus.COMPLETED);
  const { colors } = useTheme();
  const { t } = useTranslation();
  const panelTop = useRidePanelTop();
  const { height } = useWindowDimensions();
  const [currentScreen, setCurrentScreen] = React.useState<string>(initialRoute);
  const [keyboardVisible, setKeyboardVisible] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const fullScreen = (currentScreen === 'VerifyRide' && keyboardVisible) || completed || ['Chat', 'Call', 'Cancelled', 'TripCompleted', 'Payment'].includes(currentScreen);
  useEffect(() => {
    setRidePanelTop(initialRoute === 'Arrived' ? RIDE_PANEL_STOPS[0] : DEFAULT_RIDE_PANEL_TOP);
    return () => setRidePanelTop(DEFAULT_RIDE_PANEL_TOP);
  }, [initialRoute]);
  const [drag] = useState(() => new RidePanelDragController());
  useEffect(() => { drag.setHeight(height); }, [drag, height]);
  const togglePanel = () => setRidePanelTop(panelTop <= RIDE_PANEL_STOPS[0] + 0.02 ? DEFAULT_RIDE_PANEL_TOP : RIDE_PANEL_STOPS[0]);

  return (
    <View style={{ flex: 1, paddingTop: fullScreen ? 0 : height * panelTop, backgroundColor: fullScreen ? colors.background : 'transparent' }} pointerEvents="box-none"><View style={{ flex: 1, backgroundColor: colors.surface, borderTopLeftRadius: fullScreen ? 0 : 16, borderTopRightRadius: fullScreen ? 0 : 16, overflow: 'hidden' }}>
    {!fullScreen ? <View style={{ paddingHorizontal: 14, paddingTop: 6, paddingBottom: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderColor: colors.border }}>
      <IconButton icon="LocateFixed" accessibilityLabel="Recenter route" onPress={recenterRideMap} />
      <View {...drag.panHandlers} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('ride.resizePanel')} onPress={togglePanel}
          style={{ minHeight: 44, minWidth: 76, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
          <View style={{ width: 42, height: 5, borderRadius: 3, backgroundColor: colors.borderStrong }} />
          <View style={{ width: 18, height: 2, borderRadius: 1, backgroundColor: colors.borderStrong }} />
        </Pressable>
      </View>
      {isDemoMode() ? <AppButton label="Demo drive" variant="ghost" size="compact" onPress={toggleRideMapDemo} /> : <View style={{ width: 44 }} />}
    </View> : null}
    <Stack.Navigator initialRouteName={initialRoute} screenOptions={{ headerShown: false, gestureEnabled: !completed }} screenListeners={({ route }) => ({ focus: () => { setCurrentScreen(route.name); if (route.name === 'Arrived' || route.name === 'VerifyRide') setRidePanelTop(RIDE_PANEL_STOPS[0]); } })}>
      <Stack.Screen name="NavigateToPickup" component={NavigateToPickupScreen} />
      <Stack.Screen name="Arrived" component={ArrivedScreen} />
      <Stack.Screen name="VerifyRide" component={VerifyRideScreen} />
      <Stack.Screen name="ActiveTrip" component={ActiveTripScreen} />
      <Stack.Screen name="TripCompleted" component={TripCompletedScreen} />
      <Stack.Screen name="Payment" component={PaymentScreen} />
      <Stack.Screen name="Cancelled" component={CancelledScreen} />
      <Stack.Screen name="Chat" component={ChatScreen} />
      <Stack.Screen name="Call" component={CallScreen} />
    </Stack.Navigator></View></View>
  );
}

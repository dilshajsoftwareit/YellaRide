import { maintainGames } from './src/games/rewards';
import { useStreakLifecycle } from './src/services/day31Reward';
import { useEffect, useState } from 'react';
import { useFonts } from 'expo-font';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { ActivityIndicator, AppState, Button, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { NavigationBar } from 'expo-navigation-bar';
import RootNavigator from './src/navigation/RootNavigator';
import { navigationRef } from './src/navigation/navigationRef';
import NotificationBanner from './src/components/NotificationBanner';
import { ThemeProvider, useAppTheme } from './src/theme/ThemeProvider';
import { colors } from './src/theme/colors';
import { LanguageProvider, useLanguage } from './src/i18n/LanguageProvider';
import { PickupProvider } from './src/context/PickupContext';
import { flushDueReminders, setupReminders } from './src/services/reminders';
import { resyncReminders } from './src/services/scheduled';

setupReminders();

const AUTH_SCREENS = ['Splash', 'Language', 'Intro', 'Login', 'Otp', 'ProfileSetup', 'Permissions', 'NotificationPermissions'];

// Opens My Rides > Upcoming. If the app was closed, it waits until the sign-in screens are done.
function openUpcoming() {
  let tries = 0;
  const timer = setInterval(() => {
    tries += 1;
    const route = navigationRef.isReady() ? navigationRef.getCurrentRoute()?.name : undefined;
    if (route && !AUTH_SCREENS.includes(route)) {
      clearInterval(timer);
      navigationRef.navigate('MyRides', { tab: 'upcoming' });
    } else if (tries > 40) {
      clearInterval(timer);
    }
  }, 500);
}

// A tapped reminder is handled once, even if the phone reports it again on the next start.
async function handleTap(response: Notifications.NotificationResponse | null | undefined) {
  if (!response) return;
  if (response.notification.request.content.data?.kind !== 'reminder') return;
  const id = response.notification.request.identifier;
  if ((await AsyncStorage.getItem('lastHandledReminderTap')) === id) return;
  await AsyncStorage.setItem('lastHandledReminderTap', id);
  openUpcoming();
}

// Keeps reminders in step with the app: no screen is drawn here.
function ReminderBridge() {
  useEffect(() => {
    const refresh = async () => {
      void maintainGames().catch(console.warn);
      await flushDueReminders();
      await resyncReminders();
    };
    void refresh();
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    // While the app is open, check every 15 seconds, so the pop-up shows on time
    // even if the phone does not deliver the notification event.
    const ticker = setInterval(() => {
      if (AppState.currentState === 'active') void flushDueReminders();
    }, 15000);
    // A reminder arrived while the app is open: add it to the list and show the pop-up.
    const received = Notifications.addNotificationReceivedListener(() => {
      void flushDueReminders();
    });
    const tapped = Notifications.addNotificationResponseReceivedListener((response) => {
      void handleTap(response);
    });
    Notifications.getLastNotificationResponseAsync()
      .then((response) => handleTap(response))
      .catch(() => undefined);
    return () => {
      clearInterval(ticker);
      appState.remove();
      received.remove();
      tapped.remove();
    };
  }, []);
  return null;
}

const iconFonts = { ...Ionicons.font, ...MaterialCommunityIcons.font };

// Older development builds still need to fetch these fonts. Handle errors
// here before individual vector icons can start unhandled downloads.
function IconStartup({ retry }: { retry: () => void }) {
  const [loaded, error] = useFonts(iconFonts);
  if (loaded) return <ThemedApp />;
  return (
    <View style={{ flex: 1, backgroundColor: '#FFFFFF', padding: 24, justifyContent: 'center', alignItems: 'center', gap: 16 }}>
      {error ? (
        <>
          <Text accessibilityRole="alert" style={{ color: '#0B1F3A', textAlign: 'center' }}>
            {__DEV__ ? 'Could not load icons. Check the connection to Metro and try again.' : 'Could not load app icons. Please try again.'}
          </Text>
          <Button title="Try again" onPress={retry} color="#0056FF" />
        </>
      ) : <ActivityIndicator color="#0056FF" />}
    </View>
  );
}

export default function App() {
  const [attempt, setAttempt] = useState(0);
  useStreakLifecycle();
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <LanguageProvider>
            <PickupProvider><IconStartup key={attempt} retry={() => setAttempt(n => n + 1)} /></PickupProvider>
          </LanguageProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function ThemedApp() {
  const { dark, ready } = useAppTheme();
  const { ready: languageReady } = useLanguage();
  if (!ready || !languageReady) return null;
  const base = dark ? DarkTheme : DefaultTheme;
  const navigationTheme = { ...base, colors: { ...base.colors, primary: colors.power, background: '#FFFFFF', card: colors.surface, text: colors.ink, border: colors.border, notification: colors.danger } };
  return (
    <>
      <NavigationContainer ref={navigationRef} theme={navigationTheme}>
        <RootNavigator />
        <NotificationBanner />
      </NavigationContainer>
      <ReminderBridge />
      <StatusBar style="dark" />
      <NavigationBar style="dark" />
    </>
  );
}
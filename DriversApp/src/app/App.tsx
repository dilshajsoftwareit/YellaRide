import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFonts } from 'expo-font';
import React, { useEffect, useState } from 'react';
import { AppState, StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import '../i18n';
import { ToastHost } from '../components';
import { RootNavigator } from '../navigation/RootNavigator';
import { LoadingScreen } from '../screens/auth/LoadingScreen';
import { SplashScreen } from '../screens/auth/SplashScreen';
import { useAppStore } from '../store/useAppStore';

/** How long the first loading screen stays up (ms). */
const LOADING_MIN_MS = 2200;
/** How long the animated splash plays before the app opens (ms). */
const SPLASH_MIN_MS = 3200;
/** If the phone closed the app while it was in the background, coming back within this
 * time skips the long intro so the driver is back in the app in about a second. */
const QUICK_RESUME_WINDOW_MS = 30 * 60 * 1000;
const QUICK_LOADING_MS = 500;
const LAST_ACTIVE_KEY = 'yellaride-last-active-at';

export function AppRoot() {
  const [fontsReady, fontError] = useFonts({
    Anton: require('../../assets/fonts/Anton-Regular.ttf'),
    Inter: require('../../assets/fonts/Inter.ttf'),
  });
  const themeMode = useAppStore((s) => s.themeMode);
  const [loadingTimeElapsed, setLoadingTimeElapsed] = useState(false);
  const [splashComplete, setSplashComplete] = useState(false);
  // null while we check whether this is a quick return; true skips the long intro.
  const [quickResume, setQuickResume] = useState<boolean | null>(null);
  const startupReady = loadingTimeElapsed && (fontsReady || Boolean(fontError));

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(LAST_ACTIVE_KEY)
      .then((value) => {
        if (!alive) return;
        const last = Number(value);
        setQuickResume(Number.isFinite(last) && last > 0 && Date.now() - last < QUICK_RESUME_WINDOW_MS);
      })
      .catch(() => {
        if (alive) setQuickResume(false);
      });
    const remember = () => {
      void AsyncStorage.setItem(LAST_ACTIVE_KEY, String(Date.now())).catch(() => undefined);
    };
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') remember();
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (quickResume === null) return;
    const timer = setTimeout(
      () => setLoadingTimeElapsed(true),
      quickResume ? QUICK_LOADING_MS : LOADING_MIN_MS,
    );
    return () => clearTimeout(timer);
  }, [quickResume]);

  useEffect(() => {
    if (!startupReady || quickResume) return;
    const timer = setTimeout(() => setSplashComplete(true), SPLASH_MIN_MS);
    return () => clearTimeout(timer);
  }, [startupReady, quickResume]);

  useEffect(() => {
    // Ensure hydration flag becomes true even if storage has no prior persisted entry
    const timer = setTimeout(() => {
      if (!useAppStore.getState().isHydrated) {
        useAppStore.setState({ isHydrated: true });
      }
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={themeMode === 'dark' ? 'light-content' : 'dark-content'} />
      {!startupReady ? (
        <LoadingScreen />
      ) : !quickResume && !splashComplete ? (
        <SplashScreen />
      ) : (
        <>
          <RootNavigator />
          <ToastHost />
        </>
      )}
    </SafeAreaProvider>
  );
}
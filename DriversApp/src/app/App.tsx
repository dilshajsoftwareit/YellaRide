import React, { useEffect } from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import '../i18n';
import { ToastHost } from '../components';
import { RootNavigator } from '../navigation/RootNavigator';
import { useAppStore } from '../store/useAppStore';

export function AppRoot() {
  const themeMode = useAppStore((s) => s.themeMode);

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
      <RootNavigator />
      <ToastHost />
    </SafeAreaProvider>
  );
}

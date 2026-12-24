import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../theme/ThemeProvider';
import { AppBackground, profilePages } from '../theme/AppBackground';

export const tabBarHeight = 64;
export const sceneBase = { backgroundColor: '#FFFFFF' };

type ScreenProps = { route: { name: string }; children: ReactNode; tab?: boolean };

export function ScreenWrapper({ route, children, tab }: ScreenProps) {
  const { profileTheme } = useAppTheme();
  const [loaded, setLoaded] = useState<string>();
  const wallpaper = profileTheme.wallpaper;
  const waitForWave = profilePages.has(route.name) && loaded !== wallpaper;
  const insets = useSafeAreaInsets();
  // Pages already handle their own status bar and content insets. Reserve the
  // floating tab area inside the wallpaper so it extends to the bottom edge.
  return (
    <View collapsable={false} style={styles.screen}>
      {route.name !== 'Main' && <AppBackground routeName={route.name} onReady={waitForWave ? () => setLoaded(wallpaper) : undefined} />}
      <View style={[styles.content, tab && { paddingBottom: tabBarHeight + insets.bottom }]}>
        {!waitForWave && children}
      </View>
    </View>
  );
}

export function stackLayout({ route, children }: ScreenProps) {
  return <ScreenWrapper route={route}>{children}</ScreenWrapper>;
}

export function tabLayout({ route, children }: ScreenProps) {
  return <ScreenWrapper route={route} tab>{children}</ScreenWrapper>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, ...sceneBase, overflow: 'hidden' },
  content: { flex: 1 },
});

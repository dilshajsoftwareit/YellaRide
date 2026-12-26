import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../theme/ThemeProvider';
import { ThemedBackground, profilePages } from '../theme/AppBackground';

export const tabBarHeight = 68;
export const tabBarGap = 10;
export const tabBarSpace = tabBarHeight + tabBarGap;
export const sceneBase = { backgroundColor: '#FFFFFF' };

type ScreenProps = { route: { name: string }; children: ReactNode };

export function ScreenWrapper({ route, children }: ScreenProps) {
  const { profileTheme } = useAppTheme();
  const [loaded, setLoaded] = useState<string>();
  const wallpaper = profileTheme.wallpaper;
  // Keep the notification list and its selected filter mounted during profile updates.
  const waitForWave = profilePages.has(route.name) && route.name !== 'Notifications' && loaded !== wallpaper;
  return (
    <View collapsable={false} style={styles.screen}>
      {route.name !== 'Main' && <ThemedBackground routeName={route.name} onReady={waitForWave ? () => setLoaded(wallpaper) : undefined} />}
      <View style={styles.content}>
        {!waitForWave && children}
      </View>
    </View>
  );
}

export function stackLayout({ route, children }: ScreenProps) {
  return <ScreenWrapper route={route}>{children}</ScreenWrapper>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, ...sceneBase, overflow: 'hidden' },
  content: { flex: 1 },
});

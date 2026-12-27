import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { ThemedBackground } from '../theme/AppBackground';

export const tabBarHeight = 68;
export const tabBarGap = 10;
export const tabBarSpace = tabBarHeight + tabBarGap;
export const sceneBase = { backgroundColor: '#FFFFFF' };

type ScreenProps = { route: { name: string }; children: ReactNode };

export function ScreenWrapper({ route, children }: ScreenProps) {
  return (
    <View collapsable={false} style={styles.screen}>
      {route.name !== 'Main' && <ThemedBackground routeName={route.name} />}
      <View style={styles.content}>
        {children}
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

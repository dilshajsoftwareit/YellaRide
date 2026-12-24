import React, { useState } from 'react';
import { registerRootComponent } from 'expo';
import { ScrollView, View, StyleSheet } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ShoppingTabBar, shoppingBarSpace, type ShoppingTab } from './src/components/ui/ShoppingTabBar';

function LoadingPage() {
  const [active, setActive] = useState<ShoppingTab>('Minutes');
  const { top, bottom } = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: 'white' }}>
      <ScrollView key={active} accessibilityLabel={active + ' loading'} contentContainerStyle={{
        paddingHorizontal: 16, paddingTop: top + 12, gap: 12, paddingBottom: bottom + shoppingBarSpace + 16,
      }}>
        <View style={styles.row}>
          <View style={{ flex: 1, gap: 6 }}>
            <View style={[styles.block, { width: 72, height: 24 }]} />
            <View style={[styles.block, { width: '70%', height: 16 }]} />
          </View>
          <View style={[styles.block, { width: 48, height: 26 }]} />
          <View style={[styles.block, { width: 28, height: 28 }]} />
        </View>
        <View style={[styles.block, { height: 44 }]} />
        <View style={[styles.row, { marginVertical: 4 }]}>
          {Array.from({ length: 5 }, (_, i) => (
            <View key={i} style={{ flex: 1, gap: 8, alignItems: 'center' }}>
              <View style={[styles.block, { width: '80%', height: 30, borderRadius: 8 }]} />
              <View style={[styles.block, { width: '72%', height: 10 }]} />
            </View>
          ))}
        </View>
        {[0, 1, 2, 3].map(i => <View key={i} style={[styles.block, { height: 250 }]} />)}
      </ScrollView>
      <ShoppingTabBar active={active} onSelect={setActive} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  block: { backgroundColor: '#E9E9E9', borderRadius: 16 },
});

registerRootComponent(() => <SafeAreaProvider><LoadingPage /></SafeAreaProvider>);

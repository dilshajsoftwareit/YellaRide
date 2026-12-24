import { Animated, Pressable, Text, View, StyleSheet } from 'react-native';
import { useEffect, useState, type ReactNode } from 'react';
export const blue = '#075BF5',
  navy = '#0B1F3A',
  gold = '#FFC107',
  mint = '#AFF3CE';
export const s = StyleSheet.create({
  title: { fontSize: 21, fontWeight: '800', color: navy, textAlign: 'center' },
  label: { fontSize: 16, fontWeight: '600', color: navy, textAlign: 'center' },
  button: {
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: blue,
    minHeight: 48,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  card: {
    backgroundColor: 'white',
    borderRadius: 22,
    padding: 16,
    gap: 12,
    shadowOpacity: 0.09,
    shadowRadius: 8,
    elevation: 3,
  },
  center: { alignItems: 'center', gap: 14 },
});
export function Button({
  label,
  press,
  bg = blue,
  disabled = false,
}: {
  label: string;
  press: () => void;
  bg?: string;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      style={({ pressed }) => [
        s.button,
        { backgroundColor: bg, opacity: disabled ? 0.48 : pressed ? 0.75 : 1 },
      ]}
      onPress={press}
    >
      <Text style={[s.label, { color: bg === gold ? navy : 'white' }]}>{label}</Text>
    </Pressable>
  );
}
export function Pop({ children }: { children: ReactNode }) {
  const [scale] = useState(() => new Animated.Value(0.75));
  useEffect(() => {
    const anim = Animated.spring(scale, { toValue: 1, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [scale]);
  return <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>;
}
export function Grid({ n, size, children }: { n: number; size: number; children: ReactNode }) {
  return <View style={{ width: n * size, flexDirection: 'row', flexWrap: 'wrap' }}>{children}</View>;
}

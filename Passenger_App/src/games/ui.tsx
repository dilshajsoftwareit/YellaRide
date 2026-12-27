import { useAppTheme } from '../theme/ThemeProvider';
import { Animated, Pressable, Text, View, StyleSheet } from 'react-native';
import { useEffect, useState, type ReactNode } from 'react';
export const navy = '#0B1F3A';
export const s = StyleSheet.create({
  title: { fontSize: 21, fontWeight: '800', color: navy, textAlign: 'center' },
  label: { fontSize: 16, fontWeight: '600', color: navy, textAlign: 'center' },
  button: {
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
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
  disabled = false,
}: {
  label: string;
  press: () => void;
  disabled?: boolean;
}) {
  const { profileTheme: theme } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      style={({ pressed }) => [
        s.button,
        { backgroundColor: theme.buttonFill, opacity: disabled ? 0.48 : pressed ? 0.75 : 1 },
      ]}
      onPress={press}
    >
      <Text style={[s.label, { color: theme.navy }]}>{label}</Text>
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

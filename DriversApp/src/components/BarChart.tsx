import { useUiText } from '../i18n/useUiText';
import React, { useEffect, useState } from 'react';
import { Animated, Easing, Text, View } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { useReducedEffects } from './glass/GlassBackground';

export interface BarDatum {
  label: string;
  value: number;
  highlight?: boolean;
}

function formatValue(v: number): string | number {
  return v >= 1000 ? `${(v / 1000).toFixed(1)}k` : Math.round(v);
}

function Bar({
  d,
  index,
  max,
  trackHeight,
  reduced,
}: {
  d: BarDatum;
  index: number;
  max: number;
  trackHeight: number;
  reduced: boolean;
}) {
  const { colors, typography } = useTheme();
  const target = Math.max(10, (trackHeight * d.value) / max);

  const [height] = useState(() => new Animated.Value(0));
  const [count] = useState(() => new Animated.Value(0));
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (reduced) {
      height.setValue(target);
      count.setValue(d.value);
      return;
    }
    const id = count.addListener(({ value }) => setShown(value));
    // Bars keep their slot between Today / Week / Month, so they slide
    // from the old height to the new one instead of re-appearing.
    const a = Animated.parallel([
      Animated.spring(height, {
        toValue: target,
        delay: index * 40,
        damping: 14,
        stiffness: 140,
        mass: 0.9,
        useNativeDriver: false,
      }),
      Animated.timing(count, {
        toValue: d.value,
        delay: index * 40,
        duration: 750,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
    ]);
    a.start();
    return () => {
      a.stop();
      count.removeListener(id);
    };
  }, [target, d.value, index, reduced, height, count]);

  return (
    <View
      style={{
        flex: 1,
        minWidth: 0,
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: 8,
      }}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[
          typography.caption,
          {
            fontSize: 9,
            fontVariant: ['tabular-nums'],
            color: d.highlight ? colors.textPrimary : colors.textMuted,
            fontWeight: d.highlight ? '600' : '500',
          },
        ]}
      >
        {formatValue(reduced ? d.value : shown)}
      </Text>
      <Animated.View
        style={{
          height,
          width: 16,
          maxWidth: '80%',
          borderRadius: 8,
          overflow: 'hidden',
          backgroundColor: d.highlight ? colors.primary : colors.chartBar,
        }}
      />
      <Text
        numberOfLines={1}
        style={[
          typography.caption,
          {
            fontSize: 10,
            color: d.highlight ? colors.textPrimary : colors.textMuted,
            fontWeight: d.highlight ? '600' : '500',
          },
        ]}
      >
        {d.label}
      </Text>
    </View>
  );
}

export function BarChart({ data, height = 172 }: { data: BarDatum[]; height?: number }) {
  const ui = useUiText();
  const reduced = useReducedEffects();
  const max = Math.max(1, ...data.map((d) => d.value));
  const trackHeight = height - 56;
  return (
    <View
      accessibilityLabel={ui("Earnings chart")}
      style={{ flexDirection: 'row', gap: 8, paddingTop: 8, minHeight: height }}
    >
      {data.map((d, i) => (
        // keyed by slot (not label) so bars slide between periods
        <Bar
          key={`bar-${i}`}
          d={d}
          index={i}
          max={max}
          trackHeight={trackHeight}
          reduced={reduced}
        />
      ))}
    </View>
  );
}
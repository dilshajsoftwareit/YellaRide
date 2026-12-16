import React, { useEffect, useState } from 'react';
import { Animated, Easing, Text, View } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { useReducedEffects } from './glass/GlassBackground';
import { GlassSurface } from './glass/GlassSurface';
import { ProgressBar } from './ProgressBar';

/* ---------- number rolling helpers ---------- */

const NUMBER_RE = /\d[\d,]*(?:\.\d+)?/;

interface ParsedAmount {
  prefix: string;
  suffix: string;
  value: number;
  decimals: number;
  grouped: boolean;
  indian: boolean;
}

/** Splits "₹1,23,456.50 earned" into prefix "₹", number, suffix " earned". */
function parseAmount(text: string): ParsedAmount | null {
  const m = NUMBER_RE.exec(text);
  if (!m) return null;
  const raw = m[0];
  return {
    prefix: text.slice(0, m.index),
    suffix: text.slice(m.index + raw.length),
    value: parseFloat(raw.replace(/,/g, '')),
    decimals: raw.includes('.') ? raw.length - raw.indexOf('.') - 1 : 0,
    grouped: raw.includes(','),
    indian: /\d,\d{2},/.test(raw),
  };
}

/** Re-applies the original text's grouping style (1,23,456 or 123,456). */
function formatNumber(v: number, p: ParsedAmount): string {
  const fixed = Math.max(0, v).toFixed(p.decimals);
  const [int, dec] = fixed.split('.');
  let grouped = int;
  if (p.grouped && int.length > 3) {
    const last3 = int.slice(-3);
    const rest = int.slice(0, -3);
    grouped = p.indian
      ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${last3}`
      : int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  return dec !== undefined ? `${grouped}.${dec}` : grouped;
}

/** Returns text that rolls from its last shown value to the new one. */
function useRollingText(text: string, reduced: boolean): string {
  const [anim] = useState(() => new Animated.Value(0));
  const [display, setDisplay] = useState(() => {
    const initial = parseAmount(text);
    return initial && !reduced
      ? initial.prefix + formatNumber(0, initial) + initial.suffix
      : text;
  });

  useEffect(() => {
    const p = parseAmount(text);
    if (!p || reduced) {
      anim.setValue(p ? p.value : 0);
      return;
    }
    const id = anim.addListener(({ value }) => {
      setDisplay(p.prefix + formatNumber(value, p) + p.suffix);
    });
    const a = Animated.timing(anim, {
      toValue: p.value,
      duration: 850,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    a.start(({ finished }) => {
      if (finished) setDisplay(text);
    });
    return () => {
      a.stop();
      anim.removeListener(id);
    };
  }, [text, reduced, anim]);

  if (reduced || !parseAmount(text)) return text;
  return display;
}

/** Hero balance card: deep steel-blue surface, clear amount, thin goal progress. */
export function ReferenceBalance({
  label,
  amount,
  subtitle,
  metric,
  progress,
  goal,
}: {
  label: string;
  amount: string;
  subtitle?: string;
  metric?: { label: string; value: string };
  progress?: number;
  goal?: string;
}) {
  const { colors, typography } = useTheme();
  const reduced = useReducedEffects();
  const amountText = useRollingText(amount, reduced);
  const metricText = useRollingText(metric?.value ?? '', reduced);

  return (
    <GlassSurface variant="ink" padding={22} style={{ gap: 10, marginBottom: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'stretch', gap: 14 }}>
        <View style={{ flex: 2, gap: 6 }}>
          <Text style={[typography.caption, { color: colors.onInkMuted }]}>{label}</Text>
          <Text
            accessibilityLabel={amount}
            style={[
              typography.largeNumber,
              {
                color: colors.onInk,
                fontSize: 38,
                lineHeight: 44,
                // equal-width digits so the number doesn't shake while rolling
                fontVariant: ['tabular-nums'],
              },
            ]}
          >
            {amountText}
          </Text>
        </View>
        {metric ? (
          <View
            style={{
              flex: 1,
              minWidth: 0,
              borderLeftWidth: 1,
              borderColor: colors.inkBorder,
              paddingLeft: 14,
              justifyContent: 'space-between',
              gap: 4,
            }}
          >
            <Text style={[typography.caption, { color: colors.onInkMuted }]}>{metric.label}</Text>
            <Text
              accessibilityLabel={metric.value}
              style={[
                typography.mediumNumber,
                {
                  color: colors.goldOnInk,
                  fontSize: 24,
                  lineHeight: 30,
                  fontVariant: ['tabular-nums'],
                },
              ]}
            >
              {metricText}
            </Text>
          </View>
        ) : null}
      </View>
      {subtitle ? (
        <Text style={[typography.caption, { color: colors.onInkMuted }]}>{subtitle}</Text>
      ) : null}
      {progress !== undefined ? (
        <View style={{ gap: 8, marginTop: 6 }}>
          <ProgressBar progress={progress} tone="powder" height={6} />
          <Text style={[typography.caption, { color: colors.onInkMuted }]}>{goal}</Text>
        </View>
      ) : null}
    </GlassSurface>
  );
}
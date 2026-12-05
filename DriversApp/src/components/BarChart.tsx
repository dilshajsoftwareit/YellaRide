import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../theme';
import { useReducedEffects } from './glass/GlassBackground';

const AnimatedPath = Animated.createAnimatedComponent(Path);

export interface BarDatum {
  label: string;
  value: number;
  highlight?: boolean;
}

interface BarChartProps {
  data: BarDatum[];
  height?: number;
}

function buildSmoothCurve(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

/**
 * Drivio combo chart:
 * Dense thin vertical rounded grey bars + draw-in animated blue (#2F7BFF) & yellow (#F5C542) curves,
 * with soft pill day labels underneath (today highlighted).
 */
export function BarChart({ data, height = 166 }: BarChartProps) {
  const { colors, radii, spacing, typography } = useTheme();
  const reduced = useReducedEffects();
  const [drawAnim] = useState(() => new Animated.Value(reduced ? 1 : 0));

  useEffect(() => {
    if (reduced) {
      drawAnim.setValue(1);
      return;
    }
    drawAnim.setValue(0);
    Animated.timing(drawAnim, {
      toValue: 1,
      duration: 650,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [drawAnim, reduced]);

  const maxVal = Math.max(1, ...data.map((d) => d.value));
  const svgW = 320;
  const svgH = Math.max(100, height - 42);
  const count = Math.max(1, data.length);
  const colW = svgW / count;

  const subBarCount = count * 4;
  const subStep = svgW / subBarCount;
  const slimBarW = 4.2;

  const bluePoints = data.map((item, idx) => {
    const ratio = item.value / maxVal;
    const x = colW * idx + colW / 2;
    const y = Math.max(16, svgH - 8 - ratio * (svgH - 28));
    return { x, y };
  });

  const yellowPoints = data.map((item, idx) => {
    const prev = data[Math.max(0, idx - 1)].value;
    const next = data[Math.min(data.length - 1, idx + 1)].value;
    const altRatio = ((item.value * 0.42 + prev * 0.34 + next * 0.24) / maxVal) * 0.82;
    const x = colW * idx + colW / 2;
    const y = Math.max(20, svgH - 8 - altRatio * (svgH - 30));
    return { x, y };
  });

  const dashOffset = drawAnim.interpolate({ inputRange: [0, 1], outputRange: [520, 0] });

  return (
    <View style={{ paddingTop: spacing.xs }}>
      <Svg width="100%" height={svgH} viewBox={`0 0 ${svgW} ${svgH}`} preserveAspectRatio="none">
        {Array.from({ length: subBarCount }).map((_, i) => {
          const dayIdx = Math.min(count - 1, Math.floor(i / 4));
          const nextIdx = Math.min(count - 1, dayIdx + 1);
          const frac = (i % 4) / 4;
          const interp = data[dayIdx].value * (1 - frac) + data[nextIdx].value * frac;
          const wave = ((i % 3) - 1) * 0.08;
          const norm = Math.max(0.18, Math.min(1, interp / maxVal + wave));
          const barHeight = Math.max(14, Math.round(norm * (svgH - 12)));
          const x = subStep * i + (subStep - slimBarW) / 2;
          return (
            <Rect
              key={`slim-${i}`}
              x={x}
              y={svgH - barHeight}
              width={slimBarW}
              height={barHeight}
              rx={2.1}
              fill={colors.chartBar}
              opacity={0.78}
            />
          );
        })}

        <AnimatedPath
          d={buildSmoothCurve(yellowPoints)}
          fill="none"
          stroke={colors.chartYellow}
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeDasharray={[520, 520]}
          strokeDashoffset={dashOffset}
        />
        <AnimatedPath
          d={buildSmoothCurve(bluePoints)}
          fill="none"
          stroke={colors.primary}
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeDasharray={[520, 520]}
          strokeDashoffset={dashOffset}
        />

        {yellowPoints.map((pt, idx) => (
          <Circle
            key={`ydot-${idx}`}
            cx={pt.x}
            cy={pt.y}
            r={3.2}
            fill={colors.surfaceElevated}
            stroke={colors.chartYellow}
            strokeWidth={1.8}
          />
        ))}
        {bluePoints.map((pt, idx) => (
          <Circle
            key={`bdot-${idx}`}
            cx={pt.x}
            cy={pt.y}
            r={3.8}
            fill={colors.primary}
            stroke={colors.surfaceElevated}
            strokeWidth={1.6}
          />
        ))}
      </Svg>

      <View style={[styles.labelRow, { marginTop: spacing.xs }]}>
        {data.map((item) => (
          <View key={item.label} style={styles.col}>
            <View
              style={[
                styles.dayPill,
                {
                  borderRadius: radii.pill,
                  backgroundColor: item.highlight ? colors.primarySoft : colors.glassTile,
                  borderColor: item.highlight ? colors.primary : colors.glassBorder,
                },
              ]}
            >
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                numberOfLines={1}
                style={[
                  typography.caption,
                  {
                    color: item.highlight ? colors.primaryDark : colors.textSecondary,
                    fontWeight: item.highlight ? '700' : '500',
                    fontSize: 11,
                  },
                ]}
              >
                {item.label}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  col: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
  },
  dayPill: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

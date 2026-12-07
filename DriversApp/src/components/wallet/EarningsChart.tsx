import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../../theme';

export interface EarningsDeductionBar {
  label: string;
  earnedPaise: number;
  deductionPaise: number;
}

function buildCurve(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

export function EarningsChart({ data }: { data: EarningsDeductionBar[] }) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const maxVal = Math.max(100, ...data.map((d) => Math.max(d.earnedPaise, d.deductionPaise)));
  const svgW = 320;
  const chartHeight = 124;
  const count = Math.max(1, data.length);
  const colW = svgW / count;
  const barW = Math.min(20, colW * 0.45);

  const earnedPts = data.map((item, idx) => ({
    x: colW * idx + colW / 2,
    y: Math.max(10, chartHeight - 6 - (item.earnedPaise / maxVal) * (chartHeight - 20)),
  }));
  const dedPts = data.map((item, idx) => ({
    x: colW * idx + colW / 2,
    y: Math.max(14, chartHeight - 6 - (item.deductionPaise / maxVal) * (chartHeight - 20)),
  }));

  return (
    <View style={{ gap: spacing.xs }}>
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: colors.primary }]} />
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, { color: colors.textSecondary }]}
          >
            {t('wallet.home.legendEarned')}
          </Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: colors.chartYellow }]} />
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, { color: colors.textSecondary }]}
          >
            {t('wallet.home.legendDeductions')}
          </Text>
        </View>
      </View>

      <Svg width="100%" height={chartHeight} viewBox={`0 0 ${svgW} ${chartHeight}`} preserveAspectRatio="none">
        {data.map((item, idx) => {
          const earnH = Math.max(8, Math.round((item.earnedPaise / maxVal) * (chartHeight - 16)));
          const x = colW * idx + (colW - barW) / 2;
          return (
            <Rect
              key={`bg-${item.label}`}
              x={x}
              y={chartHeight - earnH}
              width={barW}
              height={earnH}
              rx={8}
              fill={colors.chartBar}
            />
          );
        })}
        <Path
          d={buildCurve(dedPts)}
          fill="none"
          stroke={colors.chartYellow}
          strokeWidth={2.5}
          strokeLinecap="round"
        />
        <Path
          d={buildCurve(earnedPts)}
          fill="none"
          stroke={colors.primary}
          strokeWidth={2.8}
          strokeLinecap="round"
        />
        {dedPts.map((pt, i) => (
          <Circle
            key={`dy-${i}`}
            cx={pt.x}
            cy={pt.y}
            r={3.5}
            fill={colors.surfaceElevated}
            stroke={colors.chartYellow}
            strokeWidth={2}
          />
        ))}
        {earnedPts.map((pt, i) => (
          <Circle
            key={`de-${i}`}
            cx={pt.x}
            cy={pt.y}
            r={3.8}
            fill={colors.surfaceElevated}
            stroke={colors.primary}
            strokeWidth={2.2}
          />
        ))}
      </Svg>

      <View style={styles.barsRow}>
        {data.map((item) => (
          <View key={item.label} style={styles.col}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textMuted }]}
            >
              {item.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  legendRow: {
    flexDirection: 'row',
    gap: 16,
    justifyContent: 'flex-end',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  col: {
    flex: 1,
    alignItems: 'center',
  },
});

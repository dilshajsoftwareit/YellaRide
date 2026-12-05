import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../theme';
import { ArcDial } from './glass/ArcDial';
import { GlassSurface } from './glass/GlassSurface';
import { IconName } from './Icon';
import { IconBadge } from './IconBadge';
import { ProgressBar } from './ProgressBar';

interface StatTileProps {
  label: string;
  value: string;
  icon: IconName;
  tone?: 'primary' | 'accent' | 'online';
  progress?: number;
  barProgress?: number;
  progressCaption?: string;
  sparkline?: number[];
  deltaText?: string;
  compactColumns?: boolean;
  ringSize?: number;
  onPress?: () => void;
  style?: ViewStyle;
}

/** Full-width Drivio glass stat tile supporting 2-column wide tiles and 3-column compact tiles. */
export function StatTile({
  label,
  value,
  icon,
  tone = 'primary',
  progress,
  barProgress,
  progressCaption,
  sparkline,
  deltaText,
  compactColumns = false,
  ringSize,
  onPress,
  style,
}: StatTileProps) {
  const { colors, spacing, typography } = useTheme();
  const maxSpark = sparkline ? Math.max(1, ...sparkline) : 1;
  const resolvedRing = ringSize ?? (compactColumns ? 42 : 64);

  const sparkSvg =
    sparkline && sparkline.length > 0 ? (
      <Svg width={compactColumns ? 74 : 84} height={compactColumns ? 20 : 28} viewBox="0 0 84 28">
        {sparkline.map((pt, i) => {
          const h = Math.max(5, Math.round((pt / maxSpark) * 24));
          return (
            <Rect
              key={i}
              x={i * 12}
              y={26 - h}
              width={7}
              height={h}
              rx={3.5}
              fill={i === sparkline.length - 1 ? colors.primary : colors.chartBar}
            />
          );
        })}
      </Svg>
    ) : null;

  const ringEl =
    progress !== undefined ? (
      <ArcDial
        size={resolvedRing}
        strokeWidth={compactColumns ? 4.5 : 5.5}
        progress={progress}
        colors={{
          track: colors.chartBar,
          progress: tone === 'online' ? colors.onlineDot : colors.primary,
        }}
      >
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[
            typography.caption,
            {
              fontSize: compactColumns ? 10 : 12,
              fontWeight: '700',
              color: colors.textPrimary,
            },
          ]}
        >
          {Math.round(Math.min(1, Math.max(0, progress)) * 100)}%
        </Text>
      </ArcDial>
    ) : null;

  return (
    <GlassSurface
      variant="tile"
      radius={20}
      padding={compactColumns ? 12 : spacing.md}
      onPress={onPress}
      accessibilityLabel={`${label}: ${value}`}
      style={{ ...styles.tile, ...style }}
    >
      {compactColumns ? (
        <>
          <View style={styles.compactTop}>
            <IconBadge icon={icon} size={40} tone={tone} />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              style={[
                styles.compactLabel,
                { color: colors.textSecondary, marginTop: 8 },
              ]}
            >
              {label}
            </Text>
          </View>

          <View style={styles.compactBottom}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[styles.heroValue, { color: colors.textPrimary }]}
            >
              {value}
            </Text>
            <View style={styles.compactVisual}>
              {ringEl ?? sparkSvg}
              {progressCaption || deltaText ? (
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  numberOfLines={1}
                  style={[
                    styles.caption13,
                    {
                      color: deltaText ? colors.online : colors.textMuted,
                      fontWeight: deltaText ? '600' : '500',
                    },
                  ]}
                >
                  {deltaText ?? progressCaption}
                </Text>
              ) : null}
            </View>
          </View>
        </>
      ) : (
        <>
          <View style={styles.topRow}>
            <IconBadge icon={icon} size={36} tone={tone} />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              style={[
                styles.wideLabel,
                { color: colors.textSecondary, flex: 1, minWidth: 0 },
              ]}
            >
              {label}
            </Text>
          </View>

          <View style={[styles.midRow, { marginTop: spacing.xs }]}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[styles.heroValue, { color: colors.textPrimary }]}
            >
              {value}
            </Text>

            {ringEl ? ringEl : sparkSvg}
          </View>

          {barProgress !== undefined ? (
            <View style={styles.bottomBlock}>
              <ProgressBar progress={barProgress} tone="primary" height={6} />
              {progressCaption ? (
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  numberOfLines={1}
                  style={[styles.caption13, { color: colors.textSecondary }]}
                >
                  {progressCaption}
                </Text>
              ) : null}
            </View>
          ) : deltaText || progressCaption ? (
            <View style={styles.bottomBlock}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                numberOfLines={1}
                style={[
                  styles.caption13,
                  {
                    color: deltaText ? colors.online : colors.textSecondary,
                    fontWeight: deltaText ? '600' : '500',
                  },
                ]}
              >
                {deltaText ?? progressCaption}
              </Text>
            </View>
          ) : null}
        </>
      )}
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minWidth: 0,
    minHeight: 142,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  wideLabel: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  compactTop: {
    alignItems: 'flex-start',
  },
  compactLabel: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
    width: '100%',
  },
  compactBottom: {
    marginTop: 6,
    gap: 6,
  },
  compactVisual: {
    gap: 4,
    alignItems: 'flex-start',
  },
  midRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroValue: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
  },
  caption13: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  bottomBlock: {
    marginTop: 8,
    gap: 4,
  },
});

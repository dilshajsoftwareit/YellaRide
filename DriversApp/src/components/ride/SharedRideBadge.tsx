import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { SharedRide } from '../../types';
import { formatPaise } from '../../utils/format';
import { Icon } from '../Icon';
import { InnerTile } from '../InnerTile';

/**
 * High-visibility violet/teal gradient badge identifying shared auto/cab rides.
 * Never used on solo rides.
 */
export function SharedRideChip({ label }: { label?: string }) {
  const { colors, radii, typography } = useTheme();
  const { t } = useTranslation();
  const text = label ?? t('shared.badge');

  return (
    <LinearGradient
      colors={[colors.sharedGradientStart, colors.sharedGradientEnd]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.chip,
        {
          borderRadius: radii.pill,
          borderColor: colors.glassBorderLight,
        },
      ]}
      accessible
      accessibilityLabel={text}
    >
      <Icon name="Users" size={13} color={colors.onShared} strokeWidth={2} />
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
        numberOfLines={1}
        style={[typography.caption, { color: colors.onShared, fontWeight: '800', letterSpacing: 0.4 }]}
      >
        {text}
      </Text>
    </LinearGradient>
  );
}

/**
 * Visual filled/empty seat dot indicator plus text (e.g. "2/3 seats").
 * Color is always paired with count text for accessibility.
 */
export function SeatDotsIndicator({
  filled,
  capacity,
}: {
  filled: number;
  capacity: number;
}) {
  const { colors, radii, typography } = useTheme();
  const { t } = useTranslation();
  const safeCap = Math.max(1, capacity);
  const safeFilled = Math.min(safeCap, Math.max(0, filled));

  return (
    <View
      accessible
      accessibilityLabel={t('shared.seatsLabel', { filled: safeFilled, capacity: safeCap })}
      style={[
        styles.seatPill,
        {
          backgroundColor: colors.sharedSoft,
          borderColor: colors.sharedBorder,
          borderRadius: radii.pill,
        },
      ]}
    >
      <View style={styles.dotsRow}>
        {Array.from({ length: safeCap }).map((_, idx) => {
          const isFilled = idx < safeFilled;
          return (
            <View
              key={`seat-dot-${idx}`}
              style={[
                styles.dot,
                {
                  backgroundColor: isFilled ? colors.sharedAccent : colors.transparent,
                  borderColor: colors.sharedAccent,
                },
              ]}
            />
          );
        })}
      </View>
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
        numberOfLines={1}
        style={[typography.caption, { color: colors.sharedAccent, fontWeight: '700' }]}
      >
        {t('shared.seatsShort', { filled: safeFilled, capacity: safeCap })}
      </Text>
    </View>
  );
}

/**
 * Compact ordered stop preview for shared incoming request cards & bottom sheets.
 */
export function SharedStopsPreview({ shared }: { shared: SharedRide }) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const activeStops = shared.stops.filter((s) => !s.cancelled);

  return (
    <InnerTile padding={10} style={{ gap: spacing.xs }}>
      <View style={styles.previewHeader}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.caption, { color: colors.sharedAccent, fontWeight: '700' }]}
        >
          {t('shared.orderedStopsTitle', { count: activeStops.length })}
        </Text>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.caption, { color: colors.textSecondary }]}
        >
          {t('shared.ridersCount', { count: shared.passengers.length })}
        </Text>
      </View>

      <View style={{ gap: 6 }}>
        {activeStops.map((stop, idx) => {
          const isPickup = stop.type === 'pickup';
          const shortAddr = stop.address.split(',')[0] || stop.address;
          return (
            <View key={stop.id} style={styles.stopLine}>
              <View
                style={[
                  styles.stopIdx,
                  {
                    backgroundColor: isPickup ? colors.sharedSoft : colors.primarySoft,
                    borderColor: isPickup ? colors.sharedBorder : colors.primary,
                  },
                ]}
              >
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[
                    typography.caption,
                    {
                      color: isPickup ? colors.sharedAccent : colors.primary,
                      fontWeight: '700',
                      fontSize: 10,
                    },
                  ]}
                >
                  {idx + 1}
                </Text>
              </View>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                numberOfLines={1}
                style={[typography.caption, { color: colors.textPrimary, flex: 1 }]}
              >
                {stop.passengerName.split(' ')[0]} • {isPickup ? t('ride.pickup') : t('ride.drop')}: {shortAddr}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, { color: colors.textMuted }]}
              >
                {stop.etaMinutes}m
              </Text>
            </View>
          );
        })}
      </View>

      <View style={[styles.splitRow, { borderTopColor: colors.border }]}>
        {shared.passengers.map((pax, idx) => (
          <Text
            key={pax.id}
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, { color: colors.textSecondary, fontWeight: '600' }]}
          >
            P{idx + 1}: {formatPaise(pax.fareSplitPaise)}
          </Text>
        ))}
      </View>
    </InnerTile>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 5,
    borderWidth: 1,
  },
  seatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderWidth: 1,
    gap: 6,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
  },
  previewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stopIdx: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splitRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});

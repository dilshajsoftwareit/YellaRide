import { useTranslation } from 'react-i18next';
import { RideStop } from '../types';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../theme';
import { Icon } from './Icon';

interface RouteTimelineProps {
  pickupLabel?: string;
  pickupAddress: string;
  pickupMeta?: string;
  dropLabel?: string;
  dropAddress: string;
  dropMeta?: string;
  stops?: readonly RideStop[];
  singleLineAddresses?: boolean;
}

/** Vertical Drivio route timeline with two circular pin badges & dashed vertical connector. */
export function RouteTimeline({
  pickupLabel,
  pickupAddress,
  pickupMeta,
  dropLabel,
  dropAddress,
  dropMeta,
  stops = [],
  singleLineAddresses = false,
}: RouteTimelineProps) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  return (
    <View>
      <View style={styles.row}>
        <View style={styles.rail}>
          <View
            style={[
              styles.pinCircle,
              { backgroundColor: colors.onlineSoft, borderColor: colors.online },
            ]}
          >
            <Icon name="MapPin" size={13} color={colors.online} strokeWidth={1.75} />
          </View>
          <View style={[styles.connector, { borderColor: colors.borderStrong }]} />
        </View>
        <View style={[styles.textCol, { paddingBottom: spacing.sm }]}>
          {pickupLabel || pickupMeta ? (
            <View style={styles.headRow}>
              {pickupLabel ? (
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.caption, { color: colors.textSecondary }]}
                >
                  {pickupLabel}
                </Text>
              ) : null}
              {pickupMeta ? (
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.caption, { color: colors.textSecondary, fontWeight: '600' }]}
                >
                  {pickupMeta}
                </Text>
              ) : null}
            </View>
          ) : null}
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            numberOfLines={singleLineAddresses ? 1 : undefined}
            ellipsizeMode="tail"
            style={[typography.bodyStrong, { color: colors.textPrimary, marginTop: 2 }]}
          >
            {pickupAddress}
          </Text>
        </View>
      </View>

      {stops.map((stop, index) => (
        <View key={stop.id} style={styles.row}>
          <View style={styles.rail}>
            <View style={[styles.pinCircle, { backgroundColor: stop.completedAt ? colors.onlineSoft : colors.primarySoft, borderColor: stop.completedAt ? colors.online : colors.primary }]}>
              {stop.completedAt ? <Icon name="CheckCircle2" size={14} color={colors.online} /> :
                <Text style={{ color: colors.textPrimary, fontSize: 12, fontWeight: '700' }}>{index + 1}</Text>}
            </View>
            <View style={[styles.connector, { borderColor: colors.borderStrong }]} />
          </View>
          <View style={[styles.textCol, { paddingBottom: spacing.sm }]}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>{t('ride.passengerStopNumber', { number: index + 1 })}{stop.completedAt ? ' · ' + t('ride.stopVisited') : ''}</Text>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.bodyStrong, { color: colors.textPrimary, marginTop: 2 }]}>{stop.address}</Text>
          </View>
        </View>
      ))}

      <View style={styles.row}>
        <View style={styles.rail}>
          <View
            style={[
              styles.pinCircle,
              { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
            ]}
          >
            <Icon name="MapPin" size={13} color={colors.danger} strokeWidth={1.75} />
          </View>
        </View>
        <View style={styles.textCol}>
          {dropLabel || dropMeta ? (
            <View style={styles.headRow}>
              {dropLabel ? (
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.caption, { color: colors.textSecondary }]}
                >
                  {dropLabel}
                </Text>
              ) : null}
              {dropMeta ? (
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.caption, { color: colors.textSecondary }]}
                >
                  {dropMeta}
                </Text>
              ) : null}
            </View>
          ) : null}
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            numberOfLines={singleLineAddresses ? 1 : undefined}
            ellipsizeMode="tail"
            style={[typography.bodyStrong, { color: colors.textPrimary, marginTop: 2 }]}
          >
            {dropAddress}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  rail: {
    width: 30,
    alignItems: 'center',
    marginRight: 8,
  },
  pinCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  connector: {
    flex: 1,
    width: 1,
    borderLeftWidth: 1.5,
    borderStyle: 'dashed',
    marginVertical: 3,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  headRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
});

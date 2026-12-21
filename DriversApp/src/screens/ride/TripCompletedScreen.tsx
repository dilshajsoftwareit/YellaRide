import { getRideStops } from '../../utils/rideStops';
import { useUiText } from '../../i18n/useUiText';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  ListRow,
  QueuedNextRideBanner,
  ScreenContainer,
  ScreenHeader,
  RouteTimeline,
  SeatDotsIndicator,
  SharedRideChip,
  StatusChip,
} from '../../components';
import { AnimatedNumber } from '../../components/DrivioControls';
import { FadeUp } from '../../components/ScreenMotion';
import { TripSuccessMark } from '../../components/motion/TripSuccessMark';
import { COMMISSION_POLICY } from '../../config/policy';
import { useAndroidBackGuard } from '../../hooks/useAndroidBackGuard';
import { useTheme } from '../../hooks/useTheme';
import { RideOverlayStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatDistance, formatINR } from '../../utils/format';
import { getEffectiveCommissionPct } from '../../utils/subscriptionHelpers';
import { formatPaise } from '../../utils/walletCalculator';

type Props = NativeStackScreenProps<RideOverlayStackParamList, 'TripCompleted'>;

export function TripCompletedScreen({ navigation }: Props) {
  const ui = useUiText();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const activeRide = useAppStore((s) => s.activeRide);
  const rewardSummary = useAppStore((s) => s.lastTripRewardSummary);
  const subscription = useAppStore((s) => s.subscription);

  const hasRide = Boolean(activeRide);
  useAndroidBackGuard(hasRide);
  useEffect(() => {
    if (!hasRide) return;
    // Timed to land as the check mark finishes drawing.
    const id = setTimeout(() => {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => undefined,
      );
    }, 780);
    return () => clearTimeout(id);
  }, [hasRide]);

  if (!activeRide) return null;
  const b = activeRide.fareBreakdown;
  const subComm = getEffectiveCommissionPct(COMMISSION_POLICY.commissionPct, subscription);
  const shared = activeRide.rideMode === 'shared' ? activeRide.sharedRide : undefined;
  const commissionPaise = b.commissionPaise ?? Math.round(b.platformCommission * 100);
  const gstPaise = b.gstPaise ?? Math.round((b.gstOnCommission ?? 0) * 100);
  const tdsPaise = b.tdsPaise ?? Math.round((b.tdsAmount ?? 0) * 100);
  const netPaise = b.netPaise ?? Math.round(b.netEarnings * 100);

  const lines = [
    {
      label: t('ride.baseFare'),
      value: formatINR(b.baseFare),
      hint: 'Fixed starting charge for the trip',
    },
    { label: t('ride.distanceFare'), value: formatINR(b.distanceFare), hint: 'Charge for kilometres driven' },
    { label: t('ride.timeFare'), value: formatINR(b.timeFare), hint: 'Charge for time spent on the trip' },
    { label: t('ride.surge'), value: formatINR(b.surgeAmount) },
    { label: t('ride.tip'), value: formatINR(b.tipAmount) },
    {
      label: subComm.tierBadgeLabel
        ? `${t('ride.commission')} (${subComm.effectivePct}% • ${subComm.tierBadgeLabel})`
        : `${t('ride.commission')} (${COMMISSION_POLICY.commissionPct}%)`,
      value: `-${formatPaise(commissionPaise)}`,
      isNegative: true,
    },
    ...(gstPaise > 0
      ? [
          {
            label: `GST on Commission (${COMMISSION_POLICY.gstPct}%)`,
            value: `-${formatPaise(gstPaise)}`,
            isNegative: true,
            hint: 'Tax charged on the platform commission',
          },
        ]
      : []),
    {
      label: 'TDS',
      value: tdsPaise > 0 ? `-${formatPaise(tdsPaise)}` : formatPaise(0),
      isNegative: tdsPaise > 0,
      hint: 'Income tax deducted at source, shown in your tax statement',
    },
  ];

  return (
    <ScreenContainer edges={['top', 'bottom']}
      header={<ScreenHeader title={t('ride.tripCompleted')} />}
      footer={
        <AppButton
          label={ui("Continue to payment")}
          variant="gold"
          icon="ArrowRight"
          onPress={() => navigation.replace('Payment')}
        />
      }
    >
      <Card ink padding={24} style={[styles.hero, { marginBottom: spacing.md }]}>
        <TripSuccessMark color={colors.onInk} trackColor="rgba(255,255,255,0.2)" size={84} />
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.caption, { color: colors.onInkMuted, marginTop: 6 }]}
        >
          {t('ride.netEarnings')}
        </Text>
        <AnimatedNumber
          value={netPaise}
          initialFrom={0}
          initialDelayMs={650}
          durationMs={900}
          format={(n) => formatPaise(Math.round(n))}
          style={[
            typography.heroNumber,
            { color: colors.onInk, textAlign: 'center', fontSize: 44, letterSpacing: -0.6 },
          ]}
        />
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          numberOfLines={1}
          style={[typography.caption, { color: colors.onInkMuted, textAlign: 'center' }]}
        >
          {activeRide.rider.name} · {activeRide.drop.address.split(',')[0]}
        </Text>
      </Card>

      <Card style={{ marginBottom: spacing.md, gap: spacing.sm }}>
        <RouteTimeline stops={getRideStops(activeRide)} pickupLabel="Pickup" pickupAddress={activeRide.pickup.address} dropLabel="Drop" dropAddress={activeRide.drop.address} />
        <Text style={[typography.body, { color: colors.textSecondary }]}>Trip {activeRide.id} · {formatDistance(activeRide.distanceKm)}{activeRide.startedAt && activeRide.completedAt ? ` · ${Math.max(0, Math.round((Date.parse(activeRide.completedAt) - Date.parse(activeRide.startedAt)) / 60000))} min` : ''}</Text>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1, padding: 12, backgroundColor: colors.primarySoft, borderRadius: 12 }}><Text style={{ color: colors.textSecondary }}>{ui("Passenger fare")}</Text><Text style={[typography.title, { color: colors.textPrimary }]}>{formatINR(b.grossTotal)}</Text></View>
          <View style={{ flex: 1, padding: 12, backgroundColor: colors.onlineSoft, borderRadius: 12 }}><Text style={{ color: colors.textSecondary }}>{ui("Driver net")}</Text><Text style={[typography.title, { color: colors.online }]}>{formatPaise(netPaise)}</Text></View>
        </View>
      </Card>
      {rewardSummary ? (
        <Card tinted style={{ marginBottom: spacing.md }}>
          <ListRow
            title={t('streaks.tripCardTitle')}
            subtitle={t('streaks.tripCardBody', {
              streak: rewardSummary.currentStreak,
              km: rewardSummary.kmAdded.toFixed(1),
              coins: rewardSummary.coinsEarned,
            })}
            icon="Flame"
            iconTone="primary"
            hideDivider
          />
        </Card>
      ) : null}

      <QueuedNextRideBanner />

      {shared ? (
        <Card
          style={{
            gap: spacing.xs,
            marginBottom: spacing.md,
            borderColor: colors.sharedBorder,
            borderWidth: 1,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <SharedRideChip />
            <SeatDotsIndicator filled={shared.seatsFilled} capacity={shared.seatCapacity} />
          </View>
          {shared.passengers.map((pax) => (
            <View key={pax.id} style={styles.line}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.body, { color: colors.textSecondary }]}
              >
                {pax.name} ({pax.status})
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.bodyStrong, { color: colors.textPrimary }]}
              >
                {formatPaise(pax.fareSplitPaise)}
              </Text>
            </View>
          ))}
          {shared.sharedBonusPaise > 0 ? (
            <View style={styles.line}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.body, { color: colors.sharedAccent }]}
              >
                {t('shared.sharedBonusLabel')}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.bodyStrong, { color: colors.online }]}
              >
                +{formatPaise(shared.sharedBonusPaise)}
              </Text>
            </View>
          ) : null}
          {subComm.tierBadgeLabel ? (
            <StatusChip
              label={subComm.tierBadgeLabel}
              tone={
                subComm.tier === 'silver' ? 'silver' : subComm.tier === 'gold' ? 'gold' : 'diamond'
              }
            />
          ) : null}
        </Card>
      ) : null}


      <FadeUp delay={1050}>
      <Card style={{ gap: spacing.xs }}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.subtitle, { color: colors.textPrimary, marginBottom: spacing.xs }]}
        >
          {t('ride.fareBreakdown')}
        </Text>
        {lines.map((row) => (
          <View key={row.label} style={styles.line}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.body, { color: colors.textPrimary }]}
              >
                {ui(row.label)}
              </Text>
              {'hint' in row && row.hint ? (
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.caption, { color: colors.textSecondary }]}
                >
                  {row.hint}
                </Text>
              ) : null}
            </View>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[
                typography.bodyStrong,
                { color: row.isNegative ? colors.danger : colors.textPrimary },
              ]}
            >
              {row.value}
            </Text>
          </View>
        ))}
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <View style={styles.line}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.subtitle, { color: colors.textPrimary }]}
          >
            {t('ride.netEarnings')}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.title, { color: colors.primary, fontSize: 20 }]}
          >
            {formatPaise(netPaise)}
          </Text>
        </View>
      </Card>
      </FadeUp>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    gap: 4,
  },
  line: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  divider: {
    height: 1,
    marginVertical: 8,
  },
});
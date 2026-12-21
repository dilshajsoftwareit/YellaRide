import { getRideStops } from '../../utils/rideStops';
import { useUiText } from '../../i18n/useUiText';
import { useNavigationState } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Avatar,
  BottomSheet,
  Icon,
  InnerTile,
  SeatDotsIndicator,
  SharedRideChip,
  SharedStopsPreview,
  Card,
  RouteTimeline,
  StatusChip,
} from '../../components';
import { CountdownRing } from '../../components/CountdownRing';
import { useReducedEffects } from '../../components/glass/GlassBackground';
import { useDebouncePress } from '../../hooks/useDebouncePress';
import { useTheme } from '../../hooks/useTheme';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatDistance, formatINR, formatMinutes, formatPaise } from '../../utils/format';
import { computeRideRequestSummary } from '../../utils/rideRequestHelpers';

const REQUEST_SECONDS = 15;

/**
 * Incoming ride request. Built to be read in a glance: fare and countdown first,
 * then pickup, rider and route. Accept is one big green tap button, with Decline beside it.
 */
export function RideRequestSheet() {
  const ui = useUiText();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const incomingRide = useAppStore((s) => s.incomingRide);
  const expiresAt = useAppStore(s => s.incomingRequests.find(item => item.ride.id === s.incomingRide?.id)?.expiresAt);
  const offline = useAppStore(s => s.isOffline);
  const gpsEnabled = useAppStore(s => s.gpsEnabled);
  const showToast = useAppStore(s => s.showToast);
  const acceptIncomingRide = useAppStore((s) => s.acceptIncomingRide);
  const declineIncomingRide = useAppStore((s) => s.declineIncomingRide);

  const isOnOnlineRides = useNavigationState((state) => {
    const tabRoute = state?.routes?.[state.index ?? 0];
    const nested = tabRoute?.state;
    const activeNested = nested?.routes?.[nested.index ?? 0];
    return activeNested?.name === 'OnlineRides';
  });

  const reduced = useReducedEffects();
  const [reveal] = useState(() => new Animated.Value(0));

  const [now, setNow] = useState(() => Date.now());
  const [acceptBusy, setAcceptBusy] = useState(false);
  const secondsLeft = expiresAt ? Math.min(REQUEST_SECONDS, Math.max(0, Math.ceil((expiresAt - Math.max(now, expiresAt - REQUEST_SECONDS * 1000)) / 1000))) : 0;
  useEffect(() => {
    if (!incomingRide || isOnOnlineRides) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [incomingRide, isOnOnlineRides]);
  useEffect(() => {
    if (incomingRide && !isOnOnlineRides && expiresAt && now >= expiresAt && !acceptBusy) {
      void declineIncomingRide(true, incomingRide.id);
    }
  }, [incomingRide, isOnOnlineRides, expiresAt, now, acceptBusy, declineIncomingRide]);

  // The fare block springs in each time a new request lands.
  useEffect(() => {
    if (!incomingRide) return;
    if (reduced) {
      reveal.setValue(1);
      return;
    }
    reveal.setValue(0);
    const anim = Animated.spring(reveal, {
      toValue: 1,
      useNativeDriver: true,
      damping: 14,
      stiffness: 170,
      mass: 0.9,
    });
    anim.start();
    return () => anim.stop();
  }, [incomingRide, reduced, reveal]);

  // A light tick on each of the last three seconds, so the driver feels time running out.
  const requestVisible = Boolean(incomingRide) && !isOnOnlineRides;
  useEffect(() => {
    if (requestVisible && secondsLeft > 0 && secondsLeft <= 3) {
      void Haptics.selectionAsync().catch(() => undefined);
    }
  }, [requestVisible, secondsLeft]);

  const handleAccept = useDebouncePress(async () => {
    if (!incomingRide || !expiresAt || Date.now() >= expiresAt || offline || !gpsEnabled || acceptBusy) return;
    setAcceptBusy(true);
    try { await acceptIncomingRide(incomingRide.id); } catch { showToast('Unable to accept request. Try again before it expires.', 'warning'); } finally { setAcceptBusy(false); }
  });

  const handleDecline = useDebouncePress(async () => {
    if (incomingRide) await declineIncomingRide(false, incomingRide.id);
  });

  if (!incomingRide || isOnOnlineRides) return null;

  const summary = computeRideRequestSummary(incomingRide);
  const isShared = incomingRide.rideMode === 'shared' && Boolean(incomingRide.sharedRide);
  const shared = incomingRide.sharedRide;
  const decisions = (
    <View style={{ gap: 10 }}>
      <Text
        accessibilityLiveRegion="polite"
        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
        style={[
          typography.caption,
          { textAlign: 'center' },
          secondsLeft <= 5
            ? { color: colors.danger, fontWeight: '700' as const }
            : { color: colors.textPrimary, opacity: 0.85, fontWeight: '600' as const },
        ]}
      >
        {secondsLeft > 0 ? t('ride.requestExpiresIn', { count: secondsLeft }) : t('ride.requestExpired')}
      </Text>
      <View style={styles.footerRow}>
        <AppButton
          label={t('ride.decline')}
          variant="secondary"
          icon="X"
          haptic={false}
          onPress={() => void handleDecline()}
          style={{ flex: 1, height: 54 }}
        />
        <AppButton
          label={isShared ? t('shared.acceptSharedCta') : t('ride.accept')}
          variant="gold"
          disabled={!secondsLeft || offline || !gpsEnabled || acceptBusy}
          loading={acceptBusy}
          icon="CheckCircle2"
          onPress={() => void handleAccept()}
          style={{ flex: 1.6, height: 54 }}
        />
      </View>
    </View>
  );

  const revealStyle = {
    opacity: reveal,
    transform: [
      { translateY: reveal.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) },
      { scale: reveal.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
    ],
  };

  if (isShared && shared) {
    return (
      <BottomSheet visible={Boolean(incomingRide)} dismissible={false} resizable footer={decisions}>
        <View style={{ gap: spacing.sm }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                flexWrap: 'wrap',
                flex: 1,
              }}
            >
              <SharedRideChip />
              <SeatDotsIndicator filled={shared.seatsFilled} capacity={shared.seatCapacity} />
            </View>
            <CountdownRing
              totalSeconds={REQUEST_SECONDS}
              remainingSeconds={secondsLeft}
              size={44}
              strokeWidth={4}
            />
          </View>

          <InnerTile
            padding={12}
            style={[styles.riderTile, { borderWidth: 1, borderColor: colors.sharedBorder }]}
          >
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 6,
                }}
              >
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.bodyStrong, { color: colors.textPrimary }]}
                >
                  {t('shared.ridersTitle', { count: shared.passengers.length })}
                </Text>
                <StatusChip
                  label={t('shared.totalPayoutChip', {
                    amount: formatPaise(shared.driverNetPaise),
                  })}
                  tone="online"
                />
              </View>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, { color: colors.textPrimary, opacity: 0.8 }]}
              >
                {t('shared.totalFareMeta', {
                  total: formatPaise(shared.totalFarePaise),
                  dist: formatDistance(summary.tripDistanceKm),
                })}
              </Text>
            </View>
          </InnerTile>

          <SharedStopsPreview shared={shared} />
        </View>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet visible={Boolean(incomingRide)} dismissible={false} resizable footer={decisions}>
      <View style={{ gap: spacing.sm }}>
        <InnerTile padding={10}>
          <Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>GPS: {ui(gpsEnabled ? "Enabled" : "Disabled")} · {ui("Internet")}: {ui(offline ? "Offline" : "Connected")}</Text>
          {!gpsEnabled || offline ? <Text style={[typography.caption, { color: colors.danger }]}>{!gpsEnabled ? ui('Enable location in settings.') + ' ' : ''}{offline ? ui('Reconnect to the internet to accept.') : ''}</Text> : null}
        </InnerTile>
        <View style={styles.headRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              accessibilityRole="header"
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.sectionTitle, { color: colors.textPrimary }]}
            >{ui("New ride request")}</Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              numberOfLines={1}
              style={[
                typography.caption,
                { color: colors.textPrimary, opacity: 0.8, fontWeight: '600' },
              ]}
            >
              {formatMinutes(incomingRide.etaMinutes)} · {ui("to pickup")}
            </Text>
          </View>
          <CountdownRing totalSeconds={REQUEST_SECONDS} remainingSeconds={secondsLeft} size={60} />
        </View>

        <Animated.View style={revealStyle}>
          <Card ink padding={18} style={{ gap: 14 }}>
            <View style={styles.fareRow}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.caption, { color: colors.onInk, fontWeight: '600' }]}
                >{ui("Passenger fare")}</Text>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  adjustsFontSizeToFit
                  numberOfLines={1}
                  style={[
                    typography.largeNumber,
                    {
                      color: colors.goldOnInk,
                      fontSize: 40,
                      lineHeight: 46,
                      letterSpacing: -0.6,
                      fontVariant: ['tabular-nums'],
                    },
                  ]}
                >
                  {formatINR(summary.grossFareRupees)}
                </Text>
              </View>
              <View style={styles.netPill}>
                <Icon name="CheckCircle2" size={16} color={colors.online} strokeWidth={2.4} />
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  numberOfLines={1}
                  style={[typography.bodyStrong, { color: '#0B2F73', fontWeight: '800' }]}
                >
                  {t('ride.estNetChip', { amount: formatINR(summary.estimatedNetRupees) })}
                </Text>
              </View>
            </View>

            <View style={[styles.metricRow, { borderColor: colors.inkBorder }]}>
              {[
                { icon: 'MapPin' as const, label: 'Pickup ETA', value: formatMinutes(incomingRide.etaMinutes) },
                { icon: 'Route' as const, label: 'Trip', value: formatDistance(summary.tripDistanceKm) },
                { icon: 'Wallet' as const, label: 'Payment', value: String(incomingRide.paymentMethod) },
              ].map((m) => (
                <View key={m.icon} style={styles.metric}>
                  <View style={styles.metricLabel}>
                    <Icon name={m.icon} size={14} color={colors.onInk} />
                    <Text
                      maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                      numberOfLines={1}
                      style={[typography.caption, { color: colors.onInk, fontWeight: '600' }]}
                    >
                      {ui(m.label)}
                    </Text>
                  </View>
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    numberOfLines={1}
                    style={[typography.bodyStrong, { color: colors.onInk }]}
                  >
                    {m.icon === "Wallet" ? ui(m.value) : m.value}
                  </Text>
                </View>
              ))}
            </View>
          </Card>
        </Animated.View>

        <Card style={{ gap: spacing.sm }}>
          <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
            <Avatar name={incomingRide.rider.name} size={36} />
            <Text style={[typography.bodyStrong, { flex: 1, color: colors.textPrimary }]}>
              {incomingRide.rider.name}
            </Text>
            <Text style={[typography.bodyStrong, { color: colors.textPrimary, opacity: 0.85 }]}>
              ★ {incomingRide.rider.rating.toFixed(1)}
            </Text>
          </View>
          <RouteTimeline stops={getRideStops(incomingRide)}
            pickupLabel={t('ride.pickup')}
            pickupAddress={summary.pickupAddress}
            dropLabel={t('ride.drop')}
            dropAddress={summary.destinationAddress}
            dropMeta={formatDistance(summary.tripDistanceKm)}
          />
        </Card>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  riderTile: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  fareRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 },
  metricRow: { flexDirection: 'row', borderTopWidth: 1, paddingTop: 12, gap: 8 },
  metric: { flex: 1, minWidth: 0, gap: 2 },
  metricLabel: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  netPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    maxWidth: '58%',
  },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
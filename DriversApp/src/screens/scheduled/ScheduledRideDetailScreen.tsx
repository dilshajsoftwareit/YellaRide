import { CompositeNavigationProp, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  BottomSheet,
  Card,
  EmptyState,
  Icon,
  IconBadge,
  IconButton,
  ListRow,
  MapView,
  ScreenContainer,
  ScreenHeader,
  StatusChip,
  StepTimeline,
  TextField,
} from '../../components';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { TimelineStep } from '../../components/StepTimeline';
import { getScheduledStatusMeta } from '../../components/scheduled/ScheduledRideCard';
import { SCHEDULED_RIDE_POLICY } from '../../config/policy';
import { useDebouncePress } from '../../hooks/useDebouncePress';
import { useTheme } from '../../hooks/useTheme';
import {
  MainTabsParamList,
  RootStackParamList,
  ScheduledStackParamList,
} from '../../navigation/types';
import { schedulingApi } from '../../services/scheduling';
import { useAppStore } from '../../store/useAppStore';
import { useWalletPrototypeStore } from '../../store/walletPrototypeStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { ScheduledReleaseReason, ScheduledRide } from '../../types';
import { formatDistance, formatMinutes, formatPaise } from '../../utils/format';
import { formatIstDate, formatIstTime12h } from '../../utils/istDate';
import {
  computeReleasePenaltyInfo,
  computeScheduledNetEstimate,
  deriveScheduledRideCapabilities,
  ScheduledConflictResult,
} from '../../utils/scheduledRideStateMachine';

type Nav = CompositeNavigationProp<
  NativeStackNavigationProp<ScheduledStackParamList, 'ScheduledRideDetail'>,
  CompositeNavigationProp<
    NativeStackNavigationProp<MainTabsParamList>,
    NativeStackNavigationProp<RootStackParamList>
  >
>;

const RELEASE_REASONS: { key: ScheduledReleaseReason; labelKey: string }[] = [
  { key: 'vehicle_issue', labelKey: 'scheduled.releaseReasonVehicle' },
  { key: 'emergency', labelKey: 'scheduled.releaseReasonEmergency' },
  { key: 'schedule_clash', labelKey: 'scheduled.releaseReasonClash' },
  { key: 'other', labelKey: 'scheduled.releaseReasonOther' },
];

export function ScheduledRideDetailScreen({
  navigation,
  route,
}: {
  navigation: Nav;
  route: RouteProp<ScheduledStackParamList, 'ScheduledRideDetail'>;
}) {
  const { rideId } = route.params;
  const { colors, layout, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const coords = useAppStore((s) => s.coords);
  const scheduledRides = useAppStore((s) => s.scheduledRides);
  const scheduledOffers = useAppStore((s) => s.scheduledOffers);
  const acceptScheduledOffer = useAppStore((s) => s.acceptScheduledOffer);
  const releaseScheduledRide = useAppStore((s) => s.releaseScheduledRide);
  const startHeadingScheduledRide = useAppStore((s) => s.startHeadingScheduledRide);
  const showToast = useAppStore((s) => s.showToast);
  const hasPan = useWalletPrototypeStore((s) => s.driver.panPresent);

  const storeRide = useMemo(
    () =>
      scheduledRides.find((r) => r.id === rideId) ??
      scheduledOffers.find((r) => r.id === rideId) ??
      null,
    [rideId, scheduledOffers, scheduledRides],
  );
  const [fetchedRide, setFetchedRide] = useState<ScheduledRide | null>(null);
  const [loadingFetch, setLoadingFetch] = useState(() => !storeRide);
  const [nowMs, setNowMs] = useState(() => schedulingApi.nowMs());
  const [acceptConfirmOpen, setAcceptConfirmOpen] = useState(false);
  const [acceptBusy, setAcceptBusy] = useState(false);
  const [conflictData, setConflictData] = useState<ScheduledConflictResult | null>(null);
  const [releaseSheetOpen, setReleaseSheetOpen] = useState(false);
  const [releaseReason, setReleaseReason] = useState<ScheduledReleaseReason>('vehicle_issue');
  const [releaseNote, setReleaseNote] = useState('');
  const [releaseBusy, setReleaseBusy] = useState(false);
  const [releasedNotice, setReleasedNotice] = useState(false);
  const [startingHeading, setStartingHeading] = useState(false);

  const ride = storeRide ?? fetchedRide;

  useEffect(() => {
    if (storeRide) return;
    let active = true;
    void schedulingApi
      .getRide(rideId)
      .then((res) => {
        if (active) setFetchedRide(res);
      })
      .catch(() => {
        if (active) setFetchedRide(null);
      })
      .finally(() => {
        if (active) setLoadingFetch(false);
      });
    return () => {
      active = false;
    };
  }, [rideId, storeRide]);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(schedulingApi.nowMs()), 15_000);
    return () => clearInterval(timer);
  }, []);

  const handleAcceptConfirmed = useDebouncePress(async () => {
    if (!ride || acceptBusy) return;
    setAcceptBusy(true);
    try {
      const res = await acceptScheduledOffer(ride.id, { nowMs });
      setAcceptConfirmOpen(false);
      if (res.ok && res.ride) {
        showToast(
          t('scheduled.acceptedToast', { time: formatIstTime12h(res.ride.pickupAt) }),
          'success',
        );
        return;
      }
      if (res.conflict?.hasConflict) {
        setConflictData(res.conflict);
        return;
      }
      showToast(res.errorMessage ?? t('system.genericErrorBody'), 'warning');
    } finally {
      setAcceptBusy(false);
    }
  });

  const handleReleaseConfirmed = useDebouncePress(async () => {
    if (!ride || releaseBusy) return;
    setReleaseBusy(true);
    try {
      const res = await releaseScheduledRide(ride.id, releaseReason, releaseNote);
      setReleaseSheetOpen(false);
      if (res.ok) {
        setReleasedNotice(true);
        showToast(t('scheduled.releaseSuccessToast'), 'info');
      } else {
        showToast(res.errorMessage ?? t('system.genericErrorBody'), 'warning');
      }
    } finally {
      setReleaseBusy(false);
    }
  });

  const handleStartHeading = useDebouncePress(async () => {
    if (!ride || startingHeading) return;
    setStartingHeading(true);
    try {
      const started = await startHeadingScheduledRide(ride.id, nowMs);
      if (started) {
        navigation.navigate('RideFlow', { screen: 'NavigateToPickup' });
      }
    } finally {
      setStartingHeading(false);
    }
  });

  if (loadingFetch) {
    return (
      <ScreenContainer
        header={<ScreenHeader title={t('scheduled.detailTitle')} onBack={() => navigation.goBack()} />}
      >
        <Card>
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            {t('common.loading')}
          </Text>
        </Card>
      </ScreenContainer>
    );
  }

  if (!ride) {
    return (
      <ScreenContainer
        header={<ScreenHeader title={t('scheduled.detailTitle')} onBack={() => navigation.goBack()} />}
      >
        <EmptyState
          icon="Calendar"
          title={t('scheduled.notFoundTitle')}
          body={t('scheduled.notFoundBody')}
          actionLabel={t('common.back')}
          onAction={() => navigation.goBack()}
        />
      </ScreenContainer>
    );
  }

  const caps = deriveScheduledRideCapabilities(ride, nowMs);
  const statusMeta = getScheduledStatusMeta(ride.status);
  const settlement = computeScheduledNetEstimate(
    ride.finalFarePaise ?? ride.fareEstimatePaise,
    ride.paymentMethod,
    hasPan,
  );
  const penaltyInfo = computeReleasePenaltyInfo(ride, nowMs);
  const pickupTimeStr = formatIstTime12h(ride.pickupAt);
  const pickupDateStr = formatIstDate(ride.pickupAt);
  const leaveByStr = formatIstTime12h(caps.leaveByIso);
  const pickupMs = Date.parse(ride.pickupAt);
  const t30Str = formatIstTime12h(new Date(pickupMs - 30 * 60_000).toISOString());
  const t10Str = formatIstTime12h(new Date(pickupMs - 10 * 60_000).toISOString());

  const timelineSteps: TimelineStep[] = [
    {
      label: t('scheduled.timelineAccepted'),
      detail: ride.acceptedAt ? formatIstTime12h(ride.acceptedAt) : t('scheduled.timelinePending'),
      state: ride.acceptedAt ? 'done' : 'pending',
    },
    {
      label: t('scheduled.timelineT30'),
      detail: t30Str,
      state: nowMs >= pickupMs - 30 * 60_000 && ride.acceptedAt ? 'done' : 'pending',
    },
    {
      label: t('scheduled.timelineT10'),
      detail: t10Str,
      state: nowMs >= pickupMs - 10 * 60_000 && ride.acceptedAt ? 'done' : 'pending',
    },
    {
      label: t('scheduled.timelinePickup'),
      detail: `${pickupTimeStr} IST`,
      state:
        ride.status === 'STARTED' || ride.status === 'COMPLETED'
          ? 'done'
          : ride.status === 'EN_ROUTE' || ride.status === 'ARRIVED'
            ? 'active'
            : 'pending',
    },
  ];

  const conflictSummary = (() => {
    if (!conflictData?.hasConflict) return '';
    if (conflictData.reason === 'max_accepted_reached') {
      return t('scheduled.conflictMaxBody', {
        max: SCHEDULED_RIDE_POLICY.maxAcceptedScheduledRides,
      });
    }
    if (conflictData.reason === 'overlaps_scheduled_ride' && conflictData.conflictingScheduledRide) {
      return t('scheduled.conflictSchedBody', {
        minutes: SCHEDULED_RIDE_POLICY.overlapBufferMinutes,
        time: formatIstTime12h(conflictData.conflictingScheduledRide.pickupAt),
      });
    }
    if (conflictData.reason === 'overlaps_active_ride') {
      return t('scheduled.conflictActiveBody', {
        minutes: SCHEDULED_RIDE_POLICY.overlapBufferMinutes,
      });
    }
    if (conflictData.reason === 'overlaps_next_ride') {
      return t('scheduled.conflictNextBody', {
        minutes: SCHEDULED_RIDE_POLICY.overlapBufferMinutes,
      });
    }
    return t('scheduled.conflictLeadBody', {
      minutes: SCHEDULED_RIDE_POLICY.minLeadToAcceptMinutes,
    });
  })();

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t('scheduled.detailTitle')}
          subtitle={`${ride.referenceId} • ${pickupDateStr}`}
          onBack={() => navigation.goBack()}
          right={
            caps.canSos ? (
              <IconButton
                icon="ShieldAlert"
                variant="danger"
                accessibilityLabel={t('ride.sos')}
                onPress={() => navigation.navigate('SOS', { rideId: ride.id })}
              />
            ) : undefined
          }
        />
      }
      footer={
        <View style={{ gap: spacing.xs }}>
          {ride.status === 'OFFERED' ? (
            <AppButton
              label={t('scheduled.acceptOfferCta')}
              variant="primary"
              icon="CheckCircle2"
              disabled={!caps.canAccept}
              onPress={() => setAcceptConfirmOpen(true)}
            />
          ) : null}
          {ride.status === 'ACCEPTED' || ride.status === 'EN_ROUTE' ? (
            <AppButton
              label={
                ride.status === 'EN_ROUTE'
                  ? t('scheduled.resumeTripCta')
                  : caps.canStartHeading
                    ? t('scheduled.startHeadingCta')
                    : t('scheduled.startHeadingOpensAt', { time: leaveByStr })
              }
              variant="primary"
              icon="Navigation"
              loading={startingHeading}
              disabled={ride.status === 'ACCEPTED' && !caps.canStartHeading}
              onPress={() => void handleStartHeading()}
            />
          ) : null}
          {caps.canRelease ? (
            <AppButton
              label={t('scheduled.releaseRideCta')}
              variant="secondary"
              icon="RefreshCw"
              onPress={() => setReleaseSheetOpen(true)}
            />
          ) : null}
        </View>
      }
    >
      {releasedNotice || ride.status === 'RELEASED' ? (
        <Card
          tinted
          style={{
            borderColor: colors.info,
            borderWidth: 1,
            marginBottom: spacing.md,
            gap: spacing.xs,
          }}
        >
          <StatusChip label={t('scheduled.status.released')} tone="info" icon="RefreshCw" />
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.bodyStrong, { color: colors.textPrimary }]}
          >
            {t('scheduled.releaseSuccessToast')}
          </Text>
        </Card>
      ) : null}

      {/* Pickup time & leave by hero */}
      <Card hero style={{ gap: spacing.xs, marginBottom: spacing.md }}>
        <View style={styles.rowBetween}>
          <View>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.display, { color: colors.textPrimary }]}
            >
              {pickupTimeStr}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textSecondary }]}
            >
              {pickupDateStr} • {t('scheduled.leaveByLabel', { time: leaveByStr })}
            </Text>
          </View>
          <StatusChip
            label={t(statusMeta.labelKey)}
            tone={statusMeta.tone}
            icon={statusMeta.icon}
          />
        </View>
        {ride.bonusPaise && ride.bonusPaise > 0 ? (
          <StatusChip
            label={t('scheduled.bonusChip', { amount: formatPaise(ride.bonusPaise) })}
            tone="accent"
            icon="Gift"
          />
        ) : null}
      </Card>

      {/* Map preview */}
      <Card style={{ padding: 6, marginBottom: spacing.md }}>
        <MapView
          driverCoords={coords}
          pickup={ride.pickup}
          drop={ride.drop}
          isOnline
          height={160}
        />
      </Card>

      {/* Route & landmark */}
      <Card style={{ gap: spacing.xs, marginBottom: spacing.md }}>
        <ListRow
          title={t('scheduled.pickupAddressLabel')}
          subtitle={
            ride.pickup.landmark
              ? `${ride.pickup.address} (${ride.pickup.landmark})`
              : ride.pickup.address
          }
          icon="LocateFixed"
          iconTone="primary"
        />
        <ListRow
          title={t('scheduled.dropAddressLabel')}
          subtitle={ride.drop.address}
          icon="MapPin"
          iconTone="accent"
        />
        <ListRow
          title={t('scheduled.tripInfoLabel')}
          subtitle={`${formatDistance(ride.distanceKm)} • ${formatMinutes(ride.durationMinutes)}`}
          icon="Route"
          hideDivider
        />
      </Card>

      {/* Passenger & communication */}
      <Card style={{ gap: spacing.xs, marginBottom: spacing.md }}>
        <View style={styles.rowBetween}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 }}>
            <IconBadge icon="User" tone="primary" size={40} />
            <View style={{ flex: 1 }}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.bodyStrong, { color: colors.textPrimary }]}
              >
                {ride.passengerFirstName}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, { color: colors.textSecondary }]}
              >
                {ride.paymentMethod === 'cash'
                  ? t('scheduled.payCash')
                  : ride.paymentMethod === 'wallet'
                    ? t('scheduled.payWallet')
                    : t('scheduled.payUpi')}
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.xs }}>
            {caps.canCall ? (
              <IconButton
                icon="Phone"
                variant="tinted"
                accessibilityLabel={t('ride.callTitle')}
                onPress={() =>
                  navigation.navigate('Call', {
                    riderName: ride.passengerFirstName,
                    riderPhone: ride.passengerPhone ?? '',
                  })
                }
              />
            ) : null}
            {caps.canChat ? (
              <IconButton
                icon="MessageSquare"
                variant="tinted"
                accessibilityLabel={t('ride.chatTitle', { name: ride.passengerFirstName })}
                onPress={() =>
                  navigation.navigate('Chat', {
                    rideId: ride.id,
                    riderName: ride.passengerFirstName,
                  })
                }
              />
            ) : null}
          </View>
        </View>

        {ride.passengerNotes ? (
          <View
            style={[
              styles.notesBox,
              {
                backgroundColor: colors.glassTile,
                borderColor: colors.glassBorder,
                borderRadius: radii.md,
                padding: spacing.sm,
              },
            ]}
          >
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.body, { color: colors.textPrimary }]}
            >
              {ride.passengerNotes}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textSecondary, marginTop: 4 }]}
            >
              {t('ride.chatSafetyNotice')}
            </Text>
          </View>
        ) : null}
      </Card>

      {/* Fare estimate breakdown */}
      <Card style={{ gap: spacing.xs, marginBottom: spacing.md }}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.subtitle, { color: colors.textPrimary }]}
        >
          {ride.finalFarePaise !== undefined
            ? t('scheduled.finalBreakdownTitle')
            : t('scheduled.estimateBreakdownTitle')}
        </Text>
        <ListRow
          title={t('scheduled.fareRowLabel')}
          subtitle={formatPaise(settlement.farePaise)}
          icon="Banknote"
        />
        <ListRow
          title={`${t('ride.commission')} (${settlement.commissionPct}%)`}
          subtitle={`-${formatPaise(settlement.commissionPaise)}`}
          icon="Minus"
        />
        <ListRow
          title={`GST (${settlement.gstPct}%)`}
          subtitle={`-${formatPaise(settlement.gstOnCommissionPaise)}`}
          icon="FileText"
        />
        <ListRow
          title={`TDS (${settlement.tdsPct}%)`}
          subtitle={`-${formatPaise(settlement.tdsPaise)}`}
          icon="FileText"
        />
        <ListRow
          title={t('scheduled.netEstimateRowLabel')}
          subtitle={formatPaise(settlement.netPaise)}
          icon="CheckCircle2"
          iconTone="online"
          hideDivider={!(ride.bonusPaise && ride.bonusPaise > 0)}
        />
        {ride.bonusPaise && ride.bonusPaise > 0 ? (
          <ListRow
            title={t('scheduled.bonusRowLabel')}
            subtitle={`+${formatPaise(ride.bonusPaise)}`}
            icon="Gift"
            iconTone="accent"
            hideDivider
          />
        ) : null}
      </Card>

      {/* Timeline */}
      <Card style={{ marginBottom: spacing.md }}>
        <StepTimeline steps={timelineSteps} />
      </Card>

      {/* Accept Confirmation BottomSheet */}
      <BottomSheet visible={acceptConfirmOpen} onClose={() => setAcceptConfirmOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.title, { color: colors.textPrimary }]}
          >
            {t('scheduled.acceptConfirmTitle')}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.body, { color: colors.textSecondary }]}
          >
            {t('scheduled.acceptCommitmentBody', { time: pickupTimeStr })}
          </Text>
          {penaltyInfo.hasPenalty ? (
            <Card tinted style={{ borderColor: colors.warning, borderWidth: 1 }}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[typography.caption, { color: colors.warning }]}
              >
                {t('scheduled.releasePenaltyWarning', {
                  amount: formatPaise(penaltyInfo.penaltyPaise),
                  minutes: SCHEDULED_RIDE_POLICY.releaseWithoutPenaltyUntilMinutes,
                })}
              </Text>
            </Card>
          ) : null}
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <AppButton
              label={t('common.cancel')}
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() => setAcceptConfirmOpen(false)}
            />
            <AppButton
              label={t('scheduled.acceptOfferCta')}
              variant="primary"
              loading={acceptBusy}
              style={{ flex: 1 }}
              onPress={() => void handleAcceptConfirmed()}
            />
          </View>
        </View>
      </BottomSheet>

      {/* Conflict BottomSheet */}
      <BottomSheet visible={Boolean(conflictData)} onClose={() => setConflictData(null)}>
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <IconBadge icon="AlertTriangle" tone="warning" size={44} />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.title, { color: colors.textPrimary, flex: 1 }]}
            >
              {t('scheduled.conflictTitle')}
            </Text>
          </View>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.body, { color: colors.textSecondary }]}
          >
            {conflictSummary}
          </Text>
          <AppButton label={t('common.ok')} variant="primary" onPress={() => setConflictData(null)} />
        </View>
      </BottomSheet>

      {/* Release Ride BottomSheet */}
      <BottomSheet visible={releaseSheetOpen} onClose={() => setReleaseSheetOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.title, { color: colors.textPrimary }]}
          >
            {t('scheduled.releaseSheetTitle')}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            {RELEASE_REASONS.map((item) => {
              const selected = releaseReason === item.key;
              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="radio"
                  accessibilityLabel={t(item.labelKey)}
                  accessibilityState={{ selected }}
                  onPress={() => setReleaseReason(item.key)}
                  style={[
                    styles.reasonChip,
                    {
                      minHeight: layout.hitTargetMin,
                      borderRadius: radii.pill,
                      borderColor: selected ? colors.primary : colors.glassBorder,
                      backgroundColor: selected ? colors.primarySoft : colors.glassTile,
                    },
                  ]}
                >
                  <Icon
                    name={selected ? 'CheckCircle2' : 'Clock'}
                    size={14}
                    color={selected ? colors.primary : colors.textSecondary}
                  />
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    style={[
                      typography.caption,
                      { color: selected ? colors.primary : colors.textPrimary, fontWeight: '700' },
                    ]}
                  >
                    {t(item.labelKey)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <TextField
            label={t('scheduled.releaseNoteLabel')}
            placeholder={t('scheduled.releaseNotePlaceholder')}
            value={releaseNote}
            onChangeText={setReleaseNote}
          />
          {penaltyInfo.hasPenalty ? (
            <Card tinted style={{ borderColor: colors.warning, borderWidth: 1 }}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[typography.caption, { color: colors.warning }]}
              >
                {t('scheduled.releasePenaltyWarning', {
                  amount: formatPaise(penaltyInfo.penaltyPaise),
                  minutes: SCHEDULED_RIDE_POLICY.releaseWithoutPenaltyUntilMinutes,
                })}
              </Text>
            </Card>
          ) : null}
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <AppButton
              label={t('common.cancel')}
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() => setReleaseSheetOpen(false)}
            />
            <AppButton
              label={t('scheduled.confirmReleaseCta')}
              variant="danger"
              loading={releaseBusy}
              style={{ flex: 1 }}
              onPress={() => void handleReleaseConfirmed()}
            />
          </View>
        </View>
      </BottomSheet>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  notesBox: {
    borderWidth: 1,
  },
  reasonChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
  },
});

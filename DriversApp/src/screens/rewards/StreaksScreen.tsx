import { CompositeNavigationProp, useIsFocused, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  EmptyState,
  Icon,
  IconButton,
  ListRow,
  ProgressBar,
  ScreenContainer,
  ScreenHeader,
  SectionHeader,
  Skeleton,
  StatusChip,
  Toggle,
} from '../../components';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { ArcDial } from '../../components/glass/ArcDial';
import { AnimatedMilestoneFire } from '../../components/rewards/AnimatedMilestoneFire';
import { useTheme } from '../../hooks/useTheme';
import { HomeStackParamList, MainTabsParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { StreakMilestone } from '../../types';
import { formatPaise, formatShortDate } from '../../utils/format';
import {
  deriveMilestoneTrackItems,
  formatIndiaYearMonthLabel,
  getStreakHistoryBounds,
  KM_PER_COIN,
  shiftIndiaYearMonth,
  STREAK_MILESTONES,
  toIndiaDay,
  toIndiaYearMonth,
} from '../../utils/streak';
import { StreakCalendarCard } from './StreakCalendarCard';
import { StreakHowItWorksSheet } from './StreakHowItWorksSheet';

type Nav = CompositeNavigationProp<
  NativeStackNavigationProp<HomeStackParamList, 'Streaks'>,
  NativeStackNavigationProp<MainTabsParamList>
>;

export function StreaksScreen() {
  const navigation = useNavigation<Nav>();
  const isFocused = useIsFocused();
  const { colors, layout, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const driverId = useAppStore((s) => s.driver?.id ?? 'anon');
  const streakState = useAppStore((s) => s.streakState);
  const streakMonthsCache = useAppStore((s) => s.streakMonthsCache);
  const celebratedMilestonesByMonth = useAppStore((s) => s.celebratedMilestonesByMonth);
  const claimedMilestonesByMonth = useAppStore((s) => s.claimedMilestonesByMonth);
  const coinState = useAppStore((s) => s.coinState);
  const refreshStreaks = useAppStore((s) => s.refreshStreaks);
  const fetchStreakMonth = useAppStore((s) => s.fetchStreakMonth);
  const celebrateAndClaimMilestone = useAppStore((s) => s.celebrateAndClaimMilestone);
  const setStreakOptIn = useAppStore((s) => s.setStreakOptIn);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const [howVisible, setHowVisible] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [celebrationBanner, setCelebrationBanner] = useState<{
    milestone: StreakMilestone;
    bonusPaise: number;
  } | null>(null);
  const [replayTicks, setReplayTicks] = useState<Record<number, number>>({});

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((val) => {
        if (active) setReduceMotion(Boolean(val));
      })
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (val) => {
      setReduceMotion(Boolean(val));
    });
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  const bounds = getStreakHistoryBounds();
  const [selectedYearMonth, setSelectedYearMonth] = useState(() => toIndiaYearMonth());
  const [monthLoading, setMonthLoading] = useState(false);
  const [monthError, setMonthError] = useState<string | null>(null);

  const activeMonthSummary = streakMonthsCache[`${driverId}::${selectedYearMonth}`] ?? null;
  const canPrevMonth = selectedYearMonth > bounds.minMonth;
  const canNextMonth = selectedYearMonth < bounds.currentMonth;

  const loadMonth = useCallback(
    async (ym: string, force = false) => {
      setMonthLoading(true);
      setMonthError(null);
      try {
        await fetchStreakMonth(ym, { force });
      } catch (err) {
        setMonthError(err instanceof Error ? err.message : t('system.genericErrorBody'));
      } finally {
        setMonthLoading(false);
      }
    },
    [fetchStreakMonth, t],
  );

  useEffect(() => {
    let active = true;
    void fetchStreakMonth(selectedYearMonth, { force: false })
      .then(() => {
        if (active) setMonthError(null);
      })
      .catch((err) => {
        if (active) {
          setMonthError(err instanceof Error ? err.message : t('system.genericErrorBody'));
        }
      });
    return () => {
      active = false;
    };
  }, [selectedYearMonth, fetchStreakMonth, t]);

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(false);
      try {
        await refreshStreaks();
      } catch {
        setError(true);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [refreshStreaks],
  );

  useEffect(() => {
    let active = true;
    void refreshStreaks()
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshStreaks]);

  const todayIst = toIndiaDay(new Date());
  const currentMonthIst = toIndiaYearMonth();
  const kmRemaining = Math.max(0, Number((KM_PER_COIN - coinState.eligibleKm).toFixed(1)));
  const targetMilestone = streakState.nextMilestone ?? STREAK_MILESTONES[STREAK_MILESTONES.length - 1] ?? 30;

  const celebratedCurrentMonth = useMemo(
    () => celebratedMilestonesByMonth[currentMonthIst] ?? [],
    [celebratedMilestonesByMonth, currentMonthIst],
  );
  const claimedCurrentMonth = useMemo(
    () => claimedMilestonesByMonth[currentMonthIst] ?? [],
    [claimedMilestonesByMonth, currentMonthIst],
  );

  const milestoneTrackItems = useMemo(
    () =>
      deriveMilestoneTrackItems({
        milestones: STREAK_MILESTONES,
        currentStreak: streakState.currentStreak,
        reachedMilestones: streakState.reachedMilestones,
        nextMilestone: streakState.nextMilestone,
        celebratedMilestones: celebratedCurrentMonth,
        claimedMilestones: claimedCurrentMonth,
      }),
    [streakState.currentStreak, streakState.reachedMilestones, streakState.nextMilestone, celebratedCurrentMonth, claimedCurrentMonth],
  );

  useEffect(() => {
    if (!isFocused) return;
    const newlyReached = milestoneTrackItems.filter((item) => item.justReached);
    if (newlyReached.length === 0) return;

    const celebratedItems: { milestone: StreakMilestone; bonusPaise: number }[] = [];
    for (const item of newlyReached) {
      const result = celebrateAndClaimMilestone(currentMonthIst, item.milestone);
      if (result.celebratedNow) {
        celebratedItems.push({ milestone: item.milestone, bonusPaise: result.bonusPaise });
      }
    }
    if (celebratedItems.length === 0) return;

    const timer = setTimeout(() => {
      setReplayTicks((prev) => {
        const next = { ...prev };
        for (const c of celebratedItems) {
          next[c.milestone] = (next[c.milestone] ?? 0) + 1;
        }
        return next;
      });
      setCelebrationBanner(celebratedItems[celebratedItems.length - 1]);
      if (!reduceMotion) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
          () => undefined,
        );
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [isFocused, milestoneTrackItems, celebrateAndClaimMilestone, currentMonthIst, reduceMotion]);

  return (
    <ScreenContainer
      refreshing={refreshing}
      onRefresh={() => void loadData(true)}
      header={
        <ScreenHeader
          title={t('streaks.title')}
          onBack={() => navigation.goBack()}
          right={
            <IconButton
              icon="Info"
              variant="tinted"
              accessibilityLabel={t('streaks.howItWorks')}
              onPress={() => setHowVisible(true)}
            />
          }
        />
      }
    >
      {loading ? (
        <View style={{ gap: spacing.sm }}>
          <Skeleton height={150} />
          <Skeleton height={90} />
          <Skeleton height={180} />
        </View>
      ) : error ? (
        <EmptyState
          icon="AlertCircle"
          title={t('system.genericErrorTitle')}
          body={t('system.genericErrorBody')}
          actionLabel={t('common.retry')}
          onAction={() => void loadData(false)}
        />
      ) : (
        <View style={{ gap: spacing.md }}>
          <Card>
            <ListRow
              title={t('streaks.optInLabel')}
              icon="Flame"
              iconTone="primary"
              hideDivider={streakState.optedIn}
              right={
                <Toggle
                  value={streakState.optedIn}
                  onValueChange={(val) => void setStreakOptIn(val)}
                  accessibilityLabel={t('streaks.optInLabel')}
                />
              }
            />
            {!streakState.optedIn ? (
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[typography.caption, { color: colors.textSecondary, marginTop: 6 }]}
              >
                {t('streaks.pausedNotice')}
              </Text>
            ) : null}
          </Card>

          <Card ink padding={22} style={{ gap: spacing.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
              <ArcDial
                progress={streakState.currentStreak / targetMilestone}
                size={112}
                strokeWidth={10}
                colors={{ track: 'rgba(241,247,252,0.2)', progress: colors.goldOnInk }}
              >
                <Icon name="Flame" size={34} color={colors.goldOnInk} />
              </ArcDial>
              <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Icon name="Flame" size={18} color={colors.goldOnInk} />
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    style={[typography.mediumNumber, { color: colors.onInk, fontSize: 26 }]}
                  >
                    {streakState.currentStreak} / {targetMilestone}
                  </Text>
                </View>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.caption, { color: colors.onInkMuted }]}
                >
                  {t('streaks.longestStreak', { count: streakState.longestStreak })}
                </Text>
                <StatusChip
                  label={
                    streakState.todayQualified
                      ? t('streaks.rideCompletedToday')
                      : t('streaks.noRideYetToday')
                  }
                  tone={streakState.todayQualified ? 'online' : 'info'}
                />
              </View>
            </View>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.caption, { color: colors.onInkMuted }]}
            >
              {t('streaks.neutralNote')}
            </Text>
          </Card>

          {celebrationBanner ? (
            <Card
              style={{
                backgroundColor: colors.primarySoft,
                borderColor: colors.border,
                gap: 4,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Icon name="Flame" size={20} color={colors.primary} />
                <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.subtitle, { color: colors.textPrimary, flex: 1 }]}>
                  {t('streaks.milestoneCelebrationTitle', { day: celebrationBanner.milestone })}
                </Text>
              </View>
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.body, { color: colors.textSecondary }]}>
                {t('streaks.milestoneCelebrationBody', {
                  day: celebrationBanner.milestone,
                  bonus: formatPaise(celebrationBanner.bonusPaise),
                })}
              </Text>
            </Card>
          ) : null}

          <Card style={{ gap: spacing.sm }}>
            <SectionHeader title={t('streaks.milestonesTitle')} />
            <View style={{ gap: spacing.xs }}>
              {milestoneTrackItems.map((item) => {
                const isReachedOrClaimed = item.status === 'reached' || item.status === 'claimed';
                const statusLabel =
                  item.status === 'claimed'
                    ? t('streaks.milestoneStatusClaimed')
                    : item.status === 'reached'
                      ? t('streaks.milestoneStatusReached')
                      : item.status === 'in_progress'
                        ? t('streaks.milestoneStatusInProgress')
                        : t('streaks.milestoneStatusLocked');

                return (
                  <Pressable
                    key={item.milestone}
                    accessibilityRole="button"
                    accessibilityLabel={`${t('streaks.milestoneLocked', { day: item.milestone })} • ${statusLabel}`}
                    onPress={() => {
                      if (!isReachedOrClaimed) return;
                      setReplayTicks((prev) => ({
                        ...prev,
                        [item.milestone]: (prev[item.milestone] ?? 0) + 1,
                      }));
                      setCelebrationBanner({
                        milestone: item.milestone,
                        bonusPaise: item.bonusPaise,
                      });
                    }}
                    style={[
                      styles.milestoneTrackCard,
                      {
                        minHeight: layout.hitTargetMin,
                        backgroundColor: isReachedOrClaimed
                          ? colors.primarySoft
                          : item.status === 'in_progress'
                            ? colors.surfaceTinted
                            : colors.inputFill,
                        borderColor: isReachedOrClaimed
                          ? colors.primary
                          : item.status === 'in_progress'
                            ? colors.primary
                            : colors.border,
                        borderRadius: radii.lg,
                        padding: spacing.sm,
                      },
                    ]}
                  >
                    <AnimatedMilestoneFire
                      reached={isReachedOrClaimed}
                      triggerKey={replayTicks[item.milestone] ?? 0}
                      reduceMotion={reduceMotion}
                      focused={isFocused}
                      inactiveColor={colors.textMuted}
                    />
                    <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <Text
                          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                          style={[typography.bodyStrong, { color: colors.textPrimary }]}
                        >
                          {t('streaks.milestoneLocked', { day: item.milestone })} • {formatPaise(item.bonusPaise)}
                        </Text>
                        <StatusChip
                          label={statusLabel}
                          tone={isReachedOrClaimed ? 'online' : item.status === 'in_progress' ? 'info' : 'offline'}
                        />
                      </View>
                      <ProgressBar
                        progress={item.progressRatio}
                        tone={isReachedOrClaimed ? 'online' : 'primary'}
                      />
                      {isReachedOrClaimed ? (
                        <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.primary }]}>
                          {t('streaks.tapToReplayFire')}
                        </Text>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </Card>

          <Card style={{ gap: spacing.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs }}>
              <IconButton
                icon="ChevronLeft"
                variant="tinted"
                accessibilityLabel={t('streaks.prevMonthLabel')}
                disabled={!canPrevMonth}
                onPress={() => {
                  if (canPrevMonth) {
                    setSelectedYearMonth((ym) => shiftIndiaYearMonth(ym, -1));
                  }
                }}
              />
              <View style={{ flex: 1, alignItems: 'center' }}>
                <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.subtitle, { color: colors.textPrimary }]}>
                  {formatIndiaYearMonthLabel(selectedYearMonth)}
                </Text>
                <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textMuted }]}>
                  {t('streaks.historyLimitHint')}
                </Text>
              </View>
              <IconButton
                icon="ChevronRight"
                variant="tinted"
                accessibilityLabel={t('streaks.nextMonthLabel')}
                disabled={!canNextMonth}
                onPress={() => {
                  if (canNextMonth) {
                    setSelectedYearMonth((ym) => shiftIndiaYearMonth(ym, 1));
                  }
                }}
              />
            </View>

            {monthLoading ? (
              <Skeleton height={88} />
            ) : monthError ? (
              <View style={{ gap: spacing.xs }}>
                <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.caption, { color: colors.danger }]}>
                  {monthError}
                </Text>
                <AppButton
                  label={t('common.retry')}
                  variant="secondary"
                  onPress={() => void loadMonth(selectedYearMonth, true)}
                />
              </View>
            ) : activeMonthSummary?.isEmpty ? (
              <EmptyState
                icon="Calendar"
                title={t('streaks.emptyMonthTitle')}
                body={t('streaks.emptyMonthBody', { month: formatIndiaYearMonthLabel(selectedYearMonth) })}
              />
            ) : activeMonthSummary ? (
              <View style={{ gap: spacing.xs }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                  <StatusChip
                    label={t('streaks.monthCompletedDays', { count: activeMonthSummary.daysCompleted })}
                    tone="online"
                    icon="CheckCircle2"
                  />
                  <StatusChip
                    label={t('streaks.monthMissedDays', { count: activeMonthSummary.daysMissed })}
                    tone="warning"
                    icon="Clock"
                  />
                  <StatusChip
                    label={t('streaks.monthLongestStreak', { count: activeMonthSummary.longestStreakInMonth })}
                    tone="accent"
                    icon="Flame"
                  />
                </View>
                <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.body, { color: colors.textPrimary }]}>
                  {t('streaks.monthTripsSummary', {
                    trips: activeMonthSummary.tripsCompleted,
                    target: activeMonthSummary.targetTrips,
                    bonus: formatPaise(activeMonthSummary.bonusEarnedPaise),
                  })}
                </Text>
                <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: activeMonthSummary.targetAchieved ? colors.online : colors.textSecondary }]}>
                  {activeMonthSummary.targetAchieved ? t('streaks.targetAchieved') : t('streaks.targetNotAchieved')}
                </Text>
                {activeMonthSummary.previousMonthComparison ? (
                  <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textSecondary }]}>
                    {t('streaks.prevMonthComparison', {
                      tripsDelta:
                        activeMonthSummary.previousMonthComparison.tripsDelta >= 0
                          ? `+${activeMonthSummary.previousMonthComparison.tripsDelta}`
                          : String(activeMonthSummary.previousMonthComparison.tripsDelta),
                      streakDelta:
                        activeMonthSummary.previousMonthComparison.streakDelta >= 0
                          ? `+${activeMonthSummary.previousMonthComparison.streakDelta}`
                          : String(activeMonthSummary.previousMonthComparison.streakDelta),
                    })}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </Card>

          <StreakCalendarCard
            todayIst={todayIst}
            yearMonth={selectedYearMonth}
            monthTitle={formatIndiaYearMonthLabel(selectedYearMonth)}
            history={activeMonthSummary ? activeMonthSummary.days : streakState.history}
          />

          <Card style={{ gap: spacing.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <ArcDial size={52} strokeWidth={4} progress={coinState.eligibleKm / KM_PER_COIN}>
                <Icon name="Coins" size={22} color={colors.primary} />
              </ArcDial>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.subtitle, { color: colors.textPrimary }]}
                >
                  {t('streaks.coinsTitle')}: {coinState.coinBalance}
                </Text>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.caption, { color: colors.textSecondary }]}
                >
                  {t('streaks.coinsFormula')}
                </Text>
              </View>
            </View>
            <ProgressBar progress={coinState.eligibleKm / KM_PER_COIN} tone="accent" />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textPrimary, fontWeight: '600' }]}
            >
              {t('streaks.coinsToNext', { km: kmRemaining })}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.caption, { color: colors.textMuted }]}
            >
              {t('streaks.coinsValueNote')}
            </Text>
          </Card>

          <SectionHeader title={t('streaks.ledgerTitle')} />
          {coinState.ledger.length === 0 ? (
            <EmptyState
              icon="Coins"
              title={t('streaks.ledgerTitle')}
              body={t('streaks.ledgerEmpty')}
            />
          ) : (
            <Card style={{ gap: spacing.xs }}>
              {coinState.ledger.map((entry, idx) => (
                <ListRow
                  key={entry.id}
                  title={`Trip ${entry.tripId}`}
                  subtitle={`${formatShortDate(entry.date)} • ${entry.km.toFixed(1)} km`}
                  icon="Coins"
                  iconTone="accent"
                  hideDivider={idx === coinState.ledger.length - 1}
                  right={<StatusChip label={`+${entry.coins}`} tone="accent" icon="Coins" />}
                />
              ))}
            </Card>
          )}

          <AppButton
            label={t('streaks.howItWorks')}
            variant="secondary"
            icon="Info"
            onPress={() => setHowVisible(true)}
          />
        </View>
      )}

      <StreakHowItWorksSheet
        visible={howVisible}
        onClose={() => setHowVisible(false)}
        exclusionReason={streakState.lastExclusionReason}
        resetReason={streakState.lastResetReason}
        onContactSupport={() =>
          navigation.navigate('AccountTab', { screen: 'Support', initial: false })
        }
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  milestoneTrackCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
  },
});

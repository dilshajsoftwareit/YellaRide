import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import {
  AppButton,
  Avatar,
  AvatarFrame,
  BottomSheet,
  Card,
  Icon,
  InnerTile,
  ScreenContainer,
  ScreenHeader,
  StatusChip,
} from '../../components';
import { GlassSegmented } from '../../components/glass/GlassSegmented';
import { TryTierSheet } from '../../components/subscription/TryTierSheet';
import { FakeCheckoutSheet, WalletCheckoutOutcomePayload } from '../../components/wallet/FakeCheckoutSheet';
import {
  getPlanBenefitsWithInheritance,
  SUBSCRIPTION_PLANS,
  SUBSCRIPTION_TIER_ORDER,
} from '../../config/subscriptionPlans';
import { isDemoMode } from '../../config/policy';
import { useTheme } from '../../hooks/useTheme';
import { safeGoBack, useHardwareBackFallback } from '../../navigation/safeGoBack';
import { AccountStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { useWalletPrototypeStore } from '../../store/walletPrototypeStore';
import { CONTENT_MAX_WIDTH, MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { BillingCycle, PaidSubscriptionTierId } from '../../types';
import { earningsPeriod } from '../../utils/earningsPeriod';
import { formatPaise, formatShortDate } from '../../utils/format';
import { resolveApprovedProfilePhotoUri } from '../../utils/profilePhoto';
import {
  computeWalletSubscriptionBreakdown,
  evaluateSubscriptionStatus,
} from '../../utils/subscriptionHelpers';

type Props = NativeStackScreenProps<AccountStackParamList, 'Subscription'>;

export function SubscriptionScreen({ navigation }: Props) {
  const { colors, radii, spacing, typography } = useTheme();
  useHardwareBackFallback(navigation, 'Account');
  const { t } = useTranslation();
  const { width: winWidth } = useWindowDimensions();

  const driver = useAppStore((s) => s.driver);
  const todayEarnings = useAppStore((s) => s.todayEarnings);
  const todayTripsCount = useAppStore((s) => s.todayTripsCount);
  const subscription = useAppStore((s) => s.subscription);
  const subscribeToPlan = useAppStore((s) => s.subscribeToPlan);
  const changeSubscriptionPlan = useAppStore((s) => s.changeSubscriptionPlan);
  const renewSubscription = useAppStore((s) => s.renewSubscription);
  const cancelSubscription = useAppStore((s) => s.cancelSubscription);
  const showToast = useAppStore((s) => s.showToast);

  const walletWithdrawablePaise = useWalletPrototypeStore((s) => s.balances.withdrawablePaise);
  const paySubscriptionFromWallet = useWalletPrototypeStore((s) => s.paySubscriptionFromWallet);
  const refundSubscriptionFromWallet = useWalletPrototypeStore(
    (s) => s.refundSubscriptionFromWallet,
  );

  const [billingCycle, setBillingCycle] = useState<BillingCycle>(subscription.billingCycle ?? 'monthly');
  const [tryTier, setTryTier] = useState<PaidSubscriptionTierId | null>(null);
  const [checkoutTier, setCheckoutTier] = useState<PaidSubscriptionTierId | null>(null);
  const [checkoutMode, setCheckoutMode] = useState<'subscribe' | 'renew'>('subscribe');
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [successTier, setSuccessTier] = useState<PaidSubscriptionTierId | null>(null);

  const evalSub = useMemo(() => evaluateSubscriptionStatus(subscription), [subscription]);
  const approvedUri = resolveApprovedProfilePhotoUri(driver);
  const monthStats = useMemo(
    () =>
      earningsPeriod(
        'month',
        todayEarnings,
        todayTripsCount,
        driver?.onlineHoursToday ?? 4.5,
      ),
    [todayEarnings, todayTripsCount, driver?.onlineHoursToday],
  );
  const lastMonthGrossPaise = Math.round(monthStats.gross * 100);

  const cardWidth = Math.min(CONTENT_MAX_WIDTH - 48, Math.max(270, winWidth - 56));
  const snapInterval = cardWidth + 12;

  const activePlan =
    evalSub.effectiveTier !== 'none' ? SUBSCRIPTION_PLANS[evalSub.effectiveTier] : null;

  const openCheckoutFor = (tier: PaidSubscriptionTierId, mode: 'subscribe' | 'renew' = 'subscribe') => {
    setCheckoutMode(mode);
    setCheckoutTier(tier);
  };

  const activateSelectedSubscription = () => {
    if (!checkoutTier) return null;
    return checkoutMode === 'renew'
      ? renewSubscription()
      : evalSub.isActive
        ? changeSubscriptionPlan(checkoutTier, billingCycle)
        : subscribeToPlan(checkoutTier, billingCycle);
  };

  const handleCheckoutOutcome = (
    _methodLabel: string,
    outcome: 'SUCCESS' | 'FAILED' | 'PENDING' | 'EXPIRED',
  ) => {
    if (!checkoutTier) return;
    if (outcome === 'SUCCESS') {
      setCheckoutLoading(true);
      const next = activateSelectedSubscription();
      setCheckoutLoading(false);
      setCheckoutTier(null);
      if (next && next.tier !== 'none') {
        setSuccessTier(next.tier);
      }
      showToast(t('subscription.activatedToast', { tier: t(`subscription.tiers.${checkoutTier}.name`) }), 'success');
      return;
    }
    setCheckoutTier(null);
    showToast(
      outcome === 'PENDING'
        ? t('subscription.paymentPendingToast')
        : t('subscription.paymentFailedToast'),
      'warning',
    );
  };

  const handleWalletCheckout = (payload: WalletCheckoutOutcomePayload) => {
    if (!checkoutTier) return;
    const planLabel = t(`subscription.tiers.${checkoutTier}.name`);
    if (payload.outcome !== 'SUCCESS') {
      setCheckoutTier(null);
      showToast(
        payload.outcome === 'PENDING'
          ? t('subscription.paymentPendingToast')
          : t('subscription.paymentFailedToast'),
        'warning',
      );
      return;
    }
    setCheckoutLoading(true);
    const refId = `SUB_${checkoutTier.toUpperCase()}_${Date.now()}`;
    let debited = false;
    try {
      if (payload.walletPaise > 0) {
        const debitRes = paySubscriptionFromWallet({
          amountPaise: payload.walletPaise,
          planLabel,
          referenceId: refId,
        });
        if (!debitRes.ok) {
          showToast(t('subscription.paymentFailedToast'), 'warning');
          setCheckoutTier(null);
          return;
        }
        debited = true;
      }
      const next = activateSelectedSubscription();
      if (!next || next.tier === 'none') {
        if (debited) {
          refundSubscriptionFromWallet({
            amountPaise: payload.walletPaise,
            planLabel,
            referenceId: refId,
          });
        }
        showToast(t('subscription.paymentFailedToast'), 'warning');
        setCheckoutTier(null);
        return;
      }
      setCheckoutTier(null);
      setSuccessTier(next.tier);
      showToast(t('subscription.activatedToast', { tier: planLabel }), 'success');
    } catch {
      if (debited) {
        refundSubscriptionFromWallet({
          amountPaise: payload.walletPaise,
          planLabel,
          referenceId: refId,
        });
      }
      setCheckoutTier(null);
      showToast(t('subscription.paymentFailedToast'), 'warning');
    } finally {
      setCheckoutLoading(false);
    }
  };

  const getTierPalette = (tier: PaidSubscriptionTierId) => {
    if (tier === 'silver') {
      return {
        grad: [colors.tierSilverStart, colors.tierSilverEnd] as const,
        border: colors.tierSilverBorder,
        text: colors.tierSilverText,
      };
    }
    if (tier === 'gold') {
      return {
        grad: [colors.tierGoldStart, colors.tierGoldEnd] as const,
        border: colors.tierGoldBorder,
        text: colors.tierGoldText,
      };
    }
    return {
      grad: [colors.tierDiamondStart, colors.tierDiamondEnd] as const,
      border: colors.tierDiamondBorder,
      text: colors.tierDiamondText,
    };
  };

  const checkoutPricePaise = checkoutTier
    ? billingCycle === 'yearly'
      ? SUBSCRIPTION_PLANS[checkoutTier].yearlyPricePaise
      : SUBSCRIPTION_PLANS[checkoutTier].monthlyPricePaise
    : 0;

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t('subscription.title')}
          onBack={() => safeGoBack(navigation, 'Account')}
        />
      }
    >
      {/* Driver Profile Preview Card with active AvatarFrame */}
      <Card hero style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md }}>
        <AvatarFrame tier={evalSub.effectiveTier} size={62}>
          <Avatar name={driver?.name ?? 'Driver'} uri={approvedUri} size={62} />
        </AvatarFrame>
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.subtitle, { color: colors.textPrimary }]}>
            {activePlan ? t(activePlan.nameKey) : t('subscription.noPlanTitle')}
          </Text>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.caption, { color: colors.textSecondary }]}>
            {activePlan && subscription.renewsAt
              ? t('subscription.renewsOn', {
                  date: formatShortDate(subscription.renewsAt),
                  days: evalSub.daysRemaining,
                })
              : evalSub.isExpired
                ? t('subscription.expiredBody')
                : evalSub.isCancelled
                  ? t('subscription.cancelledBody')
                  : t('subscription.noPlanSubtitle')}
          </Text>
          {activePlan ? (
            <StatusChip
              label={t('subscription.activeCommissionBadge', { pct: activePlan.commissionDiscountPct })}
              tone={activePlan.id}
              icon={activePlan.badgeIcon}
            />
          ) : null}
        </View>
      </Card>

      {/* 3-day expiry warning banner or expired banner */}
      {evalSub.isExpiringSoon && activePlan ? (
        <Card
          tinted
          style={{
            marginBottom: spacing.md,
            borderWidth: 1,
            borderColor: colors.warning,
            gap: spacing.xs,
          }}
        >
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.warning }]}>
            {t('subscription.renewBannerTitle', { days: evalSub.daysRemaining })}
          </Text>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.caption, { color: colors.textSecondary }]}>
            {t('subscription.renewBannerBody')}
          </Text>
          <AppButton
            label={t('subscription.renewNowCta')}
            variant="primary"
            icon="RefreshCw"
            onPress={() => openCheckoutFor(activePlan.id, 'renew')}
          />
        </Card>
      ) : null}

      {evalSub.isExpired && subscription.tier !== 'none' ? (
        <Card
          tinted
          style={{
            marginBottom: spacing.md,
            borderWidth: 1,
            borderColor: colors.danger,
            gap: spacing.xs,
          }}
        >
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.danger }]}>
            {t('subscription.expiredTitle')}
          </Text>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.caption, { color: colors.textSecondary }]}>
            {t('subscription.expiredBody')}
          </Text>
          <AppButton
            label={t('subscription.renewNowCta')}
            variant="danger"
            icon="RefreshCw"
            onPress={() => openCheckoutFor(subscription.tier as PaidSubscriptionTierId, 'renew')}
          />
        </Card>
      ) : null}

      {/* Billing cycle switcher */}
      <GlassSegmented
        value={billingCycle}
        onChange={setBillingCycle}
        options={[
          { value: 'monthly', label: t('subscription.monthly') },
          { value: 'yearly', label: t('subscription.yearlySave') },
        ]}
      />

      {/* Horizontal snap carousel of Silver / Gold / Diamond metallic cards */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={snapInterval}
        decelerationRate="fast"
        contentContainerStyle={{ gap: 12, paddingVertical: spacing.xs }}
        style={{ marginBottom: spacing.md }}
      >
        {SUBSCRIPTION_TIER_ORDER.map((tierId) => {
          const { plan, inheritedFromTier, ownBenefits } = getPlanBenefitsWithInheritance(tierId);
          const pal = getTierPalette(tierId);
          const isCurrent = evalSub.isActive && evalSub.effectiveTier === tierId;
          const activeRank = activePlan ? activePlan.rank : 0;
          const pricePaise =
            billingCycle === 'yearly' ? plan.yearlyPricePaise : plan.monthlyPricePaise;
          const ctaLabel = isCurrent
            ? t('subscription.currentPlanCta')
            : activeRank === 0
              ? t('subscription.subscribeCta')
              : plan.rank > activeRank
                ? t('subscription.upgradeCta')
                : t('subscription.downgradeCta');

          return (
            <View
              key={tierId}
              style={[
                styles.tierCardOuter,
                {
                  width: cardWidth,
                  borderRadius: radii.lg,
                  borderColor: pal.border,
                },
              ]}
            >
              <LinearGradient
                colors={pal.grad}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.tierHeaderGrad, { borderTopLeftRadius: radii.lg - 1, borderTopRightRadius: radii.lg - 1 }]}
              >
                <View style={styles.tierTopRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Icon name={plan.badgeIcon} size={22} color={pal.text} strokeWidth={2} />
                    <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.title, { color: pal.text }]}>
                      {t(plan.nameKey)}
                    </Text>
                  </View>
                  <View style={[styles.savingBadge, { backgroundColor: colors.glassSolid, borderRadius: radii.pill }]}>
                    <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textPrimary, fontWeight: '700' }]}>
                      {billingCycle === 'yearly'
                        ? t('subscription.savePctBadge', { pct: plan.annualSavingPercent })
                        : `-${plan.commissionDiscountPct}% fee`}
                    </Text>
                  </View>
                </View>

                <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.largeNumber, { color: pal.text }]}>
                  {formatPaise(pricePaise)}
                  <Text style={[typography.caption, { color: pal.text }]}>
                    {billingCycle === 'yearly' ? ` / ${t('subscription.yearShort')}` : ` / ${t('subscription.monthShort')}`}
                  </Text>
                </Text>
                <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.caption, { color: pal.text }]}>
                  {t('subscription.altCyclePrice', {
                    monthly: formatPaise(plan.monthlyPricePaise),
                    yearly: formatPaise(plan.yearlyPricePaise),
                  })}
                </Text>
              </LinearGradient>

              <View style={[styles.tierBody, { backgroundColor: colors.glassStrong, gap: spacing.xs }]}>
                <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.caption, { color: colors.textSecondary }]}>
                  {t(plan.taglineKey)}
                </Text>

                {inheritedFromTier ? (
                  <InnerTile padding={8} style={{ borderWidth: 1, borderColor: colors.glassBorder }}>
                    <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.primary, fontWeight: '700' }]}>
                      {t('subscription.everythingInPlus', {
                        tier: t(`subscription.tiers.${inheritedFromTier}.name`),
                      })}
                    </Text>
                  </InnerTile>
                ) : null}

                <View style={{ gap: 6, marginVertical: 4 }}>
                  {ownBenefits.map((b) => (
                    <View key={b.id} style={styles.benefitLine}>
                      <Icon name="Check" size={14} color={colors.online} strokeWidth={2.2} />
                      <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.caption, { color: colors.textPrimary, flex: 1 }]}>
                        {b.params ? t(b.labelKey, b.params) : t(b.labelKey)}
                      </Text>
                    </View>
                  ))}
                </View>

                <View style={{ gap: spacing.xs, marginTop: 'auto' as unknown as number }}>
                  <AppButton
                    label={t('subscription.previewFrameCta')}
                    variant="secondary"
                    icon="Sparkles"
                    onPress={() => setTryTier(tierId)}
                  />
                  <AppButton
                    label={ctaLabel}
                    variant={isCurrent ? 'ghost' : 'primary'}
                    disabled={isCurrent}
                    onPress={() => openCheckoutFor(tierId, 'subscribe')}
                  />
                </View>
              </View>
            </View>
          );
        })}
      </ScrollView>

      {evalSub.isActive ? (
        <AppButton
          label={t('subscription.cancelPlanCta')}
          variant="danger"
          icon="XCircle"
          onPress={() => setCancelConfirmOpen(true)}
        />
      ) : null}

      {process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode() ? (
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.caption, { color: colors.textMuted, textAlign: 'center', marginTop: spacing.md }]}
        >
          {t('subscription.demoDisclaimer')}
        </Text>
      ) : null}

      <TryTierSheet
        visible={tryTier !== null}
        tier={tryTier}
        driverName={driver?.name ?? 'Driver'}
        avatarUri={approvedUri}
        lastMonthGrossEarningsPaise={lastMonthGrossPaise}
        onClose={() => setTryTier(null)}
        onSelectPlan={(selectedTier) => openCheckoutFor(selectedTier, 'subscribe')}
      />

      <FakeCheckoutSheet
        visible={checkoutTier !== null}
        amountPaise={checkoutPricePaise}
        loading={checkoutLoading}
        allowWallet
        walletWithdrawablePaise={walletWithdrawablePaise}
        referenceId={checkoutTier ? `SUB_${checkoutTier.toUpperCase()}_${billingCycle.toUpperCase()}` : 'SUB_PLAN'}
        payeeVpa="yellaride.subscriptions@okaxis"
        payeeName="YellaRide Partner Plans"
        onNavigateAddMoney={() => {
          const shortfall = computeWalletSubscriptionBreakdown(
            walletWithdrawablePaise,
            checkoutPricePaise,
          ).remainderPaise;
          setCheckoutTier(null);
          (navigation.getParent() as { navigate?: (...args: unknown[]) => void } | undefined)?.navigate?.(
            'EarningsTab',
            {
              screen: 'WalletAddMoney',
              params: { prefillPaise: shortfall > 0 ? shortfall : checkoutPricePaise },
              initial: false,
            },
          );
        }}
        onWalletCheckout={handleWalletCheckout}
        onClose={() => setCheckoutTier(null)}
        onSimulateOutcome={handleCheckoutOutcome}
      />

      {/* Cancel confirmation */}
      <BottomSheet visible={cancelConfirmOpen} onClose={() => setCancelConfirmOpen(false)}>
        <View style={{ gap: spacing.sm }}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}>
            {t('subscription.cancelConfirmTitle')}
          </Text>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}>
            {t('subscription.cancelConfirmBody')}
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <AppButton
              label={t('common.back')}
              variant="secondary"
              onPress={() => setCancelConfirmOpen(false)}
              style={{ flex: 1 }}
            />
            <AppButton
              label={t('subscription.cancelPlanCta')}
              variant="danger"
              onPress={() => {
                setCancelConfirmOpen(false);
                cancelSubscription();
                showToast(t('subscription.cancelledToast'), 'info');
              }}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </BottomSheet>

      {/* Success activation modal with new AvatarFrame */}
      <BottomSheet visible={successTier !== null} onClose={() => setSuccessTier(null)}>
        <View style={{ alignItems: 'center', gap: spacing.md }}>
          {successTier ? (
            <AvatarFrame tier={successTier} size={78}>
              <Avatar name={driver?.name ?? 'Driver'} uri={approvedUri} size={78} />
            </AvatarFrame>
          ) : null}
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}>
            {successTier
              ? t('subscription.successTitle', { tier: t(`subscription.tiers.${successTier}.name`) })
              : ''}
          </Text>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}>
            {t('subscription.successBody')}
          </Text>
          <AppButton
            label={t('common.done')}
            variant="primary"
            onPress={() => setSuccessTier(null)}
            style={{ width: '100%' }}
          />
        </View>
      </BottomSheet>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  tierCardOuter: {
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  tierHeaderGrad: {
    padding: 16,
    gap: 6,
  },
  tierTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  savingBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tierBody: {
    padding: 16,
    flex: 1,
  },
  benefitLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});

import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, StyleSheet, Text, View } from 'react-native';

import { getPlanBenefitsWithInheritance } from '../../config/subscriptionPlans';
import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { PaidSubscriptionTierId } from '../../types';
import { formatPaise } from '../../utils/format';
import { estimateMonthlyCommissionSavingsPaise } from '../../utils/subscriptionHelpers';
import { AppButton } from '../AppButton';
import { Avatar } from '../Avatar';
import { AvatarFrame } from '../AvatarFrame';
import { BottomSheet } from '../BottomSheet';
import { useReducedEffects } from '../glass/GlassBackground';
import { Icon } from '../Icon';
import { InnerTile } from '../InnerTile';
import { StatusChip } from '../StatusChip';

interface TryTierSheetProps {
  visible: boolean;
  tier: PaidSubscriptionTierId | null;
  driverName: string;
  avatarUri?: string;
  lastMonthGrossEarningsPaise: number;
  onClose: () => void;
  onSelectPlan?: (tier: PaidSubscriptionTierId) => void;
}

/**
 * Interactive "Try this tier" preview sheet:
 * 1. Live profile preview with <AvatarFrame tier={...}> around the driver's real avatar/initials
 * 2. Mini commission savings calculator based on last month's mock earnings
 * 3. Staggered animated benefits list (static under reduced motion)
 * Never mutates real subscription state.
 */
export function TryTierSheet({
  visible,
  tier,
  driverName,
  avatarUri,
  lastMonthGrossEarningsPaise,
  onClose,
  onSelectPlan,
}: TryTierSheetProps) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const reduced = useReducedEffects();
  const [revealAnim] = useState(() => new Animated.Value(reduced ? 1 : 0));

  useEffect(() => {
    if (!visible || !tier) return;
    if (reduced) {
      revealAnim.setValue(1);
      return;
    }
    revealAnim.setValue(0);
    Animated.timing(revealAnim, {
      toValue: 1,
      duration: 380,
      useNativeDriver: true,
    }).start();
  }, [visible, tier, reduced, revealAnim]);

  if (!tier) return null;

  const { plan, inheritedFromTier, allBenefits } = getPlanBenefitsWithInheritance(tier);
  const savingsPaise = estimateMonthlyCommissionSavingsPaise(lastMonthGrossEarningsPaise, tier);

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={{ gap: spacing.md }}>
        <View style={styles.previewHeader}>
          <AvatarFrame tier={tier} size={72}>
            <Avatar name={driverName} uri={avatarUri} size={72} />
          </AvatarFrame>
          <View style={{ alignItems: 'center', gap: 4 }}>
            <StatusChip
              label={t(plan.nameKey)}
              tone={tier}
              icon={plan.badgeIcon}
            />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}
            >
              {t('subscription.tryTitle', { tier: t(plan.nameKey) })}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.caption, { color: colors.textSecondary, textAlign: 'center' }]}
            >
              {t('subscription.trySubtitle')}
            </Text>
          </View>
        </View>

        <InnerTile
          padding={14}
          style={{
            gap: 4,
            borderWidth: 1,
            borderColor: colors.primary,
          }}
        >
          <View style={styles.calcTop}>
            <Icon name="TrendingUp" size={16} color={colors.online} />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textSecondary, fontWeight: '700' }]}
            >
              {t('subscription.savingsCalcTitle')}
            </Text>
          </View>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.bodyStrong, { color: colors.textPrimary }]}
          >
            {t('subscription.savingsCalcBody', {
              saved: formatPaise(savingsPaise),
              earnings: formatPaise(lastMonthGrossEarningsPaise),
            })}
          </Text>
        </InnerTile>

        <Animated.View
          style={{
            gap: 8,
            opacity: revealAnim,
            transform: [
              {
                translateY: revealAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [10, 0],
                }),
              },
            ],
          }}
        >
          {inheritedFromTier ? (
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.primary, fontWeight: '700' }]}
            >
              {t('subscription.everythingInPlus', {
                tier: t(`subscription.tiers.${inheritedFromTier}.name`),
              })}
            </Text>
          ) : null}
          {allBenefits.slice(0, 5).map((benefit) => (
            <View key={benefit.id} style={styles.benefitRow}>
              <Icon name="CheckCircle2" size={15} color={colors.online} />
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[typography.caption, { color: colors.textPrimary, flex: 1 }]}
              >
                {benefit.params ? t(benefit.labelKey, benefit.params) : t(benefit.labelKey)}
              </Text>
            </View>
          ))}
        </Animated.View>

        <View style={styles.btnRow}>
          <AppButton
            label={t('common.close')}
            variant="secondary"
            onPress={onClose}
            style={{ flex: 1 }}
          />
          {onSelectPlan ? (
            <AppButton
              label={t('subscription.chooseTierCta', { tier: t(plan.nameKey) })}
              variant="primary"
              onPress={() => {
                onClose();
                onSelectPlan(tier);
              }}
              style={{ flex: 1.4 }}
            />
          ) : null}
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  previewHeader: {
    alignItems: 'center',
    gap: 10,
  },
  calcTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
  },
});

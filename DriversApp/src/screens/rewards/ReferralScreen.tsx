import { useUiText } from '../../i18n/useUiText';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share, StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  EmptyState,
  IconBadge,
  ListRow,
  ScreenContainer,
  ScreenHeader,
  SectionHeader,
  StatusChip,
} from '../../components';
import { useTheme } from '../../hooks/useTheme';
import { HomeStackParamList } from '../../navigation/types';
import { apiService } from '../../services/api';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { ReferralRecord } from '../../types';
import { formatINR, formatShortDate } from '../../utils/format';

type Props = NativeStackScreenProps<HomeStackParamList, 'Referral'>;

export function ReferralScreen({ navigation }: Props) {
  const ui = useUiText();
  const { colors, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const driver = useAppStore((s) => s.driver);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);

  useEffect(() => {
    void apiService.rewards.getRewardsData().then((res) => setReferrals(res.referrals));
  }, []);

  const code = driver?.ownReferralCode ?? 'YELLARAM48';

  const handleShare = async () => {
    await Share.share({
      message: `Join YellaRide Driver with my referral code ${code} and earn a ₹500 joining bonus!`,
    });
  };

  return (
    <ScreenContainer
      header={
        <ScreenHeader title={t('rewards.referralTitle')} onBack={() => navigation.goBack()} />
      }
    >
      <Card
        hero
        style={{
          alignItems: 'center',
          gap: spacing.sm,
          marginBottom: spacing.md,
          paddingVertical: spacing.lg,
        }}
      >
        <IconBadge icon="Gift" tone="accent" size={56} />
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.caption, { color: colors.textSecondary, textAlign: 'center' }]}
        >
          {t('rewards.yourCode')}
        </Text>
        <View
          style={[
            styles.codeBox,
            {
              backgroundColor: colors.glassTile,
              borderColor: colors.primary,
              borderRadius: radii.lg,
              paddingHorizontal: spacing.lg,
              paddingVertical: spacing.xs,
            },
          ]}
        >
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[
              typography.display,
              { color: colors.primary, letterSpacing: 2, textAlign: 'center' },
            ]}
          >
            {code}
          </Text>
        </View>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[typography.caption, { color: colors.textSecondary, textAlign: 'center' }]}
        >{ui("Earn ₹500 per referred driver")}</Text>
        <AppButton
          label={t('rewards.shareCode')}
          variant="primary"
          icon="Share2"
          onPress={() => void handleShare()}
          style={{ width: '100%' }}
        />
      </Card>

      <SectionHeader title={t('rewards.referredFriends')} />
      {referrals.length === 0 ? (
        <EmptyState
          icon="Users"
          title={ui("No referrals yet")}
          body={ui("Invite fellow drivers to earn referral rewards.")}
        />
      ) : (
        <Card style={{ gap: spacing.xs }}>
          {referrals.map((ref, idx) => (
            <ListRow
              key={ref.id}
              title={ref.friendName}
              subtitle={formatShortDate(ref.date)}
              icon="UserCheck"
              iconTone={ref.status === 'paid' ? 'online' : 'accent'}
              hideDivider={idx === referrals.length - 1}
              right={
                <View style={{ alignItems: 'flex-end' }}>
                  <StatusChip
                    label={formatINR(ref.earnedAmount)}
                    tone={ref.status === 'paid' ? 'online' : 'info'}
                  />
                </View>
              }
            />
          ))}
        </Card>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  codeBox: {
    borderWidth: 1,
    borderStyle: 'dashed',
  },
});

import { useUiText } from '../../i18n/useUiText';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  AppButton,
  Card,
  CountdownRing,
  Icon,
  ListRow,
  ProgressBar,
  ScreenContainer,
  ScreenHeader,
  Skeleton,
} from '../../components';
import { useTheme } from '../../hooks/useTheme';
import { HomeStackParamList } from '../../navigation/types';
import { apiService } from '../../services/api';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { Offer, Streak } from '../../types';

type Props = NativeStackScreenProps<HomeStackParamList, 'Rewards'>;

export function RewardsScreen({ navigation }: Props) {
  const ui = useUiText();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const streakState = useAppStore((s) => s.streakState);
  const coinState = useAppStore((s) => s.coinState);

  const [streak, setStreak] = useState<Streak | null>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = () => {
    setRefreshing(true);
    void apiService.rewards
      .getRewardsData()
      .then((res) => {
        setStreak(res.streak);
        setOffers(res.offers);
      })
      .finally(() => setRefreshing(false));
  };

  useEffect(() => {
    let active = true;
    void apiService.rewards
      .getRewardsData()
      .then((res) => {
        if (active) {
          setStreak(res.streak);
          setOffers(res.offers);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const target = streakState.nextMilestone ?? 30;

  return (
    <ScreenContainer
      refreshing={refreshing}
      onRefresh={handleRefresh}
      header={<ScreenHeader title={t('rewards.title')} onBack={() => navigation.goBack()} />}
    >
      {loading || !streak ? (
        <View style={{ gap: spacing.sm }}>
          <Skeleton height={130} />
          <Skeleton height={90} />
        </View>
      ) : (
        <View style={{ gap: spacing.md }}>
          <Card
            hero
            onPress={() => navigation.navigate('Streaks')}
            accessibilityLabel={t('streaks.title')}
            style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}
          >
            <CountdownRing
              totalSeconds={target}
              remainingSeconds={streakState.currentStreak}
              size={72}
            />
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.subtitle, { color: colors.textPrimary }]}
              >
                {t('streaks.title')}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[typography.caption, { color: colors.textSecondary }]}
              >
                {t('rewards.streakDesc', {
                  current: streakState.currentStreak,
                  target,
                })}{' '}
                • {coinState.coinBalance} coins
              </Text>
            </View>
            <Icon name="ChevronRight" size={20} color={colors.textMuted} />
          </Card>

          <Card style={{ gap: spacing.xs }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.bodyStrong, { color: colors.textPrimary }]}
              >
                {t('rewards.todayGoal')}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, { color: colors.accentText, fontWeight: '700' }]}
              >
                {streak.todayTrips} / {streak.todayGoalTrips}
              </Text>
            </View>
            <ProgressBar progress={streak.todayTrips / streak.todayGoalTrips} tone="accent" />
          </Card>

          <Card>
            <ListRow
              title={t('streaks.title')}
              subtitle={t('streaks.neutralNote')}
              icon="Flame"
              iconTone="accent"
              onPress={() => navigation.navigate('Streaks')}
            />
            <ListRow
              title={t('rewards.offersTitle')}
              subtitle={`${offers.length} active incentives`}
              icon="Award"
              iconTone="primary"
              onPress={() => navigation.navigate('Offers')}
            />
            <ListRow
              title={t('rewards.referralTitle')}
              subtitle={ui("Earn ₹500 per referred driver")}
              icon="Gift"
              iconTone="online"
              hideDivider
              onPress={() => navigation.navigate('Referral')}
            />
          </Card>

          <AppButton
            label={t('rewards.offersTitle')}
            variant="primary"
            icon="Award"
            onPress={() => navigation.navigate('Offers')}
          />
        </View>
      )}
    </ScreenContainer>
  );
}

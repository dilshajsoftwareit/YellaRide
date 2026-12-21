import { useUiText } from '../../i18n/useUiText';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  Card,
  EmptyState,
  ProgressBar,
  ScreenContainer,
  ScreenHeader,
  Skeleton,
  StatusChip,
} from '../../components';
import { useTheme } from '../../hooks/useTheme';
import { HomeStackParamList } from '../../navigation/types';
import { apiService } from '../../services/api';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { Offer } from '../../types';
import { formatINR } from '../../utils/format';

type Props = NativeStackScreenProps<HomeStackParamList, 'Offers'>;

export function OffersScreen({ navigation }: Props) {
  const ui = useUiText();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void apiService.rewards
      .getRewardsData()
      .then((res) => setOffers(res.offers))
      .finally(() => setLoading(false));
  }, []);

  return (
    <ScreenContainer
      header={<ScreenHeader title={t('rewards.offersTitle')} onBack={() => navigation.goBack()} />}
    >
      {loading ? (
        <View style={{ gap: spacing.sm }}>
          <Skeleton height={110} />
          <Skeleton height={110} />
        </View>
      ) : offers.length === 0 ? (
        <EmptyState
          icon="Flame"
          title={ui("No active offers")}
          body={ui("Check back during peak hours and weekends.")}
        />
      ) : (
        <View style={{ gap: spacing.sm }}>
          {offers.map((offer) => (
            <Card key={offer.id} style={{ gap: spacing.xs }}>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: spacing.xs,
                }}
              >
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.subtitle, { color: colors.textPrimary, flex: 1, minWidth: 0 }]}
                >
                  {offer.title}
                </Text>
                <StatusChip label={`+${formatINR(offer.rewardAmount)}`} tone="accent" />
              </View>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[typography.body, { color: colors.textSecondary }]}
              >
                {offer.subtitle}
              </Text>
              <ProgressBar progress={offer.progress / offer.target} tone="online" />
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, { color: colors.textMuted }]}
              >
                {offer.progress} / {offer.target} rides completed
              </Text>
            </Card>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}

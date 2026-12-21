import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import {
  AppButton,
  Card,
  IconBadge,
  ScreenContainer,
  ScreenHeader,
  StatusChip,
} from '../../components';
import { useTheme } from '../../hooks/useTheme';
import { RideOverlayStackParamList } from '../../navigation/types';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatINR } from '../../utils/format';

type Props = NativeStackScreenProps<RideOverlayStackParamList, 'Cancelled'>;

export function CancelledScreen({ navigation, route }: Props) {
  const { ride } = route.params;
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  return (
    <ScreenContainer edges={['bottom']}
      header={<ScreenHeader title={t('ride.cancelledTitle')} onBack={() => navigation.getParent()?.goBack()} />}
      footer={
        <AppButton
          label={t('tabs.home')}
          variant="primary"
          icon="Home"
          onPress={() => navigation.getParent()?.goBack()}
        />
      }
    >
      <Card
        hero
        style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl }}
      >
        <IconBadge icon="XCircle" tone="danger" size={64} />
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}
        >
          {t('ride.cancelledTitle')}
        </Text>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
        >
          {ride.cancellationReason ?? 'Trip was cancelled.'}
        </Text>
        {(ride.cancellationFee ?? 0) > 0 ? (
          <StatusChip
            label={`${t('ride.cancellationFee')}: ${formatINR(ride.cancellationFee ?? 0)}`}
            tone="online"
          />
        ) : null}
      </Card>
    </ScreenContainer>
  );
}

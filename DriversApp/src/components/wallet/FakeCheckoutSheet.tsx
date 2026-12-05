import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { AppButton, BottomSheet, Card, IconBadge } from '../index';
import { GlassSegmented } from '../glass/GlassSegmented';
import { isDemoMode } from '../../config/policy';
import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatPaise } from '../../utils/format';

export type FakeCheckoutMethod = 'UPI' | 'CARD' | 'NETBANKING';

interface FakeCheckoutSheetProps {
  visible: boolean;
  amountPaise: number;
  loading?: boolean;
  method?: FakeCheckoutMethod;
  onChangeMethod?: (method: FakeCheckoutMethod) => void;
  onClose: () => void;
  onSimulateOutcome: (
    methodLabel: string,
    outcome: 'SUCCESS' | 'FAILED' | 'PENDING' | 'EXPIRED',
  ) => void;
}

export function FakeCheckoutSheet({
  visible,
  amountPaise,
  loading = false,
  method,
  onChangeMethod,
  onClose,
  onSimulateOutcome,
}: FakeCheckoutSheetProps) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const [internalTab, setInternalTab] = useState<FakeCheckoutMethod>('UPI');
  const tab = method ?? internalTab;
  const setTab = onChangeMethod ?? setInternalTab;
  const demoMode = isDemoMode();

  const methodLabel =
    tab === 'UPI'
      ? t('wallet.checkout.tabUpi')
      : tab === 'CARD'
        ? t('wallet.checkout.tabCard')
        : t('wallet.checkout.tabNetBanking');

  return (
    <BottomSheet visible={visible} onClose={onClose} dismissible={!loading}>
      <View style={{ gap: spacing.md }}>
        <View style={{ alignItems: 'center', gap: spacing.xs }}>
          <IconBadge icon="CreditCard" tone="primary" size={48} />
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.title, { color: colors.textPrimary }]}
          >
            {t('wallet.checkout.title')}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.largeNumber, { color: colors.primary }]}
          >
            {formatPaise(amountPaise)}
          </Text>
        </View>

        <GlassSegmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'UPI', label: t('wallet.checkout.tabUpi') },
            { value: 'CARD', label: t('wallet.checkout.tabCard') },
            { value: 'NETBANKING', label: t('wallet.checkout.tabNetBanking') },
          ]}
        />

        <Card tinted>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.caption, { color: colors.textSecondary }]}
          >
            {tab === 'UPI'
              ? t('wallet.checkout.upiDesc')
              : tab === 'CARD'
                ? t('wallet.checkout.cardDesc')
                : t('wallet.checkout.netBankingDesc')}
          </Text>
        </Card>

        {demoMode ? (
          <View style={{ gap: spacing.xs }}>
            <AppButton
              label="Simulate Success"
              variant="online"
              icon="CheckCircle2"
              loading={loading}
              onPress={() => onSimulateOutcome(methodLabel, 'SUCCESS')}
            />
            <AppButton
              label="Simulate Pending"
              variant="secondary"
              icon="Clock"
              disabled={loading}
              onPress={() => onSimulateOutcome(methodLabel, 'PENDING')}
            />
            <AppButton
              label="Simulate Failure"
              variant="danger"
              icon="XCircle"
              disabled={loading}
              onPress={() => onSimulateOutcome(methodLabel, 'FAILED')}
            />
            <AppButton
              label="Simulate Expired"
              variant="ghost"
              disabled={loading}
              onPress={() => onSimulateOutcome(methodLabel, 'EXPIRED')}
            />
          </View>
        ) : null}
      </View>
    </BottomSheet>
  );
}

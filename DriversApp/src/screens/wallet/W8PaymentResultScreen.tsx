import { useUiText } from '../../i18n/useUiText';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { AppButton, Card, ListRow, ScreenContainer } from '../../components';
import { WalletHeader } from '../../components/wallet/WalletHeader';
import { WalletResultCard } from '../../components/wallet/WalletResultCard';
import { isDemoMode } from '../../config/policy';
import { useTheme } from '../../hooks/useTheme';
import { safeGoBack } from '../../navigation/safeGoBack';
import { EarningsStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { useWalletPrototypeStore } from '../../store/walletPrototypeStore';
import { formatPaise } from '../../utils/format';
import { formatStoredPaymentMethodLabel } from '../../utils/walletCalculator';

type Nav = NativeStackNavigationProp<EarningsStackParamList, 'WalletPaymentResult'>;

export function W8PaymentResultScreen() {
  const ui = useUiText();
  const navigation = useNavigation<Nav>();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const showToast = useAppStore((s) => s.showToast);

  const result = useWalletPrototypeStore((s) => s.lastPaymentResult);
  const balances = useWalletPrototypeStore((s) => s.balances);
  const resolvePendingTopup = useWalletPrototypeStore((s) => s.resolvePendingTopup);
  const checkTopupOrderStatus = useWalletPrototypeStore((s) => s.checkTopupOrderStatus);
  const [loading, setLoading] = useState(false);

  if (!result) {
    return (
      <ScreenContainer
        header={
          <WalletHeader
            title={t('wallet.result.paymentTitle')}
            onBack={() => safeGoBack(navigation, 'WalletHome')}
            onHelpPress={() => navigation.navigate('WalletDisputes')}
          />
        }
      >
        <Card>
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            {t('wallet.result.noPaymentFound')}
          </Text>
        </Card>
      </ScreenContainer>
    );
  }

  const isSuccess = result.status === 'SUCCESS';
  const isPending = result.status === 'PENDING';

  const handleCheckStatus = async () => {
    setLoading(true);
    try {
      const checked = await checkTopupOrderStatus(result.orderId);
      showToast(
        checked.status === 'SUCCESS'
          ? t('wallet.result.paymentConfirmedToast')
          : t('wallet.addMoney.paymentOutcomeToast', {
              status: t(`wallet.status.${checked.status}`),
            }),
        checked.status === 'SUCCESS'
          ? 'success'
          : checked.status === 'PENDING'
            ? 'warning'
            : 'danger',
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t('wallet.result.unableCheckStatus'),
        'danger',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResolve = async (outcome: 'SUCCESS' | 'FAILED') => {
    setLoading(true);
    try {
      await resolvePendingTopup(result.orderId, outcome);
      showToast(
        outcome === 'SUCCESS'
          ? t('wallet.result.paymentConfirmedToast')
          : t('wallet.status.FAILED'),
        outcome === 'SUCCESS' ? 'success' : 'danger',
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t('wallet.result.unableCheckStatus'),
        'danger',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer
      header={
        <WalletHeader
          title={t('wallet.result.paymentTitle')}
          subtitle={result.orderId}
          onBack={() => safeGoBack(navigation, 'WalletHome')}
          onHelpPress={() =>
            navigation.navigate('WalletDisputes', {
              openNew: true,
              reference: result.orderId,
            })
          }
        />
      }
      footer={
        <View style={{ gap: spacing.xs }}>
          {isPending ? (
            <AppButton
              label={t('wallet.result.checkStatus')}
              variant="primary"
              icon="RefreshCw"
              loading={loading}
              onPress={() => void handleCheckStatus()}
            />
          ) : null}
          {!isSuccess && !isPending ? (
            <AppButton
              label={t('wallet.result.retryPayment')}
              variant="primary"
              icon="RefreshCw"
              onPress={() =>
                navigation.navigate('WalletAddMoney', { prefillPaise: result.amountPaise })
              }
            />
          ) : null}
          <AppButton
            label={t('wallet.result.backHome')}
            variant={isSuccess ? 'primary' : 'secondary'}
            onPress={() => navigation.navigate('WalletHome')}
          />
          <AppButton
            label={t('wallet.result.viewHistory')}
            variant="ghost"
            onPress={() => navigation.navigate('WalletHistory', { initialTab: 'PAYMENTS' })}
          />
        </View>
      }
    >
      <View style={{ gap: spacing.md }}>
        <WalletResultCard
          status={result.status}
          amountPaise={result.amountPaise}
          explanation={
            isSuccess
              ? t('wallet.result.confirmedVia', {
                  method: formatStoredPaymentMethodLabel(undefined, result.methodLabel),
                })
              : isPending
                ? t('wallet.result.confirmingBank')
                : result.failureReason ?? t('wallet.result.didNotComplete')
          }
        />

        {isPending && isDemoMode() ? (
          <Card tinted style={{ gap: spacing.xs }}>
            <View style={{ flexDirection: 'row', gap: spacing.xs }}>
              <AppButton
                label={ui("Resolve Success")}
                variant="online"
                loading={loading}
                style={{ flex: 1 }}
                onPress={() => void handleResolve('SUCCESS')}
              />
              <AppButton
                label={ui("Resolve Failed")}
                variant="danger"
                loading={loading}
                style={{ flex: 1 }}
                onPress={() => void handleResolve('FAILED')}
              />
            </View>
          </Card>
        ) : null}

        <Card>
          <ListRow title={t('wallet.result.orderIdRow')} subtitle={result.orderId} icon="KeyRound" />
          <ListRow
            title={t('wallet.result.duesClearedRow')}
            subtitle={formatPaise(result.duesClearedPaise)}
            icon="CheckCircle2"
            iconTone="online"
          />
          <ListRow
            title={t('wallet.result.updatedWithdrawableRow')}
            subtitle={formatPaise(balances.withdrawablePaise)}
            icon="Wallet"
          />
          <ListRow
            title={t('wallet.result.remainingDuesRow')}
            subtitle={formatPaise(balances.duesPaise)}
            icon="AlertTriangle"
            hideDivider
          />
        </Card>
      </View>
    </ScreenContainer>
  );
}

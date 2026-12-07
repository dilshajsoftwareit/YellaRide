import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Card,
  ListRow,
  ScreenContainer,
  TextField,
} from '../../components';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { GlassSegmented } from '../../components/glass/GlassSegmented';
import { FakeCheckoutSheet } from '../../components/wallet/FakeCheckoutSheet';
import { WalletHeader } from '../../components/wallet/WalletHeader';
import { WALLET_POLICY, isDemoMode } from '../../config/policy';
import { useTheme } from '../../hooks/useTheme';
import { safeGoBack, useHardwareBackFallback } from '../../navigation/safeGoBack';
import { EarningsStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { useWalletPrototypeStore } from '../../store/walletPrototypeStore';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatPaise } from '../../utils/format';
import {
  rupeesInputToPaise,
  sanitizeRupeeInput,
  validateTopupAmountPaise,
} from '../../utils/walletCalculator';

const MAX_TOPUP_PAISE = WALLET_POLICY.topupMaxPaise;

type Nav = NativeStackNavigationProp<EarningsStackParamList, 'WalletAddMoney'>;
type Route = RouteProp<EarningsStackParamList, 'WalletAddMoney'>;

export function W7AddMoneyPayDuesScreen() {
  const navigation = useNavigation<Nav>();
  useHardwareBackFallback(navigation, 'WalletHome');
  const route = useRoute<Route>();
  const { colors, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const showToast = useAppStore((s) => s.showToast);

  const balances = useWalletPrototypeStore((s) => s.balances);
  const paymentOrders = useWalletPrototypeStore((s) => s.paymentOrders);
  const createTopup = useWalletPrototypeStore((s) => s.createTopup);
  const createTopupOrder = useWalletPrototypeStore((s) => s.createTopupOrder);
  const checkTopupOrderStatus = useWalletPrototypeStore((s) => s.checkTopupOrderStatus);
  const activePendingOrder = paymentOrders.find(
    (o) => o.state === 'PENDING' || o.state === 'CREATED',
  );

  const initialRupees = route.params?.prefillPaise
    ? (route.params.prefillPaise / 100).toFixed(route.params.prefillPaise % 100 === 0 ? 0 : 2)
    : balances.duesPaise > 0
      ? (balances.duesPaise / 100).toFixed(balances.duesPaise % 100 === 0 ? 0 : 2)
      : '200';

  const [amountStr, setAmountStr] = useState(initialRupees);
  const [selectedMethod, setSelectedMethod] = useState<'UPI' | 'CARD'>('UPI');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  const amountPaise = rupeesInputToPaise(amountStr);
  const amountValidation = validateTopupAmountPaise(
    amountPaise,
    balances.duesPaise,
    WALLET_POLICY.topupMinPaise,
    MAX_TOPUP_PAISE,
  );
  const duesAppliedPaise = Math.min(balances.duesPaise, amountPaise);
  const toWithdrawablePaise = Math.max(0, amountPaise - duesAppliedPaise);
  const projectedWithdrawablePaise = balances.withdrawablePaise + toWithdrawablePaise;

  const translatedValidationError = () => {
    if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
      return t('wallet.addMoney.invalidAmount');
    }
    if (amountPaise > MAX_TOPUP_PAISE) {
      return t('wallet.addMoney.maxAmountError', { max: formatPaise(MAX_TOPUP_PAISE) });
    }
    return t('wallet.addMoney.minAmountError', {
      min: formatPaise(WALLET_POLICY.topupMinPaise),
    });
  };

  const handleOpenCheckout = async () => {
    if (activePendingOrder) {
      setError(
        t('wallet.addMoney.pendingAlreadyError', { orderId: activePendingOrder.orderId }),
      );
      return;
    }
    if (!amountValidation.valid) {
      setError(translatedValidationError());
      return;
    }
    setError(undefined);
    if (isDemoMode()) {
      setCheckoutOpen(true);
      return;
    }
    setLoading(true);
    try {
      const label =
        selectedMethod === 'UPI'
          ? t('wallet.addMoney.upiApp')
          : t('wallet.addMoney.card');
      await createTopupOrder({
        amountPaise,
        method: selectedMethod,
        methodLabel: label,
      });
      navigation.navigate('WalletPaymentResult');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('wallet.addMoney.unableToStart'));
    } finally {
      setLoading(false);
    }
  };

  const handleCheckPendingOrder = async () => {
    if (!activePendingOrder) return;
    setLoading(true);
    try {
      await checkTopupOrderStatus(activePendingOrder.orderId);
      navigation.navigate('WalletPaymentResult');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('wallet.result.unableCheckStatus'));
    } finally {
      setLoading(false);
    }
  };

  const handleSimulateOutcome = async (
    methodLabel: string,
    outcome: 'SUCCESS' | 'FAILED' | 'PENDING' | 'EXPIRED',
  ) => {
    setLoading(true);
    try {
      await createTopup({ amountPaise, methodLabel, outcome });
      setCheckoutOpen(false);
      showToast(
        outcome === 'SUCCESS'
          ? t('wallet.addMoney.moneyAddedToast')
          : t('wallet.addMoney.paymentOutcomeToast', {
              status: t(`wallet.status.${outcome}`),
            }),
        outcome === 'SUCCESS' ? 'success' : outcome === 'PENDING' ? 'warning' : 'danger',
      );
      navigation.navigate('WalletPaymentResult');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('wallet.addMoney.unableToStart'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer
      header={
        <WalletHeader
          title={t('wallet.addMoney.title')}
          onBack={() => safeGoBack(navigation, 'WalletHome')}
          onHelpPress={() => navigation.navigate('WalletDisputes')}
          onNotificationsPress={() => navigation.navigate('WalletNotifications')}
        />
      }
      footer={
        <AppButton
          label={
            balances.duesPaise > 0
              ? t('wallet.addMoney.payCta', { amount: formatPaise(amountPaise) })
              : t('wallet.addMoney.addCta', { amount: formatPaise(amountPaise) })
          }
          variant="primary"
          icon="ArrowRight"
          disabled={!amountValidation.valid || Boolean(activePendingOrder) || loading}
          loading={loading}
          onPress={() => void handleOpenCheckout()}
        />
      }
    >
      <View style={{ gap: spacing.md }}>
        {activePendingOrder ? (
          <Card tinted style={{ borderWidth: 1, borderColor: colors.warning, gap: spacing.xs }}>
            <Text style={[typography.bodyStrong, { color: colors.warning }]}>
              {t('wallet.addMoney.pendingWarningTitle', { orderId: activePendingOrder.orderId })}
            </Text>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              {t('wallet.addMoney.pendingWarningBody', {
                amount: formatPaise(activePendingOrder.amountPaise),
              })}
            </Text>
            <AppButton
              label={t('wallet.addMoney.checkStatusCta')}
              variant="secondary"
              loading={loading}
              onPress={() => void handleCheckPendingOrder()}
            />
          </Card>
        ) : null}

        <Card tinted style={{ flexDirection: 'row', gap: spacing.sm }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              {t('wallet.addMoney.withdrawableBalance')}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.title, { color: colors.online }]}
            >
              {formatPaise(balances.withdrawablePaise)}
            </Text>
          </View>
          <View style={{ flex: 1, gap: 2, alignItems: 'flex-end' }}>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              {t('wallet.addMoney.pendingDues')}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[
                typography.title,
                { color: balances.duesPaise > 0 ? colors.danger : colors.textPrimary },
              ]}
            >
              {formatPaise(balances.duesPaise)}
            </Text>
          </View>
        </Card>

        <Card style={{ gap: spacing.sm }}>
          <TextField
            label={t('wallet.addMoney.amountLabel')}
            prefixText="₹"
            keyboardType="decimal-pad"
            value={amountStr}
            error={error}
            onChangeText={(v) => {
              setAmountStr(sanitizeRupeeInput(v));
              setError(undefined);
            }}
          />

          <View style={styles.chipRow}>
            {[100, 200, 500, 1000, 2000].map((rs) => {
              const selected = amountPaise === rs * 100;
              const chipLabel = `+₹${rs.toLocaleString('en-IN')}`;
              return (
                <Pressable
                  key={rs}
                  accessibilityRole="button"
                  accessibilityLabel={chipLabel}
                  onPress={() => {
                    setAmountStr(String(rs));
                    setError(undefined);
                  }}
                  style={[
                    styles.chip,
                    {
                      borderRadius: radii.pill,
                      borderColor: colors.primary,
                      backgroundColor: selected ? colors.primary : colors.primarySoft,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: selected ? colors.background : colors.primary,
                      fontWeight: '700',
                    }}
                  >
                    {chipLabel}
                  </Text>
                </Pressable>
              );
            })}
            {balances.duesPaise > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('wallet.addMoney.exactDuesChip', {
                  amount: formatPaise(balances.duesPaise),
                })}
                onPress={() => {
                  setAmountStr((balances.duesPaise / 100).toFixed(2));
                  setError(undefined);
                }}
                style={[
                  styles.chip,
                  {
                    borderRadius: radii.pill,
                    borderColor: colors.danger,
                    backgroundColor: colors.dangerSoft,
                  },
                ]}
              >
                <Text style={{ color: colors.danger, fontWeight: '700' }}>
                  {t('wallet.addMoney.exactDuesChip', {
                    amount: formatPaise(balances.duesPaise),
                  })}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </Card>

        <Card style={{ gap: spacing.xs }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.subtitle, { color: colors.textPrimary }]}
          >
            {t('wallet.addMoney.paymentMethodTitle')}
          </Text>
          <GlassSegmented
            value={selectedMethod}
            onChange={setSelectedMethod}
            options={[
              { value: 'UPI', label: t('wallet.addMoney.upiApp') },
              { value: 'CARD', label: t('wallet.addMoney.card') },
            ]}
          />
        </Card>

        <Card tinted style={{ gap: spacing.xs }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.subtitle, { color: colors.textPrimary }]}
          >
            {t('wallet.addMoney.allocationTitle')}
          </Text>
          <ListRow
            title={t('wallet.addMoney.clearsDuesFirst')}
            right={
              <Text style={[typography.bodyStrong, { color: colors.online }]}>
                {formatPaise(duesAppliedPaise)}
              </Text>
            }
          />
          <ListRow
            title={t('wallet.addMoney.addedToWallet')}
            right={
              <Text style={[typography.bodyStrong, { color: colors.primary }]}>
                {formatPaise(toWithdrawablePaise)}
              </Text>
            }
          />
          <ListRow
            title={t('wallet.addMoney.newWithdrawable')}
            hideDivider
            right={
              <Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>
                {formatPaise(projectedWithdrawablePaise)}
              </Text>
            }
          />
        </Card>
      </View>

      {process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode() ? (
        <FakeCheckoutSheet
          visible={checkoutOpen}
          amountPaise={amountPaise}
          loading={loading}
          method={selectedMethod}
          onChangeMethod={(next) => {
            if (next === 'UPI' || next === 'CARD') {
              setSelectedMethod(next);
            }
          }}
          onClose={() => setCheckoutOpen(false)}
          onSimulateOutcome={(methodLabel, outcome) =>
            void handleSimulateOutcome(methodLabel, outcome)
          }
        />
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

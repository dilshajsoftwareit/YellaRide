import { ReferenceBalance } from '../../components/ReferenceBalance';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { AppButton, Card, ListRow, ScreenContainer, TextField } from '../../components';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { OtpPinSheet } from '../../components/wallet/OtpPinSheet';
import { WalletHeader } from '../../components/wallet/WalletHeader';
import { WalletStatusChip } from '../../components/wallet/WalletStatusChip';
import { useTheme } from '../../hooks/useTheme';
import { safeGoBack } from '../../navigation/safeGoBack';
import { EarningsStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import {
  computeNetWithdrawablePaise,
  deriveWalletState,
  resolvePayoutMethod,
  useWalletPrototypeStore,
} from '../../store/walletPrototypeStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatPaise } from '../../utils/format';
import { getIndiaDayKey } from '../../utils/istDate';
import { rupeesInputToPaise, sanitizeRupeeInput } from '../../utils/walletCalculator';
import {
  computeDefaultWithdrawalRupees,
  deriveWithdrawalBlockReason,
  WithdrawalBlockInfo,
} from '../../utils/walletUxHelpers';

export { computeDefaultWithdrawalRupees, deriveWithdrawalBlockReason };
export type { WithdrawalBlockInfo };

type Nav = NativeStackNavigationProp<EarningsStackParamList, 'WalletWithdraw'>;

export function W9WithdrawScreen() {
  const navigation = useNavigation<Nav>();
  const { colors, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const showToast = useAppStore((s) => s.showToast);

  const config = useWalletPrototypeStore((s) => s.config);
  const balances = useWalletPrototypeStore((s) => s.balances);
  const payoutMethods = useWalletPrototypeStore((s) => s.payoutMethods);
  const withdrawals = useWalletPrototypeStore((s) => s.withdrawals);
  const demoControls = useWalletPrototypeStore((s) => s.demoControls);
  const submitWithdrawal = useWalletPrototypeStore((s) => s.submitWithdrawal);

  const visibleMethods = payoutMethods
    .filter((m) => m.status !== 'REMOVED')
    .map((m) => resolvePayoutMethod(m));
  const defaultMethod =
    visibleMethods.find((m) => m.isDefault && m.status === 'ACTIVE') ??
    visibleMethods.find((m) => m.status === 'ACTIVE') ??
    visibleMethods[0];

  const netWithdrawablePaise = computeNetWithdrawablePaise(balances);
  const [selectedId, setSelectedId] = useState(defaultMethod?.id ?? '');
  const [amountStr, setAmountStr] = useState(() =>
    computeDefaultWithdrawalRupees(netWithdrawablePaise),
  );
  const [otpOpen, setOtpOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string>();

  const selectedMethod = visibleMethods.find((m) => m.id === selectedId) ?? defaultMethod;
  const amountPaise = rupeesInputToPaise(amountStr);
  const afterBalancePaise = Math.max(0, netWithdrawablePaise - amountPaise);

  const todayKey = getIndiaDayKey();
  const dailyWithdrawn = withdrawals
    .filter(
      (w) =>
        getIndiaDayKey(w.createdAt) === todayKey &&
        w.status !== 'FAILED' &&
        w.status !== 'REVERSED',
    )
    .reduce((sum, w) => sum + w.amountPaise, 0);
  const remainingDaily = Math.max(0, config.withdrawalDailyLimitPaise - dailyWithdrawn);
  const walletState = deriveWalletState(balances, config, demoControls);

  const blockInfo = deriveWithdrawalBlockReason({
    kycApproved: demoControls.kycApproved,
    walletFrozen: demoControls.walletFrozen,
    walletMode: walletState.mode,
    selectedMethod,
    remainingDailyPaise: remainingDaily,
    config,
    t: (key, opts) => String(t(key, opts as never)),
  });

  const validateAndOpenOtp = () => {
    if (submitting || blockInfo) return;
    if (amountPaise < config.withdrawalMinPaise) {
      setError(t('wallet.withdraw.errMin', { min: formatPaise(config.withdrawalMinPaise) }));
      return;
    }
    if (amountPaise > config.withdrawalMaxPaise) {
      setError(t('wallet.withdraw.errMax', { max: formatPaise(config.withdrawalMaxPaise) }));
      return;
    }
    if (amountPaise > netWithdrawablePaise) {
      setError(
        balances.duesPaise > 0
          ? t('wallet.withdraw.errExceedsDues', {
              dues: formatPaise(balances.duesPaise),
              net: formatPaise(netWithdrawablePaise),
            })
          : t('wallet.withdraw.errExceedsBal'),
      );
      return;
    }
    if (amountPaise > remainingDaily) {
      setError(t('wallet.withdraw.errExceedsDaily', { remaining: formatPaise(remainingDaily) }));
      return;
    }
    setError(undefined);
    setOtpOpen(true);
  };

  const handleConfirmedWithdraw = async () => {
    if (submitting || !selectedMethod) return;
    setSubmitting(true);
    try {
      const record = await submitWithdrawal({
        amountPaise,
        payoutMethodId: selectedMethod.id,
      });
      setOtpOpen(false);
      showToast(t('wallet.withdraw.initiatedToast', { id: record.id }), 'success');
      navigation.replace('WalletWithdrawalTracker', { withdrawalId: record.id });
    } catch (err) {
      setOtpOpen(false);
      setError(err instanceof Error ? err.message : t('wallet.withdraw.failedGeneric'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer
      header={
        <WalletHeader
          title={t('wallet.withdraw.title')}
          subtitle={t('wallet.withdraw.availableSub', {
            amount: formatPaise(netWithdrawablePaise),
          })}
          onBack={() => safeGoBack(navigation, 'WalletHome')}
          onHelpPress={() => navigation.navigate('WalletDisputes')}
          onNotificationsPress={() => navigation.navigate('WalletNotifications')}
        />
      }
      footer={
        <AppButton
          label={t('wallet.withdraw.withdrawCta', { amount: formatPaise(amountPaise) })}
          variant="primary"
          icon="ArrowUpRight"
          disabled={Boolean(blockInfo) || submitting || amountPaise <= 0}
          loading={submitting}
          onPress={validateAndOpenOtp}
        />
      }
    >
      <ReferenceBalance
        label="WALLET BALANCE"
        amount={formatPaise(netWithdrawablePaise)}
        subtitle="Available for withdrawal"
      />
      <View style={{ gap: spacing.md }}>
        {balances.duesPaise > 0 ? (
          <Card tinted style={{ borderWidth: 1, borderColor: colors.warning, gap: spacing.xs }}>
            <Text style={[typography.bodyStrong, { color: colors.warning }]}>
              {t('wallet.withdraw.duesNoticeTitle')}
            </Text>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              {t('wallet.withdraw.duesNoticeBody', {
                dues: formatPaise(balances.duesPaise),
                max: formatPaise(netWithdrawablePaise),
              })}
            </Text>
            <AppButton
              label={t('wallet.withdraw.payDuesCta', { dues: formatPaise(balances.duesPaise) })}
              variant="secondary"
              onPress={() =>
                navigation.navigate('WalletAddMoney', { prefillPaise: balances.duesPaise })
              }
            />
          </Card>
        ) : null}

        {!demoControls.panPresent ? (
          <Card tinted style={{ borderWidth: 1, borderColor: colors.warning, gap: 4 }}>
            <Text style={[typography.bodyStrong, { color: colors.warning }]}>
              {t('wallet.withdraw.panNoticeTitle')}
            </Text>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              {t('wallet.withdraw.panNoticeBody', { rate: config.noPanTdsPct })}
            </Text>
          </Card>
        ) : null}

        {blockInfo ? (
          <Card tinted style={{ borderWidth: 1, borderColor: colors.danger, gap: spacing.xs }}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.bodyStrong, { color: colors.danger }]}
            >
              {t('wallet.withdraw.blockedTitle')}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.caption, { color: colors.textSecondary }]}
            >
              {blockInfo.message}
            </Text>
            {blockInfo.code === 'KYC' ? (
              <AppButton
                label={t('wallet.home.goToKyc')}
                variant="danger"
                onPress={() =>
                  navigation.getParent()?.navigate('AccountTab', {
                    screen: 'MyDocuments',
                    initial: false,
                  })
                }
              />
            ) : blockInfo.code === 'DUES_HARD' ? (
              <AppButton
                label={t('wallet.home.payDuesCta')}
                variant="danger"
                onPress={() =>
                  navigation.navigate('WalletAddMoney', { prefillPaise: balances.duesPaise })
                }
              />
            ) : blockInfo.code === 'NO_METHOD' || blockInfo.code === 'METHOD_BLOCKED' ? (
              <AppButton
                label={t('wallet.withdraw.addMethodCta')}
                variant="secondary"
                onPress={() => navigation.navigate('WalletAddPayoutMethod')}
              />
            ) : null}
          </Card>
        ) : null}

        <Card style={{ gap: spacing.xs }}>
          <View style={styles.rowBetween}>
            <Text style={[typography.subtitle, { color: colors.textPrimary }]}>
              {t('wallet.withdraw.chooseMethodTitle')}
            </Text>
            <AppButton
              label={t('wallet.withdraw.manageMethods')}
              variant="ghost"
              onPress={() => navigation.navigate('WalletPayoutMethods')}
            />
          </View>
          {visibleMethods.map((method, idx) => {
            const selected = selectedMethod?.id === method.id;
            return (
              <ListRow
                key={method.id}
                title={method.label}
                subtitle={method.maskedDetail}
                icon={method.kind === 'UPI' ? 'Smartphone' : 'Landmark'}
                iconTone={selected ? 'primary' : 'online'}
                hideDivider={idx === visibleMethods.length - 1}
                right={
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <WalletStatusChip status={method.status} />
                    {selected ? (
                      <Text
                        style={[typography.caption, { color: colors.primary, fontWeight: '700' }]}
                      >
                        {t('wallet.withdraw.selectedTag')}
                      </Text>
                    ) : null}
                  </View>
                }
                onPress={() => {
                  setSelectedId(method.id);
                  setError(undefined);
                }}
              />
            );
          })}
        </Card>

        <Card style={{ gap: spacing.sm }}>
          <TextField
            label={t('wallet.withdraw.amountLabel')}
            prefixText="₹"
            keyboardType="decimal-pad"
            value={amountStr}
            error={error}
            helperText={t('wallet.withdraw.helperText', {
              min: formatPaise(config.withdrawalMinPaise),
              max: formatPaise(config.withdrawalMaxPaise),
              remaining: formatPaise(remainingDaily),
            })}
            onChangeText={(v) => {
              setAmountStr(sanitizeRupeeInput(v));
              setError(undefined);
            }}
          />

          <View style={styles.chipRow}>
            {[500, 1000, 2000, 5000].map((rs) => (
              <Pressable
                key={rs}
                accessibilityRole="button"
                accessibilityLabel={`₹${rs}`}
                onPress={() => {
                  setAmountStr(String(rs));
                  setError(undefined);
                }}
                style={[
                  styles.chip,
                  {
                    borderRadius: radii.md,
                    borderColor: colors.primary,
                    backgroundColor: colors.primarySoft,
                  },
                ]}
              >
                <Text style={{ color: colors.primary, fontWeight: '700' }}>₹{rs}</Text>
              </Pressable>
            ))}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('wallet.withdraw.maxChip')}
              onPress={() => {
                const maxAvail = Math.min(
                  netWithdrawablePaise,
                  remainingDaily,
                  config.withdrawalMaxPaise,
                );
                setAmountStr((Math.max(0, maxAvail) / 100).toFixed(2));
                setError(undefined);
              }}
              style={[
                styles.chip,
                {
                  borderRadius: radii.md,
                  borderColor: colors.online,
                  backgroundColor: colors.onlineSoft,
                },
              ]}
            >
              <Text style={{ color: colors.online, fontWeight: '700' }}>
                {t('wallet.withdraw.maxChip')}
              </Text>
            </Pressable>
          </View>

          <Card tinted>
            <ListRow
              title={t('wallet.withdraw.feeRow')}
              right={
                <Text style={[typography.bodyStrong, { color: colors.online }]}>
                  {t('wallet.withdraw.feeFree')}
                </Text>
              }
            />
            <ListRow
              title={t('wallet.withdraw.etaRow')}
              subtitle={
                selectedMethod?.kind === 'UPI'
                  ? t('wallet.withdraw.etaUpi')
                  : t('wallet.withdraw.etaImps')
              }
            />
            <ListRow
              title={t('wallet.withdraw.afterBalanceRow')}
              hideDivider
              right={
                <Text style={[typography.title, { color: colors.primary }]}>
                  {formatPaise(afterBalancePaise)}
                </Text>
              }
            />
          </Card>
        </Card>
      </View>

      <OtpPinSheet
        visible={otpOpen}
        title={t('wallet.withdraw.confirmTitle')}
        subtitle={t('wallet.withdraw.authoriseSub', {
          amount: formatPaise(amountPaise),
          dest: selectedMethod?.maskedDetail ?? '',
        })}
        purpose="WITHDRAWAL"
        onClose={() => setOtpOpen(false)}
        onConfirmed={handleConfirmedWithdraw}
        onNavigateSetupPin={() => {
          setOtpOpen(false);
          navigation.navigate('WalletPinManage', { initialMode: 'create' });
        }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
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

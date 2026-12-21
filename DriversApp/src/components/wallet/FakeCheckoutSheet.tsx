import { useUiText } from '../../i18n/useUiText';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  BottomSheet,
  Card,
  Icon,
  IconBadge,
  StatusChip,
  TextField,
  UpiQrCard,
} from '../index';
import { GlassPressable as Pressable } from '../glass/GlassPressable';
import { GlassSegmented } from '../glass/GlassSegmented';
import { isDemoMode } from '../../config/policy';
import { useTheme } from '../../hooks/useTheme';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatPaise } from '../../utils/format';
import {
  buildUpiAppDeepLink,
  computeWalletSubscriptionBreakdown,
  UpiAppOptionId,
} from '../../utils/subscriptionHelpers';
import { isValidUpiId } from '../../utils/validators';

export type FakeCheckoutMethod = 'WALLET' | 'UPI' | 'CARD';

export interface WalletCheckoutOutcomePayload {
  walletPaise: number;
  remainderPaise: number;
  remainderMethod?: 'UPI' | 'CARD';
  outcome: 'SUCCESS' | 'FAILED' | 'PENDING' | 'EXPIRED';
  methodLabel: string;
}

const UPI_APP_OPTIONS: { id: UpiAppOptionId; labelKey: string }[] = [
  { id: 'gpay', labelKey: 'wallet.checkout.upiApps.gpay' },
  { id: 'phonepe', labelKey: 'wallet.checkout.upiApps.phonepe' },
  { id: 'paytm', labelKey: 'wallet.checkout.upiApps.paytm' },
  { id: 'bhim', labelKey: 'wallet.checkout.upiApps.bhim' },
  { id: 'other', labelKey: 'wallet.checkout.upiApps.other' },
];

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
  allowWallet?: boolean;
  walletWithdrawablePaise?: number;
  onNavigateAddMoney?: () => void;
  onWalletCheckout?: (payload: WalletCheckoutOutcomePayload) => void;
  referenceId?: string;
  payeeVpa?: string;
  payeeName?: string;
}

export function FakeCheckoutSheet({
  visible,
  amountPaise,
  loading = false,
  method,
  onChangeMethod,
  onClose,
  onSimulateOutcome,
  allowWallet = false,
  walletWithdrawablePaise = 0,
  onNavigateAddMoney,
  onWalletCheckout,
  referenceId = 'YELLARIDE_PAY',
  payeeVpa = 'yellaride@okaxis',
  payeeName = 'YellaRide Collections',
}: FakeCheckoutSheetProps) {
  const ui = useUiText();
  const { colors, layout, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const showToast = useAppStore((s) => s.showToast);

  const [internalTab, setInternalTab] = useState<FakeCheckoutMethod>('UPI');
  const [remainderMethod, setRemainderMethod] = useState<'UPI' | 'CARD'>('UPI');
  const [upiIdInput, setUpiIdInput] = useState('');
  const [upiIdError, setUpiIdError] = useState<string | null>(null);
  const [showQrFallback, setShowQrFallback] = useState(false);

  const requestedTab = method ?? internalTab;
  const tab: FakeCheckoutMethod = !allowWallet && requestedTab === 'WALLET' ? 'UPI' : requestedTab;
  const setTab = onChangeMethod ?? setInternalTab;
  const demoMode = isDemoMode();

  const breakdown = useMemo(
    () => computeWalletSubscriptionBreakdown(walletWithdrawablePaise, amountPaise),
    [walletWithdrawablePaise, amountPaise],
  );

  const isSplitWalletMode = tab === 'WALLET' && allowWallet && breakdown.canUsePartialWallet;
  const upiPayablePaise = isSplitWalletMode ? breakdown.remainderPaise : amountPaise;

  const methodOptions = useMemo(() => {
    const base: { value: FakeCheckoutMethod; label: string }[] = [
      { value: 'UPI', label: t('wallet.checkout.tabUpi') },
      { value: 'CARD', label: t('wallet.checkout.tabCard') },
    ];
    if (allowWallet) {
      return [{ value: 'WALLET' as const, label: t('wallet.checkout.tabWallet') }, ...base];
    }
    return base;
  }, [allowWallet, t]);

  const methodLabel =
    tab === 'WALLET'
      ? isSplitWalletMode
        ? `${t('wallet.checkout.tabWallet')} + ${remainderMethod === 'UPI' ? t('wallet.checkout.tabUpi') : t('wallet.checkout.tabCard')}`
        : t('wallet.checkout.tabWallet')
      : tab === 'UPI'
        ? t('wallet.checkout.tabUpi')
        : t('wallet.checkout.tabCard');

  const handleOpenUpiApp = async (appId: UpiAppOptionId, appLabel: string) => {
    const uri = buildUpiAppDeepLink({
      appId,
      payeeVpa,
      payeeName,
      amountPaise: upiPayablePaise,
      reference: referenceId,
    });
    try {
      const supported = await Linking.canOpenURL(uri);
      if (supported) {
        await Linking.openURL(uri);
        showToast(t('wallet.checkout.upiOpenedAppToast', { app: appLabel }), 'info');
        return;
      }
    } catch {
      // Fallback gracefully to QR/UPI ID below
    }
    setShowQrFallback(true);
    showToast(t('wallet.checkout.upiAppFallbackToast', { app: appLabel }), 'warning');
  };

  const handlePayWithUpiId = async () => {
    const clean = upiIdInput.trim().toLowerCase();
    if (!isValidUpiId(clean)) {
      setUpiIdError(t('wallet.checkout.invalidUpiId'));
      return;
    }
    setUpiIdError(null);
    await handleOpenUpiApp('other', clean);
  };

  const triggerOutcome = (outcome: 'SUCCESS' | 'FAILED' | 'PENDING' | 'EXPIRED') => {
    if (tab === 'WALLET' && allowWallet && onWalletCheckout) {
      if (breakdown.walletAvailablePaise <= 0) {
        return;
      }
      onWalletCheckout({
        walletPaise: breakdown.walletDeductionPaise,
        remainderPaise: breakdown.remainderPaise,
        remainderMethod: breakdown.remainderPaise > 0 ? remainderMethod : undefined,
        outcome,
        methodLabel,
      });
      return;
    }
    onSimulateOutcome(methodLabel, outcome);
  };

  const renderUpiAppsSection = (amountToPayPaise: number) => (
    <View style={{ gap: spacing.sm }}>
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
        {t('wallet.checkout.chooseUpiApp')}
      </Text>
      <View style={styles.upiAppGrid}>
        {UPI_APP_OPTIONS.map((app) => {
          const label = t(app.labelKey);
          return (
            <Pressable
              key={app.id}
              accessibilityRole="button"
              accessibilityLabel={label}
              onPress={() => void handleOpenUpiApp(app.id, label)}
              style={[
                styles.upiAppChip,
                {
                  minHeight: layout.hitTargetMin,
                  borderRadius: radii.md,
                  backgroundColor: colors.glassTile,
                  borderColor: colors.glassBorder,
                },
              ]}
            >
              <Icon name="Smartphone" size={16} color={colors.primary} />
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                numberOfLines={1}
                style={[typography.caption, { color: colors.textPrimary, fontWeight: '700' }]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <TextField
        label={t('wallet.checkout.payUsingUpiIdLabel')}
        value={upiIdInput}
        onChangeText={(txt) => {
          setUpiIdError(null);
          setUpiIdInput(txt);
        }}
        placeholder={ui("name@okaxis")}
        autoCapitalize="none"
        error={upiIdError ?? undefined}
      />
      <View style={{ flexDirection: 'row', gap: spacing.xs }}>
        <AppButton
          label={t('wallet.checkout.payWithUpiIdCta')}
          variant="primary"
          icon="ArrowRight"
          style={{ flex: 1 }}
          onPress={() => void handlePayWithUpiId()}
        />
        <AppButton
          label={showQrFallback ? t('wallet.checkout.hideQrCta') : t('wallet.checkout.showQrCta')}
          variant="secondary"
          icon="QrCode"
          onPress={() => setShowQrFallback((v) => !v)}
        />
      </View>

      {showQrFallback ? (
        <UpiQrCard
          amount={amountToPayPaise / 100}
          reference={referenceId}
          vpa={payeeVpa}
          payeeName={payeeName}
          title={t('wallet.checkout.qrFallbackTitle')}
        />
      ) : null}
    </View>
  );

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
          options={methodOptions}
        />

        {tab === 'WALLET' && allowWallet ? (
          <View style={{ gap: spacing.sm }}>
            <Card tinted style={{ gap: spacing.xs }}>
              <View style={styles.rowBetween}>
                <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.body, { color: colors.textSecondary }]}>
                  {t('wallet.checkout.withdrawableBalanceLabel')}
                </Text>
                <StatusChip
                  label={formatPaise(breakdown.walletAvailablePaise)}
                  tone={breakdown.walletAvailablePaise > 0 ? 'online' : 'warning'}
                />
              </View>

              {breakdown.walletAvailablePaise <= 0 ? (
                <View style={{ gap: spacing.xs, marginTop: 4 }}>
                  <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.caption, { color: colors.warning, fontWeight: '700' }]}>
                    {t('wallet.checkout.walletZeroBalance')}
                  </Text>
                  {onNavigateAddMoney ? (
                    <AppButton
                      label={t('wallet.checkout.addMoneyCta')}
                      variant="primary"
                      icon="Plus"
                      onPress={onNavigateAddMoney}
                    />
                  ) : null}
                  <AppButton
                    label={t('wallet.checkout.payFromWalletDisabled')}
                    variant="secondary"
                    disabled
                    onPress={() => undefined}
                  />
                </View>
              ) : breakdown.canPayFullFromWallet ? (
                <AppButton
                  label={t('wallet.checkout.payFullFromWalletCta', {
                    amount: formatPaise(amountPaise),
                  })}
                  variant="primary"
                  icon="Wallet"
                  loading={loading}
                  onPress={() => triggerOutcome('SUCCESS')}
                />
              ) : (
                <View style={{ gap: spacing.xs }}>
                  <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.bodyStrong, { color: colors.primary }]}>
                    {t('wallet.checkout.splitWalletSummary', {
                      wallet: formatPaise(breakdown.walletDeductionPaise),
                      remainder: formatPaise(breakdown.remainderPaise),
                    })}
                  </Text>
                  <GlassSegmented
                    value={remainderMethod}
                    onChange={setRemainderMethod}
                    options={[
                      { value: 'UPI', label: t('wallet.checkout.tabUpi') },
                      { value: 'CARD', label: t('wallet.checkout.tabCard') },
                    ]}
                  />
                </View>
              )}
            </Card>

            {breakdown.canUsePartialWallet && remainderMethod === 'UPI'
              ? renderUpiAppsSection(breakdown.remainderPaise)
              : null}
            {breakdown.canUsePartialWallet && remainderMethod === 'CARD' ? (
              <Card tinted>
                <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.caption, { color: colors.textSecondary }]}>
                  {t('wallet.checkout.cardDesc')}
                </Text>
              </Card>
            ) : null}
          </View>
        ) : tab === 'UPI' ? (
          renderUpiAppsSection(amountPaise)
        ) : (
          <Card tinted>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.caption, { color: colors.textSecondary }]}
            >
              {t('wallet.checkout.cardDesc')}
            </Text>
          </Card>
        )}

        {process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' &&
        demoMode &&
        (tab !== 'WALLET' || (breakdown.walletAvailablePaise > 0 && !breakdown.canPayFullFromWallet)) ? (
          <View style={{ gap: spacing.xs, paddingTop: 4 }}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textMuted, textAlign: 'center' }]}
            >{ui("Demo simulator")}</Text>
            <View style={{ flexDirection: 'row', gap: spacing.xs }}>
              <AppButton
                label={ui("Simulate Success")}
                variant="secondary"
                icon="CheckCircle2"
                loading={loading}
                style={{ flex: 1 }}
                onPress={() => triggerOutcome('SUCCESS')}
              />
              <AppButton
                label={ui("Simulate Pending")}
                variant="secondary"
                icon="Clock"
                disabled={loading}
                style={{ flex: 1 }}
                onPress={() => triggerOutcome('PENDING')}
              />
            </View>
            <View style={{ flexDirection: 'row', gap: spacing.xs }}>
              <AppButton
                label={ui("Simulate Failure")}
                variant="ghost"
                disabled={loading}
                style={{ flex: 1 }}
                onPress={() => triggerOutcome('FAILED')}
              />
              <AppButton
                label={ui("Simulate Expired")}
                variant="ghost"
                disabled={loading}
                style={{ flex: 1 }}
                onPress={() => triggerOutcome('EXPIRED')}
              />
            </View>
          </View>
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  upiAppGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  upiAppChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
});

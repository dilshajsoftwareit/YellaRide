import { useUiText } from '../../i18n/useUiText';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  AppButton,
  BottomSheet,
  Card,
  EmptyState,
  ListRow,
  ScreenContainer,
} from '../../components';
import { OtpPinSheet } from '../../components/wallet/OtpPinSheet';
import { WalletHeader } from '../../components/wallet/WalletHeader';
import { WalletStatusChip } from '../../components/wallet/WalletStatusChip';
import { useTheme } from '../../hooks/useTheme';
import { PayoutMethod } from '../../mock/wallet/types';
import { safeGoBack, openAccountDocuments } from '../../navigation/safeGoBack';
import { EarningsStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import {
  formatCoolingRemaining,
  resolvePayoutMethod,
  useWalletPrototypeStore,
} from '../../store/walletPrototypeStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatIstDateTime } from '../../utils/istDate';

type Nav = NativeStackNavigationProp<EarningsStackParamList, 'WalletPayoutMethods'>;

export function W11PayoutMethodsScreen() {
  const ui = useUiText();
  const navigation = useNavigation<Nav>();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const showToast = useAppStore((s) => s.showToast);

  const signupBank = useAppStore((s) => s.driver?.bankAccount);
  const payoutMethods = useWalletPrototypeStore((s) => s.payoutMethods);
  const walletKycApproved = useWalletPrototypeStore((s) => s.demoControls.kycApproved);
  const driverApproved = useAppStore(s => s.driver?.kycStatus === 'APPROVED' && s.driver.trainingCompleted);
  const kycApproved = walletKycApproved && Boolean(driverApproved);
  const emptyState = useWalletPrototypeStore((s) => s.demoControls.emptyState);
  const setDefaultPayoutMethod = useWalletPrototypeStore((s) => s.setDefaultPayoutMethod);
  const removePayoutMethod = useWalletPrototypeStore((s) => s.removePayoutMethod);

  const [confirmRemove, setConfirmRemove] = useState<PayoutMethod | null>(null);
  const [otpTarget, setOtpTarget] = useState<PayoutMethod | null>(null);

  const list = emptyState
    ? []
    : payoutMethods.filter((m) => m.status !== 'REMOVED').map((m) => resolvePayoutMethod(m));

  return (
    <ScreenContainer
      header={
        <WalletHeader
          title={ui("Wallet management")}
          subtitle={ui("UPI, bank accounts and security")}
          onBack={() => safeGoBack(navigation, 'WalletHome')}
          onHelpPress={() => navigation.navigate('WalletDisputes')}
          onNotificationsPress={() => navigation.navigate('WalletNotifications')}
        />
      }
      footer={
        <AppButton
          label={kycApproved ? t('wallet.payout.addCta') : t('wallet.payout.lockedCta')}
          variant="primary"
          icon={kycApproved ? 'Plus' : 'Lock'}
          disabled={!kycApproved}
          onPress={() => navigation.navigate('WalletAddPayoutMethod')}
        />
      }
    >
      <View style={{ gap: spacing.md }}>
        <Card>
          <ListRow title={ui("Wallet PIN settings")} subtitle={ui("Create, change or reset your PIN")} icon="Lock" hideDivider onPress={() => navigation.navigate('WalletPinManage')} />
        </Card>
        {signupBank && !signupBank.verified ? (
          <Card>
            <ListRow
              title={ui("Bank details saved during signup")}
              subtitle={`${signupBank.accountHolder ?? ''} · ${signupBank.ifscCode ?? ''} · Verification required`}
              icon="Landmark"
              onPress={() => navigation.navigate('WalletAddPayoutMethod', { initialKind: 'BANK' })}
            />
          </Card>
        ) : null}
        {!kycApproved ? (
          <Card tinted style={{ borderWidth: 1, borderColor: colors.danger, gap: spacing.xs }}>
            <Text style={[typography.bodyStrong, { color: colors.danger }]}>
              {t('wallet.payout.kycBanner')}
            </Text>
            <AppButton
              label={t('wallet.home.goToKyc')}
              variant="danger"
              onPress={() =>
                openAccountDocuments(navigation)
              }
            />
          </Card>
        ) : null}

        {list.length === 0 ? (
          <EmptyState
            icon="Landmark"
            title={t('wallet.payout.emptyTitle')}
            body={t('wallet.payout.emptyBody')}
          />
        ) : (
          list.map((method) => (
            <Card key={method.id} style={{ gap: spacing.xs }}>
              <ListRow
                title={`${method.label}${method.isDefault ? t('wallet.payout.defaultSuffix') : ''}`}
                subtitle={`${method.maskedDetail} • ${method.accountHolderName}`}
                icon={method.kind === 'UPI' ? 'Smartphone' : 'Landmark'}
                iconTone={
                  method.status === 'ACTIVE'
                    ? 'online'
                    : method.status === 'BLOCKED'
                      ? 'danger'
                      : 'warning'
                }
                hideDivider
                right={<WalletStatusChip status={method.status} />}
                onPress={() =>
                  navigation.navigate('WalletVerificationResult', { methodId: method.id })
                }
              />
              {method.coolingEndsAt && method.status === 'COOLING' ? (
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                  style={[typography.caption, { color: colors.warning }]}
                >
                  {t('wallet.payout.coolingNote', {
                    remaining: formatCoolingRemaining(method.coolingEndsAt) ?? '',
                    time: formatIstDateTime(method.coolingEndsAt),
                  })}
                </Text>
              ) : null}
              {method.blockReason ? (
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                  style={[typography.caption, { color: colors.danger }]}
                >
                  {method.blockReason}
                </Text>
              ) : null}

              <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                {method.status === 'ACTIVE' && !method.isDefault ? (
                  <AppButton
                    label={t('wallet.payout.setDefault')}
                    variant="secondary"
                    style={{ flex: 1 }}
                    onPress={() => {
                      setDefaultPayoutMethod(method.id);
                      showToast(
                        t('wallet.payout.setDefaultToast', { label: method.label }),
                        'success',
                      );
                    }}
                  />
                ) : null}
                <AppButton
                  label={t('wallet.payout.remove')}
                  variant="ghost"
                  style={{ flex: 1 }}
                  onPress={() => setConfirmRemove(method)}
                />
              </View>
            </Card>
          ))
        )}
      </View>

      <BottomSheet visible={confirmRemove !== null} onClose={() => setConfirmRemove(null)}>
        <View style={{ gap: spacing.sm }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.title, { color: colors.textPrimary }]}
          >
            {t('wallet.payout.removeTitle')}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.body, { color: colors.textSecondary }]}
          >
            {t('wallet.payout.removeBody', { detail: confirmRemove?.maskedDetail ?? '' })}
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.xs }}>
            <AppButton
              label={t('common.cancel')}
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() => setConfirmRemove(null)}
            />
            <AppButton
              label={t('common.continue')}
              variant="danger"
              style={{ flex: 1 }}
              onPress={() => {
                const target = confirmRemove;
                setConfirmRemove(null);
                setOtpTarget(target);
              }}
            />
          </View>
        </View>
      </BottomSheet>

      <OtpPinSheet
        visible={otpTarget !== null}
        title={t('wallet.payout.verifyRemovalTitle')}
        subtitle={t('wallet.payout.verifyRemovalSub', { detail: otpTarget?.maskedDetail ?? '' })}
        purpose="PAYOUT_METHOD"
        onClose={() => setOtpTarget(null)}
        onNavigateSetupPin={() => {
          setOtpTarget(null);
          navigation.navigate('WalletPinManage', { initialMode: 'create' });
        }}
        onConfirmed={async () => {
          if (!otpTarget) return;
          await removePayoutMethod(otpTarget.id);
          setOtpTarget(null);
          showToast(t('wallet.payout.removedToast'), 'info');
        }}
      />
    </ScreenContainer>
  );
}

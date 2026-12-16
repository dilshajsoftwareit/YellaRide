import { secureStorage } from '../../services/storage/secureStorage';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { AppButton, Card, Icon, ScreenContainer, StatusChip, TextField } from '../../components';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { GlassSegmented } from '../../components/glass/GlassSegmented';
import { OtpPinSheet } from '../../components/wallet/OtpPinSheet';
import { WalletHeader } from '../../components/wallet/WalletHeader';
import { isDemoMode } from '../../config/policy';
import { useTheme } from '../../hooks/useTheme';
import { safeGoBack } from '../../navigation/safeGoBack';
import { EarningsStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { useWalletPrototypeStore } from '../../store/walletPrototypeStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { isValidBankAccount, isValidIfsc, isValidUpiId } from '../../utils/validators';

type Nav = NativeStackNavigationProp<EarningsStackParamList, 'WalletAddPayoutMethod'>;
type Route = RouteProp<EarningsStackParamList, 'WalletAddPayoutMethod'>;

const IFSC_DIRECTORY: Record<string, { bank: string; branch: string }> = {
  HDFC0001234: { bank: 'HDFC Bank', branch: 'MVP Colony, Visakhapatnam' },
  SBIN0001234: { bank: 'State Bank of India', branch: 'Siripuram, Visakhapatnam' },
  ICIC0000104: { bank: 'ICICI Bank', branch: 'Dwaraka Nagar, Visakhapatnam' },
};

export function W12AddPayoutMethodScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const showToast = useAppStore((s) => s.showToast);

  const driver = useWalletPrototypeStore((s) => s.driver);
  const config = useWalletPrototypeStore((s) => s.config);
  const addPayoutMethod = useWalletPrototypeStore((s) => s.addPayoutMethod);

  const [kind, setKind] = useState<'UPI' | 'BANK'>(route.params?.initialKind ?? 'UPI');
  const [vpa, setVpa] = useState('');
  const [holderName, setHolderName] = useState(driver.name);
  const [acc1, setAcc1] = useState('');
  const [acc2, setAcc2] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [consent, setConsent] = useState(true);
  const [maskAccountNumbers, setMaskAccountNumbers] = useState(true);
  const [otpOpen, setOtpOpen] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let active = true;
    secureStorage
      .getItem('yellaride_signup_' + driver.mobile)
      .then((raw) => {
        if (!raw || !active) return;
        const saved = JSON.parse(raw) as Record<string, string>;
        setKind('BANK');
        setHolderName(saved.holder ?? driver.name);
        setAcc1(saved.account ?? '');
        setAcc2(saved.account ?? '');
        setIfsc(saved.ifsc ?? '');
        setVpa(saved.upi ?? '');
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [driver.mobile, driver.name]);

  const trimmedVpa = vpa.trim().toLowerCase();
  const vpaValid = isValidUpiId(trimmedVpa);
  const vpaHandle = trimmedVpa.split('@')[1] ?? '';
  const vpaStatusText =
    vpa.length === 0
      ? undefined
      : !vpaValid
        ? t('wallet.payout.vpaInvalid')
        : t('wallet.payout.vpaValid', { handle: vpaHandle });

  const cleanIfsc = ifsc.trim().toUpperCase();
  const ifscInfo =
    IFSC_DIRECTORY[cleanIfsc] ??
    (isValidIfsc(cleanIfsc) ? { bank: `${cleanIfsc.slice(0, 4)} Bank`, branch: '' } : null);

  const validateBeforeOtp = () => {
    if (!holderName.trim()) {
      setError(t('wallet.payout.errHolder'));
      return;
    }
    if (kind === 'UPI') {
      if (!vpaValid) {
        setError(t('wallet.payout.vpaInvalid'));
        return;
      }
    } else {
      if (!isValidBankAccount(acc1)) {
        setError(t('wallet.payout.errAcc'));
        return;
      }
      if (acc1 !== acc2) {
        setError(t('wallet.payout.accMismatch'));
        return;
      }
      if (!isValidIfsc(cleanIfsc)) {
        setError(t('wallet.payout.errIfsc'));
        return;
      }
      if (!consent) {
        setError(t('wallet.payout.errConsent'));
        return;
      }
    }
    setError(undefined);
    setOtpOpen(true);
  };

  const handleConfirm = async () => {
    try {
      const res = await addPayoutMethod({
        kind,
        vpa: kind === 'UPI' ? vpa.trim().toLowerCase() : undefined,
        accountNumber: kind === 'BANK' ? acc1 : undefined,
        ifsc: kind === 'BANK' ? cleanIfsc : undefined,
        bankName: ifscInfo?.bank,
        branchName: ifscInfo?.branch || undefined,
        accountHolderName: holderName.trim(),
      });
      setOtpOpen(false);
      showToast(
        res.matched
          ? t('wallet.payout.addedCoolingToast', { hours: config.coolingHours })
          : t('wallet.payout.addedBlockedToast'),
        res.matched ? 'success' : 'danger',
      );
      navigation.replace('WalletVerificationResult', { methodId: res.method.id });
    } catch (err) {
      setOtpOpen(false);
      const msg = err instanceof Error ? err.message : t('wallet.payout.addFailed');
      setError(msg);
      showToast(msg, 'danger');
    }
  };

  return (
    <ScreenContainer
      header={
        <WalletHeader
          title={t('wallet.payout.addTitle')}
          onBack={() => safeGoBack(navigation, 'WalletPayoutMethods')}
          onHelpPress={() => navigation.navigate('WalletDisputes')}
          onNotificationsPress={() => navigation.navigate('WalletNotifications')}
        />
      }
      footer={
        <AppButton
          label={t('wallet.payout.verifyCta')}
          variant="primary"
          icon="ShieldCheck"
          onPress={validateBeforeOtp}
        />
      }
    >
      <View style={{ gap: spacing.md }}>
        <GlassSegmented
          value={kind}
          onChange={(next) => {
            setKind(next);
            setError(undefined);
          }}
          options={[
            { value: 'UPI', label: t('wallet.payout.tabUpi') },
            { value: 'BANK', label: t('wallet.payout.tabBank') },
          ]}
        />

        <Card style={{ gap: spacing.xs }}>
          {kind === 'UPI' ? (
            <>
              <TextField
                label={t('wallet.payout.vpaLabel')}
                placeholder={t('wallet.payout.vpaPlaceholder')}
                autoCapitalize="none"
                leftIcon="Smartphone"
                value={vpa}
                error={vpa.length > 0 && !vpaValid ? vpaStatusText : undefined}
                helperText={vpaValid ? vpaStatusText : t('wallet.payout.vpaHelper')}
                onChangeText={(txt) => {
                  setVpa(txt);
                  setError(undefined);
                }}
              />
              {vpaValid ? (
                <StatusChip label={t('wallet.payout.vpaValidChip')} tone="online" />
              ) : null}
            </>
          ) : (
            <>
              <AppButton
                label={
                  maskAccountNumbers
                    ? t('wallet.payout.showAccNums')
                    : t('wallet.payout.hideAccNums')
                }
                variant="ghost"
                icon={maskAccountNumbers ? 'Lock' : 'Shield'}
                onPress={() => setMaskAccountNumbers((prev) => !prev)}
              />
              <TextField
                label={t('wallet.payout.accLabel')}
                keyboardType="number-pad"
                secureTextEntry={maskAccountNumbers}
                value={acc1}
                onChangeText={(txt) => {
                  setAcc1(txt.replace(/\D/g, ''));
                  setError(undefined);
                }}
              />
              <TextField
                label={t('wallet.payout.accReenterLabel')}
                keyboardType="number-pad"
                secureTextEntry={maskAccountNumbers}
                value={acc2}
                error={
                  acc2.length > 0 && acc2 !== acc1 ? t('wallet.payout.accMismatch') : undefined
                }
                onChangeText={(txt) => {
                  setAcc2(txt.replace(/\D/g, ''));
                  setError(undefined);
                }}
              />
              <TextField
                label={t('wallet.payout.ifscLabel')}
                placeholder="HDFC0001234"
                autoCapitalize="characters"
                maxLength={11}
                value={ifsc}
                onChangeText={(txt) => {
                  setIfsc(txt.toUpperCase());
                  setError(undefined);
                }}
              />
              {ifscInfo ? (
                <Card tinted>
                  <Text style={[typography.caption, { color: colors.online, fontWeight: '700' }]}>
                    {ifscInfo.branch ? `${ifscInfo.bank} — ${ifscInfo.branch}` : ifscInfo.bank}
                  </Text>
                </Card>
              ) : null}
            </>
          )}

          <TextField
            label={t('wallet.payout.holderLabel')}
            value={holderName}
            onChangeText={(txt) => {
              setHolderName(txt);
              setError(undefined);
            }}
          />

          {isDemoMode() ? (
            <View style={{ flexDirection: 'row', gap: spacing.xs }}>
              <AppButton
                label={`Match (${driver.name || 'KYC'})`}
                variant="ghost"
                style={{ flex: 1 }}
                onPress={() => setHolderName(driver.name)}
              />
              <AppButton
                label="Mismatch (Suresh Verma)"
                variant="ghost"
                style={{ flex: 1 }}
                onPress={() => setHolderName('Suresh Verma')}
              />
            </View>
          ) : null}

          {kind === 'BANK' ? (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityLabel={t('wallet.payout.consentLabel')}
              accessibilityState={{ checked: consent }}
              onPress={() => setConsent((c) => !c)}
              style={styles.consentRow}
            >
              <View
                style={[
                  styles.checkbox,
                  {
                    borderColor: consent ? colors.primary : colors.borderStrong,
                    backgroundColor: consent ? colors.primary : colors.glassTile,
                  },
                ]}
              >
                {consent ? <Icon name="Check" size={16} color={colors.onPrimary} /> : null}
              </View>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[typography.caption, { color: colors.textSecondary, flex: 1 }]}
              >
                {t('wallet.payout.consentLabel')}
              </Text>
            </Pressable>
          ) : null}

          {error ? (
            <Text
              accessibilityRole="alert"
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.danger }]}
            >
              {error}
            </Text>
          ) : null}
        </Card>
      </View>

      <OtpPinSheet
        visible={otpOpen}
        title={t('wallet.payout.addTitle')}
        subtitle={t('wallet.payout.verifyCta')}
        purpose="PAYOUT_METHOD"
        onClose={() => setOtpOpen(false)}
        onConfirmed={handleConfirm}
        onNavigateSetupPin={() => {
          setOtpOpen(false);
          navigation.navigate('WalletPinManage', { initialMode: 'create' });
        }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  consentRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 1,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

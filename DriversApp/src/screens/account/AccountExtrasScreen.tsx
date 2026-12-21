import { useUiText } from '../../i18n/useUiText';
import { useTranslation } from 'react-i18next';
import React from 'react';
import { Text } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ScreenContainer, ScreenHeader, UpiQrCard } from '../../components';
import { useWalletPrototypeStore } from '../../store/walletPrototypeStore';
import { useTheme } from '../../hooks/useTheme';
import { AccountStackParamList } from '../../navigation/types';
export function PaymentQrScreen({
  navigation,
}: NativeStackScreenProps<AccountStackParamList, 'PaymentQr'>) {
  const ui = useUiText();
  const driver = useWalletPrototypeStore((s) => s.driver);
  const methods = useWalletPrototypeStore((s) => s.payoutMethods);
  const vpa = methods.find((m) => m.kind === 'UPI' && m.status === 'ACTIVE')?.vpa;
  const { colors } = useTheme();
  return (
    <ScreenContainer header={<ScreenHeader title={ui("My UPI QR")} onBack={() => navigation.goBack()} />}>
      {vpa ? (
        <UpiQrCard reference={`DRIVER_${driver.id}`} vpa={vpa} payeeName={driver.name} />
      ) : (
        <Text style={{ color: colors.textSecondary }}>{ui("Add and verify a UPI payout method in Bank details to display your QR.")}</Text>
      )}
    </ScreenContainer>
  );
}
export function LegalScreen({
  navigation,
  route,
}: NativeStackScreenProps<AccountStackParamList, 'Legal'>) {
  const ui = useUiText();
  const { colors, typography } = useTheme();
  const { t } = useTranslation();
  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={route.params.section === 'terms' ? ui("Terms") : ui("Privacy")}
          onBack={() => navigation.goBack()}
        />
      }
    >
      <Text style={[typography.body, { color: colors.textSecondary }]}>
        {route.params.section === 'terms'
          ? t('auth.termsBody')
          : 'Contact driver support for the current privacy policy. A published privacy policy has not been supplied for this build.'}
      </Text>
    </ScreenContainer>
  );
}

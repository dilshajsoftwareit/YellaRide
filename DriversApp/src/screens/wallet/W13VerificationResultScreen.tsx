import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  AppButton,
  Card,
  IconBadge,
  ListRow,
  ScreenContainer,
  StatusChip,
} from '../../components';
import { WalletHeader } from '../../components/wallet/WalletHeader';
import { WalletStatusChip } from '../../components/wallet/WalletStatusChip';
import { useTheme } from '../../hooks/useTheme';
import { safeGoBack } from '../../navigation/safeGoBack';
import { EarningsStackParamList } from '../../navigation/types';
import { useWalletPrototypeStore } from '../../store/walletPrototypeStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';

type Nav = NativeStackNavigationProp<EarningsStackParamList, 'WalletVerificationResult'>;
type Route = RouteProp<EarningsStackParamList, 'WalletVerificationResult'>;

export function W13VerificationResultScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const { methodId } = route.params;
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const driver = useWalletPrototypeStore((s) => s.driver);
  const config = useWalletPrototypeStore((s) => s.config);
  const method = useWalletPrototypeStore((s) =>
    s.payoutMethods.find((m) => m.id === methodId),
  );

  if (!method) {
    return (
      <ScreenContainer
        header={
          <WalletHeader
            title={t('wallet.payout.resultTitle')}
            onBack={() => safeGoBack(navigation, 'WalletPayoutMethods')}
            onHelpPress={() => navigation.navigate('WalletDisputes')}
          />
        }
      >
        <Card>
          <Text style={[typography.body, { color: colors.textSecondary }]}>
            {t('wallet.payout.notFound')}
          </Text>
        </Card>
      </ScreenContainer>
    );
  }

  const matched = method.status !== 'BLOCKED';

  return (
    <ScreenContainer
      header={
        <WalletHeader
          title={t('wallet.payout.resultTitle')}
          onBack={() => safeGoBack(navigation, 'WalletPayoutMethods')}
          onHelpPress={() =>
            navigation.navigate('WalletDisputes', {
              openNew: true,
              reference: method.maskedDetail,
            })
          }
        />
      }
      footer={
        matched ? (
          <AppButton
            label={t('wallet.payout.backToMethods')}
            variant="primary"
            onPress={() => navigation.navigate('WalletPayoutMethods')}
          />
        ) : (
          <View style={{ gap: spacing.xs }}>
            <AppButton
              label={t('wallet.payout.tryAnother')}
              variant="primary"
              onPress={() => navigation.replace('WalletAddPayoutMethod')}
            />
            <AppButton
              label={t('wallet.payout.contactSupport')}
              variant="secondary"
              onPress={() =>
                navigation.navigate('WalletDisputes', {
                  openNew: true,
                  reference: method.maskedDetail,
                })
              }
            />
          </View>
        )
      }
    >
      <View style={{ gap: spacing.md }}>
        <Card hero style={{ alignItems: 'center', gap: spacing.sm }}>
          <IconBadge
            icon={matched ? 'CheckCircle2' : 'XCircle'}
            tone={matched ? 'online' : 'danger'}
            size={60}
          />
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            <StatusChip
              label={matched ? t('wallet.payout.nameMatchChip') : t('wallet.payout.nameMismatchChip')}
              tone={matched ? 'online' : 'danger'}
            />
            <WalletStatusChip status={method.status} />
          </View>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}
          >
            {matched ? t('wallet.payout.verifiedTitle') : t('wallet.payout.blockedTitle')}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
          >
            {matched
              ? t('wallet.payout.verifiedBody', { hours: config.coolingHours })
              : method.blockReason ?? t('wallet.payout.blockedBodyFallback')}
          </Text>
        </Card>

        <Card>
          <ListRow title={t('wallet.payout.kycNameRow')} subtitle={driver.name} icon="ShieldCheck" />
          <ListRow
            title={t('wallet.payout.returnedNameRow')}
            subtitle={method.accountHolderName}
            icon="User"
            iconTone={matched ? 'online' : 'danger'}
          />
          <ListRow
            title={t('wallet.payout.detailRow')}
            subtitle={method.maskedDetail}
            icon="Landmark"
            hideDivider
          />
        </Card>
      </View>
    </ScreenContainer>
  );
}

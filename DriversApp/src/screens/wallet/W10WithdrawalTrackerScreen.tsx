import { useUiText } from '../../i18n/useUiText';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  AppButton,
  Card,
  EmptyState,
  ListRow,
  ScreenContainer,
  StepTimeline,
} from '../../components';
import { TimelineStep } from '../../components/StepTimeline';
import { WalletHeader } from '../../components/wallet/WalletHeader';
import { WalletResultCard } from '../../components/wallet/WalletResultCard';
import { isDemoMode } from '../../config/policy';
import { useTheme } from '../../hooks/useTheme';
import { safeGoBack } from '../../navigation/safeGoBack';
import { EarningsStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { useWalletPrototypeStore } from '../../store/walletPrototypeStore';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatPaise } from '../../utils/format';

type Nav = NativeStackNavigationProp<EarningsStackParamList, 'WalletWithdrawalTracker'>;
type Route = RouteProp<EarningsStackParamList, 'WalletWithdrawalTracker'>;

export function W10WithdrawalTrackerScreen() {
  const ui = useUiText();
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const { withdrawalId } = route.params;
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const showToast = useAppStore((s) => s.showToast);

  const withdrawal = useWalletPrototypeStore((s) =>
    s.withdrawals.find((w) => w.id === withdrawalId),
  );
  const forceResult = useWalletPrototypeStore((s) => s.demoControls.forceWithdrawalResult);
  const advanceWithdrawalSimulation = useWalletPrototypeStore(
    (s) => s.advanceWithdrawalSimulation,
  );
  const retryWithdrawal = useWalletPrototypeStore((s) => s.retryWithdrawal);
  const [retrying, setRetrying] = useState(false);

  const isTerminal =
    withdrawal?.status === 'SUCCESS' ||
    withdrawal?.status === 'FAILED' ||
    withdrawal?.status === 'REVERSED' ||
    (withdrawal?.step === 'PROCESSING' && forceResult === 'TIMEOUT');

  if (!withdrawal) {
    return (
      <ScreenContainer
        header={
          <WalletHeader
            title={t('wallet.result.withdrawalTitle')}
            onBack={() => safeGoBack(navigation, 'WalletHome')}
            onHelpPress={() => navigation.navigate('WalletDisputes')}
          />
        }
      >
        <EmptyState
          icon="Landmark"
          title={t('wallet.result.noWithdrawalFound')}
          body={t('wallet.history.emptyBody')}
        />
      </ScreenContainer>
    );
  }

  const order = ['REQUESTED', 'FUNDS_LOCKED', 'SUBMITTED', 'PROCESSING'];
  const currIdx = order.indexOf(withdrawal.step);
  const isFinalGood = withdrawal.status === 'SUCCESS';
  const isFinalBad = withdrawal.status === 'FAILED' || withdrawal.status === 'REVERSED';

  const steps: TimelineStep[] = [
    { label: t('wallet.result.requestedStep'), state: 'done' },
    {
      label: t('wallet.result.lockedStep'),
      state: currIdx >= 1 || isFinalGood || isFinalBad ? 'done' : 'pending',
    },
    {
      label: t('wallet.result.submittedStep'),
      state: currIdx >= 2 || isFinalGood || isFinalBad ? 'done' : 'pending',
    },
    {
      label: t('wallet.result.processingStep'),
      detail:
        withdrawal.step === 'PROCESSING' && forceResult === 'TIMEOUT'
          ? t('wallet.result.processingWait')
          : undefined,
      state:
        isFinalGood || isFinalBad
          ? 'done'
          : withdrawal.step === 'PROCESSING'
            ? 'active'
            : 'pending',
    },
    {
      label: isFinalGood
        ? t('wallet.result.settledStep')
        : withdrawal.status === 'FAILED'
          ? t('wallet.result.failedStep')
          : withdrawal.status === 'REVERSED'
            ? t('wallet.result.reversedStep')
            : t('wallet.result.awaitingStep'),
      detail: withdrawal.failureReason,
      state: isFinalGood ? 'done' : isFinalBad ? 'danger' : 'pending',
    },
  ];

  return (
    <ScreenContainer
      header={
        <WalletHeader
          title={t('wallet.result.withdrawalTitle')}
          subtitle={withdrawal.id}
          onBack={() => safeGoBack(navigation, 'WalletHome')}
          onHelpPress={() =>
            navigation.navigate('WalletDisputes', {
              openNew: true,
              reference: withdrawal.id,
              category: 'Failed withdrawal debited',
            })
          }
          onNotificationsPress={() => navigation.navigate('WalletNotifications')}
        />
      }
      footer={
        <View style={{ gap: spacing.xs }}>
          {withdrawal.status === 'FAILED' || withdrawal.status === 'REVERSED' ? (
            <AppButton
              label={t('wallet.result.retryWithdrawal')}
              variant="primary"
              icon="RefreshCw"
              loading={retrying}
              onPress={async () => {
                setRetrying(true);
                try {
                  const nextWd = await retryWithdrawal(withdrawal.id);
                  showToast(t('wallet.result.retryInitiatedToast', { id: nextWd.id }), 'success');
                  navigation.replace('WalletWithdrawalTracker', { withdrawalId: nextWd.id });
                } catch (err) {
                  showToast(
                    err instanceof Error ? err.message : t('wallet.result.unableRetryWithdrawal'),
                    'danger',
                  );
                } finally {
                  setRetrying(false);
                }
              }}
            />
          ) : null}
          {withdrawal.linkedLedgerIds.length > 0 ? (
            <AppButton
              label={t('wallet.result.viewHistory')}
              variant="secondary"
              icon="FileText"
              onPress={() =>
                navigation.navigate('WalletHistory', {
                  initialTab: 'WITHDRAWALS',
                  entryId:
                    withdrawal.linkedLedgerIds[withdrawal.linkedLedgerIds.length - 1],
                })
              }
            />
          ) : null}
          <AppButton
            label={t('wallet.result.backHome')}
            variant="ghost"
            onPress={() => navigation.navigate('WalletHome')}
          />
        </View>
      }
    >
      <View style={{ gap: spacing.md }}>
        <WalletResultCard
          status={withdrawal.status}
          amountPaise={withdrawal.amountPaise}
          explanation={withdrawal.failureReason ?? withdrawal.etaText}
          extraNote={
            withdrawal.reversedAmountPaise
              ? t('wallet.result.returnedToWallet', {
                  amount: formatPaise(withdrawal.reversedAmountPaise),
                })
              : undefined
          }
        />

        <Card>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.subtitle, { color: colors.textPrimary, marginBottom: spacing.xs }]}
          >
            {t('wallet.result.timelineTitle')}
          </Text>
          <StepTimeline steps={steps} />
        </Card>

        <Card>
          <ListRow
            title={t('wallet.result.destinationRow')}
            subtitle={withdrawal.destinationLabel}
            icon="Landmark"
          />
          <ListRow title={t('wallet.result.modeRow')} subtitle={withdrawal.mode} icon="Navigation" />
          <ListRow
            title={t('wallet.result.utrRow')}
            subtitle={withdrawal.utr ?? t('wallet.result.pendingUtr')}
            icon="KeyRound"
            hideDivider
          />
        </Card>

        {!isTerminal && process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode() ? (
          <AppButton
            label={ui("Demo: Advance Step")}
            variant="secondary"
            onPress={() => advanceWithdrawalSimulation(withdrawal.id)}
          />
        ) : null}
      </View>
    </ScreenContainer>
  );
}

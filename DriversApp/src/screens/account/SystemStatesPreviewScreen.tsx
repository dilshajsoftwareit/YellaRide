import { useUiText } from '../../i18n/useUiText';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Card, ListRow, ScreenContainer, ScreenHeader, Toggle } from '../../components';
import { safeGoBack, useHardwareBackFallback } from '../../navigation/safeGoBack';
import { AccountStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';

type Props = NativeStackScreenProps<AccountStackParamList, 'SystemStatesPreview'>;

export function SystemStatesPreviewScreen({ navigation }: Props) {
  const ui = useUiText();
  const { t } = useTranslation();
  useHardwareBackFallback(navigation, 'Account');
  const isOffline = useAppStore((s) => s.isOffline);
  const setOffline = useAppStore((s) => s.setOffline);
  const setGpsEnabled = useAppStore((s) => s.setGpsEnabled);
  const setSystemBlock = useAppStore((s) => s.setSystemBlock);
  const simulateDocumentExpired = useAppStore((s) => s.simulateDocumentExpired);
  const simulateExpiryForTesting = useAppStore((s) => s.simulateExpiryForTesting);
  const simulateVahanBlacklist = useAppStore((s) => s.simulateVahanBlacklist);
  const coDriverOnlineMock = useAppStore((s) => s.coDriverOnlineMock);
  const setCoDriverOnlineMock = useAppStore((s) => s.setCoDriverOnlineMock);
  const simulateSubscriptionExpiringSoon = useAppStore((s) => s.simulateSubscriptionExpiringSoon);
  const simulateSubscriptionExpired = useAppStore((s) => s.simulateSubscriptionExpired);
  const expenseDemoForceEmpty = useAppStore((s) => s.expenseDemoForceEmpty);
  const expenseDemoForceError = useAppStore((s) => s.expenseDemoForceError);
  const setExpenseDemoFlags = useAppStore((s) => s.setExpenseDemoFlags);
  const showToast = useAppStore((s) => s.showToast);

  return (
    <ScreenContainer
      header={<ScreenHeader title={t('account.systemDemos')} onBack={() => safeGoBack(navigation, 'Account')} />}
    >
      <View style={{ gap: 12 }}>
        <Card>
          <ListRow
            title="Offline mode banner & action queue"
            subtitle="Caches state and queues offline actions until reconnected"
            icon="WifiOff"
            iconTone="warning"
            hideDivider
            right={
              <Toggle
                value={isOffline}
                onValueChange={setOffline}
                accessibilityLabel="Toggle offline simulation"
              />
            }
          />
        </Card>

        <Card>
          <ListRow
            title={t('system.noInternetTitle')}
            icon="WifiOff"
            iconTone="danger"
            onPress={() => setSystemBlock('no_internet')}
          />
          <ListRow
            title={t('system.gpsOffTitle')}
            icon="LocateFixed"
            iconTone="warning"
            onPress={() => setGpsEnabled(false)}
          />
          <ListRow
            title={t('system.forceUpdateTitle')}
            icon="RefreshCw"
            iconTone="primary"
            onPress={() => setSystemBlock('force_update')}
          />
          <ListRow
            title={t('system.suspendedTitle')}
            icon="Ban"
            iconTone="danger"
            onPress={() => setSystemBlock('account_suspended')}
          />
          <ListRow
            title={t('system.docExpiredTitle')}
            icon="FileText"
            iconTone="danger"
            onPress={() => simulateDocumentExpired('pan')}
          />
          <ListRow
            title={t('system.genericErrorTitle')}
            icon="AlertCircle"
            iconTone="danger"
            onPress={() => setSystemBlock('generic_error')}
          />
          <ListRow
            title="Simulate 7-Day Insurance Expiry Alert"
            icon="Bell"
            iconTone="warning"
            onPress={() => {
              simulateExpiryForTesting('INSURANCE', 7);
              showToast('Simulated 7-day insurance expiry warning', 'warning');
            }}
          />
          <ListRow
            title="Simulate DL Expired (Auto-block rides)"
            icon="AlertTriangle"
            iconTone="danger"
            onPress={() => {
              simulateExpiryForTesting('DL', -2);
              showToast('Simulated expired DL — ride acceptance blocked', 'danger');
            }}
          />
          <ListRow
            title="Simulate VAHAN Blacklisted RC"
            icon="Ban"
            iconTone="danger"
            onPress={() => {
              simulateVahanBlacklist(true);
              showToast('Simulated VAHAN BLACKLISTED RC', 'danger');
            }}
          />
          <ListRow
            title="Co-driver online on same RC"
            subtitle="Blocks going online while another driver uses this vehicle"
            icon="Users"
            iconTone="primary"
            right={
              <Toggle
                value={coDriverOnlineMock}
                onValueChange={(val) => setCoDriverOnlineMock(val)}
                accessibilityLabel="Simulate co-driver online on same RC"
              />
            }
          />
          <ListRow
            title="Subscription expiring in 2 days"
            subtitle="Shows 3-day renewal banner in Subscription screen"
            icon="Crown"
            iconTone="warning"
            onPress={() => {
              simulateSubscriptionExpiringSoon();
              showToast('Subscription set to expire in 2 days', 'warning');
            }}
          />
          <ListRow
            title={ui("Subscription expired")}
            subtitle="Reverts frame & commission benefits back to none"
            icon="AlertTriangle"
            iconTone="danger"
            onPress={() => {
              simulateSubscriptionExpired();
              showToast('Subscription marked expired', 'danger');
            }}
          />
          <ListRow
            title="Expense tracker empty state"
            subtitle="Previews empty state in ExpensesHome"
            icon="Receipt"
            iconTone="primary"
            right={
              <Toggle
                value={expenseDemoForceEmpty}
                onValueChange={(val) => setExpenseDemoFlags({ empty: val })}
                accessibilityLabel="Toggle expense tracker empty state"
              />
            }
          />
          <ListRow
            title="Expense tracker error state"
            subtitle="Previews error & retry state in ExpensesHome"
            icon="AlertCircle"
            iconTone="danger"
            hideDivider
            right={
              <Toggle
                value={expenseDemoForceError}
                onValueChange={(val) => setExpenseDemoFlags({ error: val })}
                accessibilityLabel="Toggle expense tracker error state"
              />
            }
          />
        </Card>
      </View>
    </ScreenContainer>
  );
}

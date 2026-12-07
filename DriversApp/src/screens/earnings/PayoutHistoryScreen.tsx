import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  Card,
  EmptyState,
  ListRow,
  ScreenContainer,
  ScreenHeader,
} from '../../components';
import { WalletStatusChip } from '../../components/wallet/WalletStatusChip';
import { safeGoBack } from '../../navigation/safeGoBack';
import { EarningsStackParamList } from '../../navigation/types';
import { useWalletPrototypeStore } from '../../store/walletPrototypeStore';
import { formatPaise, formatShortDate } from '../../utils/format';

type Props = NativeStackScreenProps<EarningsStackParamList, 'PayoutHistory'>;

export function PayoutHistoryScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const withdrawals = useWalletPrototypeStore((s) => s.withdrawals);

  return (
    <ScreenContainer
      header={
        <ScreenHeader title={t('earnings.payoutHistory')} onBack={() => safeGoBack(navigation, 'Earnings')} />
      }
    >
      {withdrawals.length === 0 ? (
        <EmptyState
          icon="Landmark"
          title={t('earnings.noTransactions')}
          body={t('wallet.payout.emptyBody')}
        />
      ) : (
        <Card>
          {withdrawals.map((item, idx) => {
            const tone =
              item.status === 'SUCCESS'
                ? 'online'
                : item.status === 'FAILED' || item.status === 'REVERSED'
                  ? 'danger'
                  : 'warning';
            return (
              <ListRow
                key={item.id}
                title={formatPaise(item.amountPaise)}
                subtitle={`${item.destinationLabel} • ${item.utr ?? item.id} • ${formatShortDate(item.createdAt)}`}
                icon="Landmark"
                iconTone={tone === 'online' ? 'online' : tone === 'danger' ? 'danger' : 'warning'}
                hideDivider={idx === withdrawals.length - 1}
                right={
                  <View style={{ alignItems: 'flex-end' }}>
                    <WalletStatusChip status={item.status} />
                  </View>
                }
                onPress={() =>
                  navigation.navigate('WalletWithdrawalTracker', { withdrawalId: item.id })
                }
              />
            );
          })}
        </Card>
      )}
    </ScreenContainer>
  );
}

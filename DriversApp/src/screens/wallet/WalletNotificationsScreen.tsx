import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppButton,
  Card,
  EmptyState,
  ListRow,
  ScreenContainer,
  StatusChip,
} from '../../components';
import { WalletHeader } from '../../components/wallet/WalletHeader';
import { safeGoBack } from '../../navigation/safeGoBack';
import { useWalletPrototypeStore } from '../../store/walletPrototypeStore';
import { formatIstDateTime } from '../../utils/istDate';

export function WalletNotificationsScreen() {
  const navigation = useNavigation();
  const { t } = useTranslation();
  const notifications = useWalletPrototypeStore((s) => s.notifications);
  const emptyState = useWalletPrototypeStore((s) => s.demoControls.emptyState);
  const markRead = useWalletPrototypeStore((s) => s.markNotificationRead);
  const markAllRead = useWalletPrototypeStore((s) => s.markAllNotificationsRead);

  const list = emptyState ? [] : notifications;
  const unreadCount = list.filter((n) => !n.read).length;

  return (
    <ScreenContainer
      header={
        <WalletHeader
          title={t('wallet.notifications.title')}
          subtitle={t('wallet.header.unreadCount', { count: unreadCount })}
          onBack={() => safeGoBack(navigation, 'WalletHome')}
          rightExtra={
            unreadCount > 0 ? (
              <AppButton
                label={t('wallet.notifications.readAll')}
                variant="ghost"
                onPress={markAllRead}
              />
            ) : null
          }
        />
      }
    >
      {list.length === 0 ? (
        <EmptyState
          icon="Bell"
          title={t('wallet.notifications.emptyTitle')}
          body={t('wallet.notifications.emptyBody')}
        />
      ) : (
        <View style={{ gap: 10 }}>
          {list.map((n) => (
            <Card key={n.id} tinted={!n.read}>
              <ListRow
                title={n.title}
                subtitle={`${n.body} • ${formatIstDateTime(n.createdAt)}`}
                icon="Bell"
                iconTone={
                  n.category === 'DUES_WARNING' || n.category === 'CASH_DISABLED'
                    ? 'warning'
                    : n.read
                      ? 'primary'
                      : 'online'
                }
                hideDivider
                right={
                  !n.read ? <StatusChip label={t('wallet.notifications.newTag')} tone="info" /> : undefined
                }
                onPress={() => markRead(n.id)}
              />
            </Card>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}

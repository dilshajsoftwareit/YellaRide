import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import {
  AppButton,
  Card,
  EmptyState,
  Icon,
  ListRow,
  ScreenContainer,
  StatusChip,
} from '../../components';
import { SwipeDismiss } from '../../components/SwipeDismiss';
import { useTheme } from '../../hooks/useTheme';
import { WalletHeader } from '../../components/wallet/WalletHeader';
import { safeGoBack } from '../../navigation/safeGoBack';
import { useWalletPrototypeStore } from '../../store/walletPrototypeStore';
import { formatIstDateTime } from '../../utils/istDate';

export function WalletNotificationsScreen() {
  const navigation = useNavigation();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const notifications = useWalletPrototypeStore((s) => s.notifications);
  const emptyState = useWalletPrototypeStore((s) => s.demoControls.emptyState);
  const dismissNotification = useWalletPrototypeStore((s) => s.dismissNotification);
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
            <SwipeDismiss key={n.id} onDismiss={() => dismissNotification(n.id)}>
            <Card tinted={!n.read}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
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
                showChevron={false}
                onPress={() => markRead(n.id)}
              />
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel={t('common.dismissNotification')} onPress={() => dismissNotification(n.id)} hitSlop={8} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="X" size={18} color={colors.textSecondary} />
                </Pressable>
              </View>
            </Card>
            </SwipeDismiss>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}

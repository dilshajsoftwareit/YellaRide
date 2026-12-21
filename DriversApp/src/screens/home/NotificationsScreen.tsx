import { useUiText } from '../../i18n/useUiText';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import {
  Card,
  EmptyState,
  Icon,
  ListRow,
  ScreenContainer,
  ScreenHeader,
  Skeleton,
  StatusChip,
} from '../../components';
import { SwipeDismiss } from '../../components/SwipeDismiss';
import { useTheme } from '../../hooks/useTheme';
import { FadeUp } from '../../components/ScreenMotion';
import { HomeStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { formatShortDate } from '../../utils/format';

type Props = NativeStackScreenProps<HomeStackParamList, 'Notifications'>;

export function NotificationsScreen({ navigation }: Props) {
  const ui = useUiText();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const notifications = useAppStore((s) => s.notifications);
  const refreshNotifications = useAppStore((s) => s.refreshNotifications);
  const markNotificationRead = useAppStore((s) => s.markNotificationRead);
  const dismissNotification = useAppStore((s) => s.dismissNotification);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    void refreshNotifications().catch(() => undefined).finally(() => setLoading(false));
  }, [refreshNotifications]);

  const handleRefresh = () => {
    setRefreshing(true);
    void refreshNotifications().catch(() => undefined).finally(() => setRefreshing(false));
  };

  return (
    <ScreenContainer
      refreshing={refreshing}
      onRefresh={handleRefresh}
      header={<ScreenHeader title={t('home.notifications')} onBack={() => navigation.goBack()} />}
    >
      {loading ? (
        <View style={{ gap: 12 }}>
          <Skeleton height={72} />
          <Skeleton height={72} />
        </View>
      ) : notifications.length === 0 ? (
        <FadeUp distance={24}>
          <EmptyState
            icon="Bell"
            title={t('home.noNotifications')}
            body={ui("Ride alerts and payout updates appear here.")}
          />
        </FadeUp>
      ) : (
        <Card>
          {notifications.map((item, index) => (
            <FadeUp key={item.id} delay={Math.min(index, 8) * 60} distance={12}>
              <SwipeDismiss onDismiss={() => dismissNotification(item.id)}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
            <ListRow
                showChevron={false}
                onPress={() => void markNotificationRead(item.id).catch(() => undefined)}
                title={item.title}
                subtitle={`${item.body} • ${formatShortDate(item.createdAt)}`}
                icon="Bell"
                iconTone={item.read ? 'neutral' : 'accent'}
                right={!item.read ? <StatusChip label={ui("New")} tone="accent" /> : undefined}
              />
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel={t('common.dismissNotification')} onPress={() => dismissNotification(item.id)} hitSlop={8} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="X" size={18} color={colors.textSecondary} />
                  </Pressable>
                </View>
              </SwipeDismiss>
            </FadeUp>
          ))}
        </Card>
      )}
    </ScreenContainer>
  );
}
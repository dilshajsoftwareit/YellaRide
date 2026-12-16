import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  Card,
  EmptyState,
  ListRow,
  ScreenContainer,
  ScreenHeader,
  Skeleton,
  StatusChip,
} from '../../components';
import { FadeUp } from '../../components/ScreenMotion';
import { HomeStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { formatShortDate } from '../../utils/format';

type Props = NativeStackScreenProps<HomeStackParamList, 'Notifications'>;

export function NotificationsScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const notifications = useAppStore((s) => s.notifications);
  const refreshNotifications = useAppStore((s) => s.refreshNotifications);
  const markNotificationRead = useAppStore((s) => s.markNotificationRead);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    void refreshNotifications().finally(() => setLoading(false));
  }, [refreshNotifications]);

  const handleRefresh = () => {
    setRefreshing(true);
    void refreshNotifications().finally(() => setRefreshing(false));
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
            body="Ride alerts and payout updates appear here."
          />
        </FadeUp>
      ) : (
        <Card>
          {notifications.map((item, index) => (
            <FadeUp key={item.id} delay={Math.min(index, 8) * 60} distance={12}>
            <ListRow
                onPress={() => void markNotificationRead(item.id)}
                title={item.title}
                subtitle={`${item.body} • ${formatShortDate(item.createdAt)}`}
                icon="Bell"
                iconTone={item.read ? 'neutral' : 'accent'}
                right={!item.read ? <StatusChip label="New" tone="accent" /> : undefined}
              />
            </FadeUp>
          ))}
        </Card>
      )}
    </ScreenContainer>
  );
}
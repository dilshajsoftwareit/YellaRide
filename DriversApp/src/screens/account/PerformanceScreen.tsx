import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AppButton,
  BarChart,
  Card,
  Icon,
  ListRow,
  ScreenContainer,
  ScreenHeader,
  StatTile,
} from '../../components';
import { ReferenceBalance } from '../../components/ReferenceBalance';
import { GlassSegmented } from '../../components/glass/GlassSegmented';
import { AccountStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { FadeUp } from '../../components/ScreenMotion';
import { useTheme } from '../../hooks/useTheme';
import { getIndiaDayKey } from '../../utils/istDate';
export function PerformanceScreen({
  navigation,
}: NativeStackScreenProps<AccountStackParamList, 'Performance'>) {
  const { colors, typography } = useTheme();
  const driver = useAppStore((s) => s.driver);
  const rides = useAppStore((s) => s.rideHistory);
  const [period, setPeriod] = useState<'day' | 'week' | 'month'>('week');
  const [now] = useState(() => Date.now());
  const days = period === 'day' ? 1 : period === 'week' ? 7 : 30;
  const recent = rides.filter((r) => Date.parse(r.requestedAt) >= now - days * 86400000);
  const done = recent.filter((r) => r.status === 'COMPLETED');
  const cancelled = recent.filter((r) => r.status === 'CANCELLED');
  const rate = recent.length ? Math.round((100 * cancelled.length) / recent.length) : 0;
  const bars = Array.from({ length: 7 }, (_, i) => {
    const time = now - (6 - i) * 86400000;
    const key = getIndiaDayKey(time);
    return {
      label: new Date(time).toLocaleDateString('en-IN', { weekday: 'short' }),
      value: rides.filter((r) => r.status === 'COMPLETED' && getIndiaDayKey(r.requestedAt) === key)
        .length,
      highlight: i === 6,
    };
  });
  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title="Performance overview"
          subtitle="Track your performance and grow every day."
          onBack={() => navigation.goBack()}
        />
      }
    >
      <ReferenceBalance
        label="YOUR RATING"
        amount={`${(driver?.rating ?? 0).toFixed(2)} ★`}
        subtitle="Every safe, courteous trip builds trust."
      />
      <View style={{ flexDirection: 'row', gap: 12, marginBottom: 24 }}>
        <StatTile label="Total trips" value={String(driver?.totalTrips ?? 0)} icon="Car" />
        <StatTile label="Online today" value={`${driver?.onlineHoursToday ?? 0}h`} icon="Clock" />
      </View>
      <GlassSegmented
        value={period}
        onChange={setPeriod}
        options={[
          { value: 'day', label: 'Day' },
          { value: 'week', label: 'Week' },
          { value: 'month', label: 'Month' },
        ]}
      />
      <FadeUp delay={100}>
      <Card style={{ gap: 16, marginBottom: 16 }}>
        <Text style={[typography.sectionTitle, { color: colors.textPrimary }]}>
          Trips completed · {done.length}
        </Text>
        <Text style={[typography.caption, { color: colors.textSecondary }]}>
          Completed trips over the last seven days
        </Text>
        <BarChart data={bars} height={180} />
      </Card>
      </FadeUp>
      <FadeUp delay={200}>
      <View style={{ flexDirection: 'row', gap: 12, marginBottom: 16 }}>
        <StatTile
          label="Acceptance rate"
          value={`${driver?.acceptanceRate ?? 0}%`}
          icon="CheckCircle2"
        />
        <StatTile label="Cancellation rate" value={`${rate}%`} icon="XCircle" tone="online" />
      </View>
      </FadeUp>
      <FadeUp delay={300}>
      <Card
        tinted
        style={{ flexDirection: 'row', gap: 16, alignItems: 'center', marginBottom: 24 }}
      >
        <Icon name="Trophy" color={colors.primaryDark} size={40} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[typography.sectionTitle, { color: colors.textPrimary }]}>Keep it up!</Text>
          <Text style={[typography.body, { color: colors.textPrimary }]}>
            Consistent, safe driving makes every journey better.
          </Text>
        </View>
      </Card>
      </FadeUp>
      <Card>
        <ListRow
          title="Ratings & feedback"
          subtitle="Your rating distribution and service tips"
          icon="Star"
          onPress={() => navigation.navigate('Ratings')}
          hideDivider
        />
      </Card>
      <AppButton
        label="View achievements"
        variant="secondary"
        icon="Award"
        onPress={() =>
          navigation.getParent()?.navigate('HomeTab', { screen: 'Rewards', initial: false })
        }
        style={{ marginTop: 16 }}
      />
    </ScreenContainer>
  );
}
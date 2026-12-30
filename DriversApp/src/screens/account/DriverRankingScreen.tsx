import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

import { Avatar, Card, Icon, ListRow, ScreenContainer, ScreenHeader } from '../../components';
import { useTheme } from '../../hooks/useTheme';
import { AccountStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { Driver } from '../../types';

type Props = NativeStackScreenProps<AccountStackParamList, 'DriverRanking'>;
type RankedDriver = Pick<Driver, 'id' | 'name' | 'rating' | 'totalTrips'> & { isCurrent?: boolean };

const DEMO_RANKED_DRIVERS: RankedDriver[] = [
  { id: 'rank_1', name: 'Suresh Kumar', rating: 4.98, totalTrips: 684 },
  { id: 'rank_2', name: 'Anjali Rao', rating: 4.96, totalTrips: 621 },
  { id: 'rank_3', name: 'Ravi Teja', rating: 4.94, totalTrips: 578 },
  { id: 'rank_4', name: 'Priya Naidu', rating: 4.91, totalTrips: 516 },
  { id: 'rank_5', name: 'Kiran Reddy', rating: 4.89, totalTrips: 489 },
  { id: 'rank_6', name: 'Meena Devi', rating: 4.87, totalTrips: 463 },
  { id: 'rank_7', name: 'Arjun Varma', rating: 4.85, totalTrips: 441 },
  { id: 'rank_8', name: 'Lakshmi Prasad', rating: 4.83, totalTrips: 426 },
  { id: 'rank_9', name: 'Naveen Kumar', rating: 4.81, totalTrips: 408 },
  { id: 'rank_10', name: 'Swathi Rao', rating: 4.79, totalTrips: 392 },
  { id: 'rank_11', name: 'Vamsi Krishna', rating: 4.77, totalTrips: 376 },
  { id: 'rank_12', name: 'Divya Sri', rating: 4.75, totalTrips: 358 },
  { id: 'rank_13', name: 'Ramesh Babu', rating: 4.73, totalTrips: 341 },
];

export function DriverRankingScreen({ navigation }: Props) {
  const { colors, spacing, typography } = useTheme();
  const driver = useAppStore((s) => s.driver);

  const ranking = useMemo(() => {
    const current: RankedDriver | null = driver
      ? { id: driver.id, name: driver.name || 'You', rating: driver.rating, totalTrips: driver.totalTrips, isCurrent: true }
      : null;
    return [...DEMO_RANKED_DRIVERS.filter((item) => item.id !== driver?.id), ...(current ? [current] : [])]
      .sort((a, b) => b.rating * 1000 + b.totalTrips - (a.rating * 1000 + a.totalTrips));
  }, [driver]);

  const topThree = ranking.slice(0, 3);
  const remainingTen = ranking.slice(3, 13);
  const currentRank = ranking.findIndex((item) => item.isCurrent) + 1;
  const podium = [topThree[1], topThree[0], topThree[2]];

  return (
    <ScreenContainer
      sceneVariant="welcome"
      header={<ScreenHeader title="Leaderboard" subtitle="Top drivers this month" onBack={() => navigation.goBack()} />}
    >
      <View style={{ gap: spacing.md }}>
        <Card hero style={{ gap: spacing.xs }}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.title, { color: colors.textPrimary }]}>Lead the way</Text>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.body, { color: colors.textSecondary }]}>Rankings combine driver rating and completed trips.</Text>
          {currentRank > 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs }}>
              <Icon name="Trophy" size={18} color={colors.accentText} />
              <Text style={[typography.bodyStrong, { color: colors.accentText }]}>Your rank: #{currentRank}</Text>
            </View>
          ) : null}
        </Card>

        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs }}>
          {podium.map((item) => {
            if (!item) return null;
            const rank = item === topThree[0] ? 1 : item === topThree[1] ? 2 : 3;
            const isWinner = rank === 1;
            const podiumColor = rank === 1 ? colors.goldStart : rank === 2 ? colors.tierSilverStart : colors.tierGoldStart;
            return (
              <Card
                key={item.id}
                accessibilityLabel={`${item.name}, rank ${rank}, ${item.rating.toFixed(2)} rating, ${item.totalTrips} trips`}
                style={{ flex: 1, minHeight: isWinner ? 224 : 178, padding: spacing.sm, alignItems: 'center', justifyContent: 'center', gap: spacing.xs, borderColor: item.isCurrent ? colors.accent : colors.border, borderWidth: item.isCurrent ? 2 : 1 }}
              >
                {isWinner ? <Icon name="Crown" size={24} color={colors.goldStart} /> : <View style={{ height: 24 }} />}
                <View style={{ borderRadius: 48, borderWidth: 3, borderColor: podiumColor, padding: 3 }}>
                  <Avatar name={item.name} size={isWinner ? 72 : 58} />
                </View>
                <View style={{ width: 34, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: podiumColor }}>
                  <Text style={{ color: colors.goldText, fontWeight: '900', fontSize: 15 }}>#{rank}</Text>
                </View>
                <Text numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.textPrimary, textAlign: 'center' }]}>{item.name}</Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12, textAlign: 'center' }}>{item.rating.toFixed(2)} rating</Text>
              </Card>
            );
          })}
        </View>

        <Card style={{ gap: 0 }}>
          <Text style={[typography.sectionTitle, { color: colors.textPrimary, marginBottom: spacing.xs }]}>More riders</Text>
          {remainingTen.map((item, index) => (
            <ListRow
              key={item.id}
              title={item.isCurrent ? `${item.name} (You)` : item.name}
              subtitle={`${item.rating.toFixed(2)} rating · ${item.totalTrips} completed trips`}
              icon="User"
              iconTone={item.isCurrent ? 'accent' : 'neutral'}
              right={<Text style={[typography.bodyStrong, { color: item.isCurrent ? colors.accentText : colors.textSecondary }]}>#{index + 4}</Text>}
              hideDivider={index === remainingTen.length - 1}
            />
          ))}
        </Card>

        {currentRank > 0 ? (
          <Card tinted style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderColor: colors.accent, borderWidth: 1 }}>
            <Icon name="Trophy" size={24} color={colors.accentText} />
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>Your current rank: #{currentRank}</Text>
              <Text style={[typography.caption, { color: colors.textSecondary }]}>Complete safe, reliable rides to move up.</Text>
            </View>
          </Card>
        ) : null}
      </View>
    </ScreenContainer>
  );
}

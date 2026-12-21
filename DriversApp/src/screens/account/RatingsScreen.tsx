import { useUiText } from '../../i18n/useUiText';
import React from 'react';
import { Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Card,
  Icon,
  ListRow,
  ProgressBar,
  ScreenContainer,
  ScreenHeader,
  SectionHeader,
} from '../../components';
import { FadeUp } from '../../components/ScreenMotion';
import { useTheme } from '../../hooks/useTheme';
import { AccountStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
const distribution = [
  { stars: 5, pct: 0.88 },
  { stars: 4, pct: 0.09 },
  { stars: 3, pct: 0.02 },
  { stars: 2, pct: 0.01 },
  { stars: 1, pct: 0 },
];
export function RatingsScreen({
  navigation,
}: NativeStackScreenProps<AccountStackParamList, 'Ratings'>) {
  const ui = useUiText();
  const { colors, typography } = useTheme();
  const driver = useAppStore((s) => s.driver);
  return (
    <ScreenContainer
      header={<ScreenHeader title={ui("Ratings & feedback")} onBack={() => navigation.goBack()} />}
    >
      <FadeUp>
      <Card style={{ flexDirection: 'row', gap: 24, marginBottom: 24 }}>
        <View style={{ gap: 8, justifyContent: 'center', flex: 1 }}>
          <Text style={[typography.caption, { color: colors.textPrimary }]}>{ui("RIDER RATING")}</Text>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <Text style={[typography.largeNumber, { color: colors.textPrimary }]}>
              {(driver?.rating ?? 0).toFixed(2)}
            </Text>
            <Icon name="Star" color={colors.primary} size={24} />
          </View>
          <Text style={[typography.caption, { color: colors.online }]}>{ui("Driver partner")}</Text>
        </View>
        <View style={{ flex: 1.4, gap: 12 }}>
          {distribution.map((r) => (
            <View key={r.stars} style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <Text style={{ color: colors.textSecondary, fontSize: 11 }}>{r.stars}</Text>
              <Icon name="Star" size={10} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <ProgressBar progress={r.pct} height={4} />
              </View>
              <Text
                style={{ color: colors.textSecondary, fontSize: 10, width: 28, textAlign: 'right' }}
              >
                {Math.round(r.pct * 100)}%
              </Text>
            </View>
          ))}
          <Text style={[typography.caption, { color: colors.textSecondary }]}>{ui("Rating distribution")}</Text>
        </View>
      </Card>
      </FadeUp>
      <SectionHeader title={ui("Your driving record")} />
      <FadeUp delay={150}>
      <Card style={{ marginBottom: 24 }}>
        <ListRow
          title={`${driver?.totalTrips ?? 0} completed trips`}
          subtitle={ui("Your total completed journeys")}
          icon="Car"
          hideDivider
        />
        <ListRow
          title={`${driver?.acceptanceRate ?? 0}% acceptance rate`}
          subtitle={ui("Keep accepting trips you can complete safely")}
          icon="CheckCircle2"
          hideDivider
        />
      </Card>
      </FadeUp>
      <SectionHeader title={ui("Tips to improve")} />
      <FadeUp delay={300}>
      <Card>
        {[
          {
            title: 'Maintain a high acceptance rate',
            body: 'Accept the trips you are ready to complete.',
            icon: 'Clock' as const,
          },
          {
            title: 'Avoid trip cancellations',
            body: 'Check pickup details before accepting a trip.',
            icon: 'ShieldCheck' as const,
          },
          {
            title: 'Provide excellent service',
            body: 'A clean car and courteous driving matter.',
            icon: 'Star' as const,
          },
        ].map((item, i) => (
          <ListRow
            key={item.title}
            title={ui(item.title)}
            subtitle={ui(item.body)}
            icon={item.icon}
            hideDivider={i === 2}
            onPress={() => navigation.navigate('Support')}
          />
        ))}
      </Card>
      </FadeUp>
    </ScreenContainer>
  );
}
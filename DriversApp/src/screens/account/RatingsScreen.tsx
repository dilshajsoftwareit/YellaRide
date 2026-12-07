import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  Card,
  Icon,
  ProgressBar,
  ScreenContainer,
  ScreenHeader,
} from '../../components';
import { ArcDial } from '../../components/glass/ArcDial';
import { useTheme } from '../../hooks/useTheme';
import { safeGoBack, useHardwareBackFallback } from '../../navigation/safeGoBack';
import { AccountStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_DENSE } from '../../theme';

type Props = NativeStackScreenProps<AccountStackParamList, 'Ratings'>;

const DISTRIBUTION = [
  { stars: 5, pct: 0.88 },
  { stars: 4, pct: 0.09 },
  { stars: 3, pct: 0.02 },
  { stars: 2, pct: 0.01 },
  { stars: 1, pct: 0 },
];

export function RatingsScreen({ navigation }: Props) {
  const { colors, spacing, typography } = useTheme();
  useHardwareBackFallback(navigation, 'Account');
  const { t } = useTranslation();
  const driver = useAppStore((s) => s.driver);

  return (
    <ScreenContainer
      header={
        <ScreenHeader title={t('account.ratings')} onBack={() => safeGoBack(navigation, 'Account')} />
      }
    >
      <Card
        hero
        style={{
          alignItems: 'center',
          marginBottom: spacing.md,
          gap: spacing.xs,
          paddingVertical: spacing.lg,
        }}
      >
        <ArcDial size={156} progress={(driver?.rating ?? 4.86) / 5}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.largeNumber, { color: colors.textPrimary, textAlign: 'center' }]}
          >
            {(driver?.rating ?? 4.86).toFixed(2)}
          </Text>
        </ArcDial>
        <View style={[styles.distRow, { gap: 4, marginTop: 4 }]}>
          {[1, 2, 3, 4, 5].map((star) => (
            <Icon key={star} name="Star" size={22} color={colors.accent} />
          ))}
        </View>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[
            typography.caption,
            { color: colors.textSecondary, marginBottom: spacing.xs, textAlign: 'center' },
          ]}
        >
          Based on {driver?.totalTrips ?? 412} completed rides
        </Text>
      </Card>

      <Card style={{ gap: spacing.sm }}>
        {DISTRIBUTION.map((row) => (
          <View key={row.stars} style={[styles.distRow, { gap: spacing.xs }]}>
            <Text style={[typography.caption, { color: colors.textPrimary, width: 32 }]}>
              {row.stars} ★
            </Text>
            <View style={{ flex: 1 }}>
              <ProgressBar progress={row.pct} tone="accent" height={8} />
            </View>
            <Text
              style={[
                typography.caption,
                { color: colors.textMuted, width: 38, textAlign: 'right' },
              ]}
            >
              {Math.round(row.pct * 100)}%
            </Text>
          </View>
        ))}
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  distRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});

import * as Haptics from 'expo-haptics';
import { navigationRef } from '../../navigation/navigationRef';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  Card,
  ListRow,
  ScreenContainer,
  ScreenHeader,
  SectionHeader,
  Toggle,
} from '../../components';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { useTheme } from '../../hooks/useTheme';
import { safeGoBack, useHardwareBackFallback } from '../../navigation/safeGoBack';
import { AccountStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { AppLanguage, NavigationAppOption } from '../../types';
import { isVehicleEligibleForShared } from '../../utils/fare';

type Props = NativeStackScreenProps<AccountStackParamList, 'Settings'>;

const LANGUAGES: { code: AppLanguage; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'te', label: 'తెలుగు' },
  { code: 'hi', label: 'हिन्दी' },
];

const NAV_APPS: { key: NavigationAppOption; label: string }[] = [
  { key: 'google_maps', label: 'Google Maps' },
  { key: 'apple_maps', label: 'Apple Maps' },
  { key: 'in_app', label: 'In-app Map' },
];

export function SettingsScreen({ navigation }: Props) {
  const { colors, layout, radii, spacing, typography } = useTheme();
  useHardwareBackFallback(navigation, 'Account');
  const { t } = useTranslation();

  const language = useAppStore((s) => s.language);
  const themeMode = useAppStore((s) => s.themeMode);
  const navigationApp = useAppStore((s) => s.navigationApp);
  const notificationsEnabled = useAppStore((s) => s.notificationsEnabled);
  const acceptSharedRides = useAppStore((s) => s.acceptSharedRides);
  const driver = useAppStore((s) => s.driver);

  const setLanguage = useAppStore((s) => s.setLanguage);
  const setThemeMode = useAppStore((s) => s.setThemeMode);
  const setNavigationApp = useAppStore((s) => s.setNavigationApp);
  const setNotificationsEnabled = useAppStore((s) => s.setNotificationsEnabled);
  const setAcceptSharedRides = useAppStore((s) => s.setAcceptSharedRides);
  const sharedEligible = isVehicleEligibleForShared(driver?.vehicle?.type);

  return (
    <ScreenContainer
      header={
        <ScreenHeader
          title={t('account.settings')}
          onBack={() => safeGoBack(navigation, 'Account')}
        />
      }
    >
      <Card style={{ marginBottom: spacing.md }}>
        <ListRow
          title="Wallet"
          subtitle="Balance, withdrawals and payout methods"
          icon="Wallet"
          onPress={() =>
            navigationRef.navigate('Main', {
              screen: 'EarningsTab',
              params: { screen: 'WalletHome', initial: false },
            })
          }
        />
      </Card>
      <Card style={{ marginBottom: spacing.md }}>
        <SectionHeader title={t('account.languageSetting')} />
        <View style={[styles.chipRow, { gap: spacing.xs }]}>
          {LANGUAGES.map((item) => {
            const selected = language === item.code;
            return (
              <Pressable
                key={item.code}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => {
                  void Haptics.selectionAsync().catch(() => undefined);
                  void setLanguage(item.code);
                }}
                style={[
                  styles.chip,
                  {
                    minHeight: layout.hitTargetMin,
                    borderRadius: radii.md,
                    backgroundColor: selected ? colors.primary : colors.surfaceTinted,
                    borderColor: selected ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[
                    typography.caption,
                    { color: selected ? colors.onPrimary : colors.textPrimary, fontWeight: '700' },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card style={{ marginBottom: spacing.md }}>
        <SectionHeader title={t('account.navAppSetting')} />
        <View style={[styles.chipRow, { gap: spacing.xs }]}>
          {NAV_APPS.map((item) => {
            const selected = navigationApp === item.key;
            return (
              <Pressable
                key={item.key}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => {
                  void Haptics.selectionAsync().catch(() => undefined);
                  setNavigationApp(item.key);
                }}
                style={[
                  styles.chip,
                  {
                    minHeight: layout.hitTargetMin,
                    borderRadius: radii.md,
                    backgroundColor: selected ? colors.primary : colors.surfaceTinted,
                    borderColor: selected ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[
                    typography.caption,
                    { color: selected ? colors.onPrimary : colors.textPrimary, fontWeight: '700' },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card>
        <ListRow
          title={t('account.notificationsSetting')}
          icon="Bell"
          right={
            <Toggle
              value={notificationsEnabled}
              onValueChange={setNotificationsEnabled}
              accessibilityLabel={t('account.notificationsSetting')}
            />
          }
        />
        <ListRow
          title={t('account.darkModeSetting')}
          icon="Moon"
          hideDivider={!sharedEligible}
          right={
            <Toggle
              value={themeMode === 'dark'}
              onValueChange={(val) => setThemeMode(val ? 'dark' : 'light')}
              accessibilityLabel={t('account.darkModeSetting')}
            />
          }
        />
        {sharedEligible ? (
          <ListRow
            title={t('shared.acceptToggleTitle')}
            subtitle={t('shared.acceptToggleSubtitle')}
            icon="Users"
            iconTone="accent"
            hideDivider
            right={
              <Toggle
                value={acceptSharedRides}
                onValueChange={setAcceptSharedRides}
                accessibilityLabel={t('shared.acceptToggleTitle')}
              />
            }
          />
        ) : null}
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  chip: {
    paddingHorizontal: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
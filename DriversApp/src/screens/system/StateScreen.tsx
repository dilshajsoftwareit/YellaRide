import * as Linking from 'expo-linking';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  AppButton,
  Card,
  IconBadge,
  IconName,
  ScreenContainer,
  StatusChip,
} from '../../components';
import { isDemoMode } from '../../config/policy';
import { useTheme } from '../../hooks/useTheme';
import { locationService } from '../../services/location/locationService';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { SystemBlockType } from '../../types';

interface StateScreenProps {
  type: Exclude<SystemBlockType, 'none'>;
  onResolve?: () => void;
}

export function StateScreen({ type, onResolve }: StateScreenProps) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const driver = useAppStore((s) => s.driver);
  const setSystemBlock = useAppStore((s) => s.setSystemBlock);
  const setOffline = useAppStore((s) => s.setOffline);
  const setGpsEnabled = useAppStore((s) => s.setGpsEnabled);
  const simulateKycDecision = useAppStore((s) => s.simulateKycDecision);

  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    if (type !== 'no_internet') return;
    const timer = setInterval(() => setRetryTick((c) => c + 1), 5000);
    return () => clearInterval(timer);
  }, [type]);

  const config: Record<
    Exclude<SystemBlockType, 'none'>,
    {
      icon: IconName;
      tone: 'danger' | 'warning' | 'primary';
      title: string;
      body: string;
      ctaLabel: string;
      onCta: () => void;
      secondaryLabel?: string;
      onSecondary?: () => void;
    }
  > = {
    no_internet: {
      icon: 'WifiOff',
      tone: 'warning',
      title: t('system.noInternetTitle'),
      body: `${t('system.noInternetBody')} (Auto-retry #${retryTick})`,
      ctaLabel: t('common.retry'),
      onCta: () => {
        setOffline(false);
        setSystemBlock('none');
        onResolve?.();
      },
    },
    gps_off: {
      icon: 'LocateFixed',
      tone: 'warning',
      title: t('system.gpsOffTitle'),
      body: t('system.gpsOffBody'),
      ctaLabel: 'Enable GPS / Retry',
      onCta: () => {
        setGpsEnabled(true);
        setSystemBlock('none');
        onResolve?.();
      },
      secondaryLabel: t('onboarding.blockedOpenSettings'),
      onSecondary: () => void locationService.openAppSettings(),
    },
    force_update: {
      icon: 'RefreshCw',
      tone: 'primary',
      title: t('system.forceUpdateTitle'),
      body: t('system.forceUpdateBody'),
      ctaLabel: 'Open Store Update',
      onCta: () => void Linking.openURL('https://expo.dev'),
      ...(process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode()
        ? {
            secondaryLabel: 'Demo: Dismiss update gate',
            onSecondary: () => setSystemBlock('none'),
          }
        : {}),
    },
    account_suspended: {
      icon: 'Ban',
      tone: 'danger',
      title: t('system.suspendedTitle'),
      body: driver?.suspensionReason ?? t('system.suspendedBody'),
      ctaLabel: t('account.support'),
      onCta: () => void Linking.openURL('mailto:support@yellaride.in'),
      ...(process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode()
        ? {
            secondaryLabel: 'Demo: Restore account',
            onSecondary: () => setSystemBlock('none'),
          }
        : {}),
    },
    document_expired: {
      icon: 'FileText',
      tone: 'danger',
      title: t('system.docExpiredTitle'),
      body: t('system.docExpiredBody'),
      ...(process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode()
        ? {
            ctaLabel: 'Renew & Verify (Demo)',
            onCta: () => {
              simulateKycDecision('APPROVED');
              setSystemBlock('none');
              onResolve?.();
            },
          }
        : {
            ctaLabel: t('account.support'),
            onCta: () => void Linking.openURL('mailto:support@yellaride.in'),
          }),
    },
    generic_error: {
      icon: 'AlertCircle',
      tone: 'danger',
      title: t('system.genericErrorTitle'),
      body: t('system.genericErrorBody'),
      ctaLabel: t('common.retry'),
      onCta: () => {
        setSystemBlock('none');
        onResolve?.();
      },
    },
  };

  const item = config[type];

  return (
    <ScreenContainer>
      <Card
        hero
        style={{
          alignItems: 'center',
          paddingVertical: spacing.xxl,
          gap: spacing.md,
          marginTop: spacing.xl,
        }}
      >
        <IconBadge icon={item.icon} tone={item.tone} size={68} />
        <StatusChip
          label={type.replace('_', ' ').toUpperCase()}
          tone={item.tone === 'primary' ? 'info' : item.tone}
        />
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}
        >
          {item.title}
        </Text>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
        >
          {item.body}
        </Text>
        <View style={{ width: '100%', gap: spacing.xs, marginTop: spacing.sm }}>
          <AppButton label={item.ctaLabel} variant="primary" onPress={item.onCta} />
          {item.secondaryLabel && item.onSecondary ? (
            <AppButton label={item.secondaryLabel} variant="secondary" onPress={item.onSecondary} />
          ) : null}
        </View>
      </Card>
    </ScreenContainer>
  );
}

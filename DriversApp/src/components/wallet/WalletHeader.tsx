import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { IconButton, ScreenHeader } from '../index';
import { isDemoMode } from '../../config/policy';
import { useTheme } from '../../hooks/useTheme';
import { useWalletPrototypeStore } from '../../store/walletPrototypeStore';
import { DemoControlsSheet } from './DemoControlsSheet';

interface WalletHeaderProps {
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  onHelpPress?: () => void;
  onNotificationsPress?: () => void;
  rightExtra?: React.ReactNode;
}

export function WalletHeader({
  title,
  subtitle,
  onBack,
  onHelpPress,
  onNotificationsPress,
  rightExtra,
}: WalletHeaderProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const demoMode = isDemoMode();
  const [demoOpen, setDemoOpen] = useState(false);
  const unread = useWalletPrototypeStore(
    (s) => s.notifications.filter((n) => !n.read).length,
  );
  const resolvedTitle = title ?? t('wallet.header.title');

  const headerContent = (
    <ScreenHeader
      title={resolvedTitle}
      subtitle={subtitle}
      onBack={onBack}
      right={
        <View style={styles.rightRow}>
          {rightExtra}
          {onHelpPress ? (
            <IconButton
              icon="HelpCircle"
              variant="tinted"
              accessibilityLabel={t('wallet.header.helpLabel')}
              onPress={onHelpPress}
            />
          ) : null}
          {onNotificationsPress ? (
            <View>
              <IconButton
                icon="Bell"
                variant="tinted"
                accessibilityLabel={t('wallet.header.notificationsLabel')}
                onPress={onNotificationsPress}
              />
              {unread > 0 ? (
                <View
                  style={[
                    styles.badge,
                    { backgroundColor: colors.danger, borderColor: colors.surface },
                  ]}
                >
                  <Text style={[styles.badgeTxt, { color: colors.onDanger }]}>
                    {unread > 9 ? '9+' : unread}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
      }
    />
  );

  return (
    <View>
      {demoMode ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={resolvedTitle}
          onLongPress={() => setDemoOpen(true)}
        >
          {headerContent}
        </Pressable>
      ) : (
        headerContent
      )}
      {process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && demoMode ? (
        <DemoControlsSheet visible={demoOpen} onClose={() => setDemoOpen(false)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  badge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeTxt: {
    fontSize: 10,
    fontWeight: '700',
  },
});

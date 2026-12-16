import { CompositeNavigationProp } from '@react-navigation/native';
import { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { Icon } from '../../components/Icon';

import {
  AppButton,
  Avatar,
  AvatarFrame,
  BottomSheet,
  Card,
  IconBadge,
  ListRow,
  ScreenContainer,
  ScreenHeader,
} from '../../components';

import { isDemoMode } from '../../config/policy';
import { FadeUp } from '../../components/ScreenMotion';
import { useTheme } from '../../hooks/useTheme';
import { pushScreen } from '../../navigation/safeGoBack';
import { AccountStackParamList, MainTabsParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { resolveProfilePhotoUri } from '../../utils/profilePhoto';
import { evaluateSubscriptionStatus } from '../../utils/subscriptionHelpers';

type Props = NativeStackScreenProps<AccountStackParamList, 'Account'>;
type AccountNav = CompositeNavigationProp<
  NativeStackNavigationProp<AccountStackParamList, 'Account'>,
  NativeStackNavigationProp<MainTabsParamList>
>;

/** High-contrast chip for use on the dark/blue profile card. */
function OnInkChip({ label, icon }: { label: string; icon: 'Star' | 'Clock' | 'CheckCircle2' }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.22)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.45)',
      }}
    >
      <Icon name={icon} size={13} color={colors.onInk} strokeWidth={2.2} />
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
        style={{ color: colors.onInk, fontSize: 12, fontWeight: '700' }}
      >
        {label}
      </Text>
    </View>
  );
}

export function AccountScreen({ navigation }: { navigation: AccountNav } & Pick<Props, 'route'>) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const driver = useAppStore((s) => s.driver);
  const kycDocuments = useAppStore((s) => s.kycDocuments);
  const subscription = useAppStore((s) => s.subscription);
  const logout = useAppStore((s) => s.logout);
  const deleteAccount = useAppStore((s) => s.deleteAccount);

  const [confirmMode, setConfirmMode] = useState<'logout' | 'delete' | null>(null);

  const verifiedCount = kycDocuments.filter((d) => d.status === 'VERIFIED').length;
  const totalDocsCount = kycDocuments.length;
  const approvedAvatarUri = resolveProfilePhotoUri(driver);
  const subEval = evaluateSubscriptionStatus(subscription);

  return (
    <ScreenContainer
      edges={['top']}
      contentStyle={{ paddingBottom: spacing.lg }}
      header={<ScreenHeader title={t('account.title')} />}
    >
      <Card
        ink
        animateIn
        padding={20}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          marginBottom: spacing.md,
        }}
      >
        <AvatarFrame tier={subEval.effectiveTier} size={64}>
          <Avatar name={driver?.name ?? 'Driver'} uri={approvedAvatarUri} size={64} />
        </AvatarFrame>
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.sectionTitle, { color: colors.onInk, fontSize: 21, lineHeight: 27 }]}
          >
            {driver?.name ?? 'Driver Partner'}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, { color: colors.onInkMuted }]}
          >
            {driver?.vehicle?.model ?? 'Cab'} •{' '}
            {driver?.vehicle?.registrationNumber ?? 'AP31EF4821'}
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: 2 }}>
            <OnInkChip label={`${(driver?.rating ?? 4.86).toFixed(2)} ★`} icon="Star" />
            <OnInkChip
              label={`${verifiedCount}/${totalDocsCount} Docs`}
              icon={totalDocsCount > 0 && verifiedCount === totalDocsCount ? 'CheckCircle2' : 'Clock'}
            />
            {driver?.avatarStatus === 'PENDING_REVIEW' ? (
              <OnInkChip label={t('account.photo.pendingChip')} icon="Clock" />
            ) : null}
          </View>
        </View>
      </Card>

      <FadeUp delay={100}>
      <Card style={{ flexDirection: 'row', marginBottom: 24 }}>
        {[
          { icon: 'Route' as const, label: 'Total trips', value: String(driver?.totalTrips ?? 0) },
          {
            icon: 'Star' as const,
            label: 'Driver rating',
            value: (driver?.rating ?? 0).toFixed(2),
          },
          {
            icon: 'Clock' as const,
            label: 'Online hours',
            value: String(driver?.onlineHoursToday ?? 0),
          },
        ].map((item, i) => (
          <View
            key={item.label}
            style={{
              flex: 1,
              alignItems: 'center',
              gap: 8,
              borderLeftWidth: i ? 1 : 0,
              borderColor: colors.border,
              paddingHorizontal: 8,
            }}
          >
            <IconBadge icon={item.icon} tone={i === 1 ? 'gold' : i === 2 ? 'online' : 'primary'} size={38} />
            <Text style={[typography.mediumNumber, { color: colors.textPrimary, fontSize: 24 }]}>
              {item.value}
            </Text>
            <Text
              style={[typography.caption, { color: colors.textSecondary, textAlign: 'center' }]}
            >
              {item.label}
            </Text>
          </View>
        ))}
      </Card>
      </FadeUp>

      {[
        {
          title: 'Account',
          rows: [
            {
              title: 'Profile',
              subtitle: 'Name, photo and contact details',
              icon: 'User' as const,
              action: () => pushScreen(navigation, 'EditProfile'),
            },
            {
              title: 'Documents & KYC',
              subtitle: 'Identity and vehicle verification',
              icon: 'FileText' as const,
              action: () => pushScreen(navigation, 'MyDocuments'),
            },
            {
              title: 'Bank details',
              subtitle: 'Manage payout accounts and UPI',
              icon: 'Landmark' as const,
              action: () =>
                navigation.navigate('EarningsTab', {
                  screen: 'WalletPayoutMethods',
                  initial: false,
                }),
            },
            {
              title: 'Vehicle',
              subtitle: 'Update your active vehicle',
              icon: 'Car' as const,
              action: () => pushScreen(navigation, 'ChangeVehicle'),
            },
            {
              title: 'Subscription',
              subtitle: 'Your plan and benefits',
              icon: 'Crown' as const,
              action: () => pushScreen(navigation, 'Subscription'),
            },
          ],
        },
        {
          title: 'Earnings & Payments',
          rows: [
            {
              title: 'Performance',
              subtitle: 'Your driving statistics and ratings',
              icon: 'BarChart2' as const,
              action: () => pushScreen(navigation, 'Performance'),
            },
            {
              title: 'Wallet',
              subtitle: 'Balance and recent transactions',
              icon: 'Wallet' as const,
              action: () =>
                navigation.navigate('EarningsTab', { screen: 'WalletHome', initial: false }),
            },
            {
              title: 'Payout history',
              subtitle: 'Track money sent to your bank',
              icon: 'Clock' as const,
              action: () =>
                navigation.navigate('EarningsTab', { screen: 'PayoutHistory', initial: false }),
            },
            {
              title: 'Tax / Invoices',
              subtitle: 'Statements and tax documents',
              icon: 'FileText' as const,
              action: () =>
                navigation.navigate('EarningsTab', { screen: 'WalletStatements', initial: false }),
            },
            {
              title: 'Wallet PIN',
              subtitle: 'Set or change your security PIN',
              icon: 'KeyRound' as const,
              action: () =>
                navigation.navigate('EarningsTab', { screen: 'WalletPinManage', initial: false }),
            },
            {
              title: 'Expenses',
              subtitle: 'Track your driving costs',
              icon: 'Receipt' as const,
              action: () =>
                navigation.navigate('EarningsTab', { screen: 'ExpensesHome', initial: false }),
            },
            {
              title: 'My UPI QR',
              subtitle: 'Receive payments with your QR code',
              icon: 'QrCode' as const,
              action: () => pushScreen(navigation, 'PaymentQr'),
            },
          ],
        },
        {
          title: 'Safety & Support',
          rows: [
            {
              title: 'Emergency contacts',
              subtitle: 'People you trust when you need help',
              icon: 'ShieldCheck' as const,
              action: () =>
                navigation.navigate('HomeTab', { screen: 'EmergencyContacts', initial: false }),
            },
            {
              title: 'Help',
              subtitle: 'Answers and driver support',
              icon: 'HelpCircle' as const,
              action: () => pushScreen(navigation, 'Support'),
            },
            {
              title: 'Report an issue',
              subtitle: 'Payment disputes and trip concerns',
              icon: 'MessageSquare' as const,
              action: () =>
                navigation.navigate('EarningsTab', { screen: 'WalletDisputes', initial: false }),
            },
          ],
        },
        {
          title: 'Preferences',
          rows: [
            {
              title: 'Language',
              subtitle: 'English, Hindi and Telugu',
              icon: 'Globe' as const,
              action: () => pushScreen(navigation, 'Settings'),
            },
            {
              title: 'Notifications',
              subtitle: 'Choose your alerts',
              icon: 'Bell' as const,
              action: () => pushScreen(navigation, 'Settings'),
            },
            {
              title: 'Theme',
              subtitle: 'Light and dark appearance',
              icon: 'Moon' as const,
              action: () => pushScreen(navigation, 'Settings'),
            },
          ],
        },
        {
          title: 'Legal & About',
          rows: [
            {
              title: 'Terms',
              subtitle: 'Driver terms of service',
              icon: 'FileText' as const,
              action: () => pushScreen(navigation, 'Legal', { section: 'terms' }),
            },
            {
              title: 'Privacy',
              subtitle: 'How your information is handled',
              icon: 'ShieldCheck' as const,
              action: () => pushScreen(navigation, 'Legal', { section: 'privacy' }),
            },
            {
              title: 'App version',
              subtitle: 'YellaRide Driver 1.0.0',
              icon: 'Info' as const,
              action: () => pushScreen(navigation, 'About'),
            },
            ...(isDemoMode()
              ? [
                  {
                    title: t('account.systemDemos'),
                    subtitle: 'Preview loading, offline and error screens',
                    icon: 'AlertTriangle' as const,
                    action: () => pushScreen(navigation, 'SystemStatesPreview'),
                  },
                ]
              : []),
          ],
        },
      ].map((section, si) => (
        <FadeUp key={section.title} delay={180 + si * 90} style={{ gap: 8, marginBottom: 24 }}>
          <Text
            style={[
              typography.caption,
              {
                color: colors.textPrimary,
                fontWeight: '800',
                fontSize: 13,
                letterSpacing: 0.6,
                textTransform: 'uppercase',
                paddingHorizontal: 4,
              },
            ]}
          >
            {section.title}
          </Text>
          <Card padding={16}>
            {section.rows.map((row, i) => (
              <ListRow
                key={row.title}
                title={row.title}
                subtitle={row.subtitle}
                icon={row.icon}
                onPress={row.action}
                hideDivider={i === section.rows.length - 1}
              />
            ))}
          </Card>
        </FadeUp>
      ))}

      <View style={{ gap: spacing.sm }}>
        <AppButton
          label={t('account.logout')}
          variant="secondary"
          icon="LogOut"
          onPress={() => setConfirmMode('logout')}
        />
        <AppButton
          label={t('account.deleteAccount')}
          variant="danger"
          icon="Trash2"
          onPress={() => setConfirmMode('delete')}
        />
      </View>

      <BottomSheet visible={confirmMode !== null} onClose={() => setConfirmMode(null)}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[
            typography.title,
            { color: colors.textPrimary, marginBottom: spacing.xs, textAlign: 'center' },
          ]}
        >
          {confirmMode === 'delete' ? t('account.deleteAccount') : t('account.logout')}
        </Text>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[
            typography.body,
            { color: colors.textSecondary, marginBottom: spacing.md, textAlign: 'center' },
          ]}
        >
          {confirmMode === 'delete' ? t('account.deleteConfirm') : t('account.logoutConfirm')}
        </Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <AppButton
            label={t('common.cancel')}
            variant="secondary"
            onPress={() => setConfirmMode(null)}
            style={{ flex: 1 }}
          />
          <AppButton
            label={t('common.confirm')}
            variant="danger"
            onPress={() => {
              const mode = confirmMode;
              setConfirmMode(null);
              if (mode === 'delete') {
                void deleteAccount();
              } else {
                void logout();
              }
            }}
            style={{ flex: 1 }}
          />
        </View>
      </BottomSheet>
    </ScreenContainer>
  );
}
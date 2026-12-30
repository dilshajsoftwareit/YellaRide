import { isMockBackend } from '../../services/api';
import { useUiText } from '../../i18n/useUiText';
import { CompositeNavigationProp } from '@react-navigation/native';
import { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';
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
  const ui = useUiText();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const showToast = useAppStore((s) => s.showToast);
  const simulate = useAppStore((s) => s.triggerSimulatedRequest);
  const simulateShared = useAppStore((s) => s.triggerSimulatedSharedRequest);
  const driver = useAppStore((s) => s.driver);
  const kycDocuments = useAppStore((s) => s.kycDocuments);
  const contactsCount = useAppStore((s) => s.emergencyContacts.length);
  const subscription = useAppStore((s) => s.subscription);
  const logout = useAppStore((s) => s.logout);
  const deleteAccount = useAppStore((s) => s.deleteAccount);

  const [expanded, setExpanded] = useState<string | null>(null);
  const [confirmMode, setConfirmMode] = useState<'logout' | 'delete' | null>(null);

  const verifiedCount = kycDocuments.filter((d) => d.status === 'VERIFIED').length;
  const totalDocsCount = kycDocuments.length;
  const approvedAvatarUri = resolveProfilePhotoUri(driver);
  const subEval = evaluateSubscriptionStatus(subscription);

  return (
    <ScreenContainer
      edges={['top']}
      contentStyle={{ paddingBottom: spacing.lg }}
      header={<ScreenHeader title={t('account.title')} onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />}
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
            {driver?.name ?? ui('Driver Partner')}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, { color: colors.onInkMuted }]}
          >
            {driver?.vehicle?.model ?? ui('Vehicle not added')} •{' '}
            {driver?.vehicle?.registrationNumber ?? ui('Not registered')}
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: 2 }}>
            <OnInkChip label={`${(driver?.rating ?? 0).toFixed(2)} ★`} icon="Star" />
            <OnInkChip
              label={`${verifiedCount}/${totalDocsCount} ${ui("Docs")}`}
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
              {ui(item.label)}
            </Text>
          </View>
        ))}
      </Card>
      </FadeUp>

      {[
        {
          title: 'Account',
          icon: 'User' as const,
          description: 'Profile, documents, vehicle and plan',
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
              title: 'Vehicle',
              subtitle: 'View your KYC vehicle details',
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
          icon: 'Wallet' as const,
          description: 'Wallet, earnings, payouts and rewards',
          rows: [
            {
              title: 'Rewards & Streaks',
              subtitle: 'Driving activity, milestones and reward balance',
              icon: 'Flame' as const,
              action: () => pushScreen(navigation, 'Streaks'),
            },
            {
              title: 'Refer a driver',
              subtitle: 'Share your code and earn referral rewards',
              icon: 'Gift' as const,
              action: () => pushScreen(navigation, 'Referral'),
            },
            {
              title: 'Earnings',
              subtitle: 'View earnings and payouts',
              icon: 'Wallet' as const,
              action: () => pushScreen(navigation, 'Earnings'),
            },
            {
              title: 'Performance',
              subtitle: 'Your driving statistics and ratings',
              icon: 'BarChart2' as const,
              action: () => pushScreen(navigation, 'Performance'),
            },
            {
              title: 'Driver rankings',
              subtitle: 'See the top drivers and your current rank',
              icon: 'Trophy' as const,
              action: () => pushScreen(navigation, 'DriverRanking'),
            },
            {
              title: 'Wallet',
              subtitle: 'Balance and recent transactions',
              icon: 'Wallet' as const,
              action: () =>
                pushScreen(navigation, 'WalletHome'),
            },
            {
              title: 'Bank details',
              subtitle: 'Manage payout accounts and UPI',
              icon: 'Landmark' as const,
              action: () =>
                pushScreen(navigation, 'WalletPayoutMethods'),
            },
            {
              title: 'Payout history',
              subtitle: 'Track money sent to your bank',
              icon: 'Clock' as const,
              action: () =>
                pushScreen(navigation, 'PayoutHistory'),
            },
            {
              title: 'Tax / Invoices',
              subtitle: 'Statements and tax documents',
              icon: 'FileText' as const,
              action: () =>
                pushScreen(navigation, 'WalletStatements'),
            },
            {
              title: 'Wallet PIN',
              subtitle: 'Set or change your security PIN',
              icon: 'KeyRound' as const,
              action: () =>
                pushScreen(navigation, 'WalletPinManage'),
            },
            {
              title: 'Expenses',
              subtitle: 'Track your driving costs',
              icon: 'Receipt' as const,
              action: () =>
                pushScreen(navigation, 'ExpensesHome'),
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
          icon: 'ShieldCheck' as const,
          description: 'Emergency contacts and driver assistance',
          rows: [
            {
              title: 'Safety Centre',
              subtitle: 'Emergency assistance and safety services',
              icon: 'ShieldCheck' as const,
              action: () => pushScreen(navigation, 'SafetyCentre'),
            },
            {
              title: `${ui("Trusted contacts")} (${contactsCount})`,
              subtitle: 'People you trust when you need help',
              icon: 'ShieldCheck' as const,
              action: () =>
                pushScreen(navigation, 'EmergencyContacts'),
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
                pushScreen(navigation, 'WalletDisputes'),
            },
          ],
        },
        {
          title: 'Preferences',
          icon: 'SlidersHorizontal' as const,
          description: 'Language, alerts and appearance',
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
          icon: 'FileText' as const,
          description: 'Terms, privacy and app information',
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
                    title: 'Simulate ride request', subtitle: 'Development only', icon: 'Route' as const,
                    action: () => { if (!driver?.isOnline) { showToast(ui("Go online before simulating a ride."), 'info'); navigation.navigate('HomeTab', { screen: 'Home' }); return; } navigation.navigate('HomeTab', { screen: 'Home' }); void simulate({ manualDemo: true }); },
                  },
                  {
                    title: 'Simulate shared ride', subtitle: 'Development only', icon: 'Users' as const,
                    action: () => { if (!driver?.isOnline) { showToast(ui("Go online before simulating a ride."), 'info'); navigation.navigate('HomeTab', { screen: 'Home' }); return; } navigation.navigate('HomeTab', { screen: 'Home' }); void simulateShared({ manualDemo: true }); },
                  },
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
      ].map((section) => {
        const open = expanded === section.title;
        return (
          <Card key={section.title} padding={14} style={{ marginBottom: 10 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              accessibilityLabel={ui(section.title)}
              onPress={() => setExpanded(open ? null : section.title)}
              style={({ pressed }) => ({
                flexDirection: 'row', alignItems: 'center', minHeight: 56, gap: 12,
                opacity: pressed ? 0.75 : 1,
              })}
            >
              <IconBadge icon={section.icon} tone="primary" size={44} />
              <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                <Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>{ui(section.title)}</Text>
                <Text style={[typography.caption, { color: colors.textSecondary }]}>{ui(section.description)}</Text>
              </View>
              <Icon name={open ? 'ChevronUp' : 'ChevronDown'} color={colors.primary} size={20} />
            </Pressable>
            {open ? (
              <View style={{ borderTopWidth: 1, borderColor: colors.border, marginTop: 10, paddingTop: 4 }}>
                {section.rows.map((row, i) => (
                  <ListRow key={row.title} title={ui(row.title)} subtitle={ui(row.subtitle)}
                    icon={row.icon} onPress={row.action} hideDivider={i === section.rows.length - 1} />
                ))}
              </View>
            ) : null}
          </Card>
        );
      })}

      <View style={{ gap: spacing.sm }}>
        <AppButton
          label={t('account.logout')}
          variant="secondary"
          icon="LogOut"
          onPress={() => setConfirmMode('logout')}
        />
        <Pressable
          testID="account-delete-button"
          accessibilityRole="button"
          accessibilityLabel={t('account.deleteAccount')}
          onPress={() => setConfirmMode('delete')}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: spacing.xs,
            minHeight: 50,
            borderWidth: 1,
            borderRadius: 14,
            borderColor: colors.danger,
            backgroundColor: pressed ? colors.surface : 'transparent',
            marginTop: spacing.xs,
          })}
        >
          <Icon name="Trash2" size={20} color={colors.danger} />
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.bodyStrong, { color: colors.danger }]}>
            {t('account.deleteAccount')}
          </Text>
        </Pressable>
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
          {confirmMode === 'delete' ? t(isMockBackend() ? 'account.deleteConfirm' : 'account.deleteUnavailable') : t('account.logoutConfirm')}
        </Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <AppButton
            label={t('common.cancel')}
            variant="secondary"
            onPress={() => setConfirmMode(null)}
            style={{ flex: 1 }}
          />
          <AppButton
            label={confirmMode === 'delete'
              ? (isMockBackend() ? t('account.deleteAccount') : t('account.support'))
              : t('common.confirm')}
            variant="danger"
            onPress={() => {
              const mode = confirmMode;
              setConfirmMode(null);
              if (mode === 'delete') {
                // Live server deletion isn't implemented in the API adapter. Offer
                // the support screen rather than falsely claiming account removal.
                if (!isMockBackend()) {
                  pushScreen(navigation, 'Support');
                  return;
                }
                void deleteAccount().catch(() => showToast(t('account.deleteUnavailable'), 'warning'));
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

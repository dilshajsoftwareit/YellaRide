import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  AppButton,
  Avatar,
  BottomSheet,
  Card,
  ListRow,
  ScreenContainer,
  ScreenHeader,
  StatusChip,
} from '../../components';
import { isDemoMode } from '../../config/policy';
import { LiveProfilePhotoModal } from '../../components/profile/LiveProfilePhotoModal';
import { useTheme } from '../../hooks/useTheme';
import { AccountStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { resolveApprovedProfilePhotoUri } from '../../utils/profilePhoto';

type Props = NativeStackScreenProps<AccountStackParamList, 'Account'>;

export function AccountScreen({ navigation }: Props) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const driver = useAppStore((s) => s.driver);
  const kycDocuments = useAppStore((s) => s.kycDocuments);
  const logout = useAppStore((s) => s.logout);
  const deleteAccount = useAppStore((s) => s.deleteAccount);

  const [confirmMode, setConfirmMode] = useState<'logout' | 'delete' | null>(null);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);

  const verifiedCount = kycDocuments.filter((d) => d.status === 'VERIFIED').length;
  const totalDocsCount = kycDocuments.length;
  const approvedAvatarUri = resolveApprovedProfilePhotoUri(driver);

  return (
    <ScreenContainer
      edges={['top']}
      contentStyle={{ paddingBottom: 108 }}
      header={<ScreenHeader title={t('account.title')} />}
    >
      <Card
        hero
        animateIn
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          marginBottom: spacing.md,
        }}
      >
        <View
          style={{
            padding: 3,
            borderRadius: 999,
            borderWidth: 2,
            borderColor: colors.primary,
          }}
        >
          <Avatar name={driver?.name ?? 'Driver'} uri={approvedAvatarUri} size={64} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.title, { color: colors.textPrimary }]}
          >
            {driver?.name ?? 'Driver Partner'}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, { color: colors.textSecondary }]}
          >
            {driver?.vehicle?.model ?? 'Cab'} •{' '}
            {driver?.vehicle?.registrationNumber ?? 'TS09EF4821'}
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: 2 }}>
            <StatusChip
              label={`${(driver?.rating ?? 4.86).toFixed(2)} ★`}
              tone="accent"
              icon="Star"
            />
            <StatusChip label={`${verifiedCount}/${totalDocsCount} Docs`} tone="online" />
            {driver?.avatarStatus === 'PENDING_REVIEW' ? (
              <StatusChip label={t('account.photo.pendingChip')} tone="warning" icon="Clock" />
            ) : null}
          </View>
          <AppButton
            label={t('account.photo.changeCta')}
            variant="secondary"
            icon="Camera"
            onPress={() => setPhotoModalOpen(true)}
            style={{ marginTop: 6, minHeight: 48 }}
          />
        </View>
      </Card>

      <Card style={{ marginBottom: spacing.md }}>
        <ListRow
          title={t('account.editProfile.menuTitle')}
          subtitle={t('account.editProfile.menuSubtitle')}
          icon="User"
          onPress={() => navigation.navigate('EditProfile')}
        />
        <ListRow
          title={t('account.digitalId.menuTitle')}
          subtitle={t('account.digitalId.menuSubtitle')}
          icon="BadgeCheck"
          iconTone="online"
          onPress={() => navigation.navigate('DigitalId')}
        />
        <ListRow
          title={t('account.myDocuments')}
          subtitle={`${verifiedCount} of ${totalDocsCount} verified`}
          icon="FileText"
          onPress={() => navigation.navigate('MyDocuments')}
        />
        <ListRow
          title={t('account.ratings')}
          subtitle={`${driver?.totalTrips ?? 412} total trips`}
          icon="Star"
          iconTone="accent"
          onPress={() => navigation.navigate('Ratings')}
        />
        <ListRow
          title={t('account.support')}
          icon="HelpCircle"
          onPress={() => navigation.navigate('Support')}
        />
        <ListRow
          title={t('account.settings')}
          icon="Settings"
          onPress={() => navigation.navigate('Settings')}
        />
        <ListRow
          title={t('account.about')}
          icon="Info"
          hideDivider={!isDemoMode()}
          onPress={() => navigation.navigate('About')}
        />
        {isDemoMode() ? (
          <ListRow
            title={t('account.systemDemos')}
            icon="AlertTriangle"
            iconTone="warning"
            hideDivider
            onPress={() => navigation.navigate('SystemStatesPreview')}
          />
        ) : null}
      </Card>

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
      <LiveProfilePhotoModal
        visible={photoModalOpen}
        onClose={() => setPhotoModalOpen(false)}
      />
    </ScreenContainer>
  );
}

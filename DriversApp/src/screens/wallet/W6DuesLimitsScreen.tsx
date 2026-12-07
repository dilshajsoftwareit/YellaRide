import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  AppButton,
  Card,
  IconBadge,
  ListRow,
  ProgressBar,
  ScreenContainer,
  StatusChip,
} from '../../components';
import { WalletHeader } from '../../components/wallet/WalletHeader';
import {
  useFirstOpenSkeleton,
  WalletSkeletonList,
} from '../../components/wallet/WalletLoadingAndError';
import { useTheme } from '../../hooks/useTheme';
import { safeGoBack } from '../../navigation/safeGoBack';
import { EarningsStackParamList } from '../../navigation/types';
import { useWalletPrototypeStore } from '../../store/walletPrototypeStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatPaise } from '../../utils/format';

type Nav = NativeStackNavigationProp<EarningsStackParamList, 'WalletDuesLimits'>;

export function W6DuesLimitsScreen() {
  const navigation = useNavigation<Nav>();
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const { loading } = useFirstOpenSkeleton(350);

  const balances = useWalletPrototypeStore((s) => s.balances);
  const config = useWalletPrototypeStore((s) => s.config);
  const ledger = useWalletPrototypeStore((s) => s.ledger);

  const duesEntries = ledger
    .filter((e) => e.type === 'DUES_CREATED' || e.type === 'DUES_CLEARED')
    .slice(0, 8);
  const ratio = Math.min(1, balances.duesPaise / Math.max(1, config.duesHardLimitPaise));
  const softHit = balances.duesPaise >= config.duesSoftLimitPaise;
  const hardHit = balances.duesPaise >= config.duesHardLimitPaise;

  return (
    <ScreenContainer
      header={
        <WalletHeader
          title={t('wallet.home.duesCardTitle')}
          onBack={() => safeGoBack(navigation, 'WalletHome')}
          onHelpPress={() => navigation.navigate('WalletDisputes')}
          onNotificationsPress={() => navigation.navigate('WalletNotifications')}
        />
      }
      footer={
        <AppButton
          label={
            balances.duesPaise > 0
              ? t('wallet.withdraw.payDuesCta', { dues: formatPaise(balances.duesPaise) })
              : t('wallet.addMoney.addCta', { amount: formatPaise(20000) })
          }
          variant="primary"
          icon="ArrowRight"
          onPress={() =>
            navigation.navigate('WalletAddMoney', {
              prefillPaise: balances.duesPaise > 0 ? balances.duesPaise : 20000,
            })
          }
        />
      }
    >
      {loading ? (
        <WalletSkeletonList rows={4} />
      ) : (
        <View style={{ gap: spacing.md }}>
          <Card hero style={{ alignItems: 'center', gap: spacing.xs }}>
            <IconBadge
              icon={hardHit ? 'Ban' : softHit ? 'AlertTriangle' : 'CheckCircle2'}
              tone={hardHit ? 'danger' : softHit ? 'warning' : 'online'}
              size={54}
            />
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              {t('wallet.addMoney.pendingDues')}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[
                typography.largeNumber,
                { color: balances.duesPaise > 0 ? colors.danger : colors.online },
              ]}
            >
              {formatPaise(balances.duesPaise)}
            </Text>
            <View style={{ width: '100%', gap: 6, marginTop: spacing.xs }}>
              <ProgressBar
                progress={ratio}
                tone={hardHit || softHit ? 'accent' : 'primary'}
                height={10}
              />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={[typography.caption, { color: colors.textMuted }]}>{formatPaise(0)}</Text>
                <Text style={[typography.caption, { color: colors.warning }]}>
                  {formatPaise(config.duesSoftLimitPaise)}
                </Text>
                <Text style={[typography.caption, { color: colors.danger }]}>
                  {formatPaise(config.duesHardLimitPaise)}
                </Text>
              </View>
            </View>
          </Card>

          <Card style={{ gap: spacing.xs }}>
            <ListRow
              title={t('wallet.state.CASH_DISABLED')}
              subtitle={t('wallet.state.cashDisabledReason')}
              icon="AlertTriangle"
              iconTone="warning"
              right={
                <StatusChip
                  label={softHit ? t('wallet.status.PENDING') : t('wallet.status.ACTIVE')}
                  tone={softHit ? 'warning' : 'online'}
                />
              }
            />
            <ListRow
              title={t('wallet.state.OFFLINE_BLOCKED')}
              subtitle={t('wallet.state.offlineBlockedReason')}
              icon="Ban"
              iconTone="danger"
              right={
                <StatusChip
                  label={hardHit ? t('wallet.status.BLOCKED') : t('wallet.status.ACTIVE')}
                  tone={hardHit ? 'danger' : 'online'}
                />
              }
            />
            <ListRow
              title={t('wallet.bucket.duesCleared')}
              subtitle={t('wallet.home.duesActiveDesc')}
              icon="CheckCircle2"
              iconTone="online"
              hideDivider
            />
          </Card>

          <Card style={{ gap: spacing.xs }}>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.subtitle, { color: colors.textPrimary }]}
            >
              {t('wallet.bucket.DUES')}
            </Text>
            {duesEntries.length === 0 ? (
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[typography.caption, { color: colors.textSecondary }]}
              >
                {t('wallet.home.duesNoneDesc')}
              </Text>
            ) : (
              duesEntries.map((entry, idx) => (
                <ListRow
                  key={entry.id}
                  title={entry.title}
                  subtitle={entry.referenceId}
                  icon={entry.type === 'DUES_CREATED' ? 'AlertTriangle' : 'CheckCircle2'}
                  iconTone={entry.type === 'DUES_CREATED' ? 'danger' : 'online'}
                  hideDivider={idx === duesEntries.length - 1}
                  right={
                    <Text style={typography.bodyStrong}>
                      {formatPaise(entry.bucketDeltaPaise, { signed: true })}
                    </Text>
                  }
                  onPress={() => navigation.navigate('WalletHistory', { entryId: entry.id })}
                />
              ))
            )}
          </Card>
        </View>
      )}
    </ScreenContainer>
  );
}

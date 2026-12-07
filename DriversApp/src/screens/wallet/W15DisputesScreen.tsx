import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  BottomSheet,
  Card,
  EmptyState,
  ListRow,
  ScreenContainer,
  StepTimeline,
  TextField,
} from '../../components';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { WalletHeader } from '../../components/wallet/WalletHeader';
import { WalletStatusChip } from '../../components/wallet/WalletStatusChip';
import { useTheme } from '../../hooks/useTheme';
import { DisputeReason, DisputeTicket } from '../../mock/wallet/types';
import { safeGoBack } from '../../navigation/safeGoBack';
import { EarningsStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { useWalletPrototypeStore } from '../../store/walletPrototypeStore';
import { MAX_FONT_SCALE_BODY } from '../../theme';
import { formatIstDateTime } from '../../utils/istDate';

type Nav = NativeStackNavigationProp<EarningsStackParamList, 'WalletDisputes'>;
type Route = RouteProp<EarningsStackParamList, 'WalletDisputes'>;

const REASONS: { value: DisputeReason; key: string }[] = [
  { value: 'Wrong amount', key: 'wallet.disputes.reasonWrongAmount' },
  { value: 'Missing credit', key: 'wallet.disputes.reasonMissingCredit' },
  { value: 'Failed withdrawal debited', key: 'wallet.disputes.reasonFailedWithdrawal' },
  { value: 'Wrong deduction', key: 'wallet.disputes.reasonWrongDeduction' },
  { value: 'Other', key: 'wallet.disputes.reasonOther' },
];

export function W15DisputesScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const { colors, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const showToast = useAppStore((s) => s.showToast);

  const disputes = useWalletPrototypeStore((s) => s.disputes);
  const emptyState = useWalletPrototypeStore((s) => s.demoControls.emptyState);
  const raiseDispute = useWalletPrototypeStore((s) => s.raiseDispute);

  const initialReason: DisputeReason =
    REASONS.find((r) => r.value === route.params?.category)?.value ?? 'Wrong deduction';

  const [createOpen, setCreateOpen] = useState(Boolean(route.params?.openNew));
  const [reason, setReason] = useState<DisputeReason>(initialReason);
  const [note, setNote] = useState('');
  const [attachShot, setAttachShot] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<DisputeTicket | null>(null);
  const [error, setError] = useState<string>();

  const list = emptyState ? [] : disputes;

  const translateReason = (r: DisputeReason) => {
    const match = REASONS.find((item) => item.value === r);
    return match ? t(match.key) : r;
  };

  const handleSubmit = async () => {
    if (!note.trim()) {
      setError(t('wallet.disputes.noteRequired'));
      return;
    }
    setSubmitting(true);
    try {
      const created = await raiseDispute({
        reason,
        category: reason,
        note: note.trim(),
        screenshotAttached: attachShot,
        relatedEntryId: route.params?.entryId,
        relatedReference: route.params?.reference,
      });
      setNote('');
      setCreateOpen(false);
      setSelectedTicket(created);
      const replyStr = t('wallet.disputes.withinHours', {
        hours: created.expectedReplyHours ?? 24,
      });
      showToast(t('wallet.disputes.createdToast', { id: created.id, reply: replyStr }), 'success');
    } catch {
      setError(t('system.genericErrorBody'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer
      header={
        <WalletHeader
          title={t('wallet.disputes.title')}
          subtitle={t('wallet.disputes.subtitleCount', { count: list.length })}
          onBack={() => safeGoBack(navigation, 'WalletHome')}
          onNotificationsPress={() => navigation.navigate('WalletNotifications')}
        />
      }
      footer={
        <AppButton
          label={t('wallet.disputes.raiseCta')}
          variant="primary"
          icon="Plus"
          onPress={() => setCreateOpen(true)}
        />
      }
    >
      {list.length === 0 ? (
        <EmptyState
          icon="HelpCircle"
          title={t('wallet.disputes.emptyTitle')}
          body={t('wallet.disputes.emptyBody')}
        />
      ) : (
        <View style={{ gap: spacing.sm }}>
          {list.map((ticket) => (
            <Card key={ticket.id}>
              <ListRow
                title={`${ticket.id} • ${translateReason(ticket.reason)}`}
                subtitle={ticket.note}
                icon="HelpCircle"
                iconTone={
                  ticket.status === 'RESOLVED'
                    ? 'online'
                    : ticket.status === 'REJECTED'
                      ? 'danger'
                      : 'primary'
                }
                hideDivider
                right={<WalletStatusChip status={ticket.status} />}
                onPress={() => setSelectedTicket(ticket)}
              />
            </Card>
          ))}
        </View>
      )}

      <BottomSheet visible={createOpen} onClose={() => setCreateOpen(false)}>
        <View style={{ gap: spacing.sm }}>
          <Text style={[typography.title, { color: colors.textPrimary }]}>
            {t('wallet.disputes.newTitle')}
          </Text>
          {route.params?.reference ? (
            <Text style={[typography.caption, { color: colors.primary, fontWeight: '700' }]}>
              {t('wallet.disputes.linkedRef', { ref: route.params.reference })}
            </Text>
          ) : null}

          <View style={styles.chipRow}>
            {REASONS.map((r) => {
              const active = reason === r.value;
              const label = t(r.key);
              return (
                <Pressable
                  key={r.value}
                  accessibilityRole="radio"
                  accessibilityLabel={label}
                  accessibilityState={{ selected: active }}
                  onPress={() => setReason(r.value)}
                  style={[
                    styles.chip,
                    {
                      borderRadius: radii.pill,
                      borderColor: active ? colors.primary : colors.glassBorder,
                      backgroundColor: active ? colors.primarySoft : colors.glassTile,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? colors.primary : colors.textPrimary,
                      fontWeight: '700',
                      fontSize: 12,
                    }}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <TextField
            label={t('wallet.disputes.detailsLabel')}
            placeholder={t('wallet.disputes.detailsPlaceholder')}
            multiline
            value={note}
            error={error}
            onChangeText={(txt) => {
              setNote(txt);
              setError(undefined);
            }}
          />

          <AppButton
            label={
              attachShot
                ? t('wallet.disputes.shotAttached')
                : t('wallet.disputes.attachShot')
            }
            variant="secondary"
            icon={attachShot ? 'CheckCircle2' : 'Image'}
            onPress={() => setAttachShot((v) => !v)}
          />

          <AppButton
            label={t('wallet.disputes.submitCta')}
            variant="primary"
            loading={submitting}
            onPress={() => void handleSubmit()}
          />
        </View>
      </BottomSheet>

      <BottomSheet visible={selectedTicket !== null} onClose={() => setSelectedTicket(null)}>
        {selectedTicket ? (
          <View style={{ gap: spacing.sm }}>
            <View style={styles.rowBetween}>
              <Text style={[typography.title, { color: colors.textPrimary }]}>
                {selectedTicket.id}
              </Text>
              <WalletStatusChip status={selectedTicket.status} />
            </View>
            <Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>
              {translateReason(selectedTicket.reason)}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.caption, { color: colors.primary, fontWeight: '600' }]}
            >
              {t('wallet.disputes.expectedReply', {
                reply: t('wallet.disputes.withinHours', {
                  hours: selectedTicket.expectedReplyHours ?? 24,
                }),
              })}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.body, { color: colors.textSecondary }]}
            >
              {selectedTicket.note}
            </Text>
            {selectedTicket.resolutionNote ? (
              <Card tinted>
                <Text style={[typography.caption, { color: colors.online, fontWeight: '700' }]}>
                  {t('wallet.disputes.resolutionLabel', { note: selectedTicket.resolutionNote })}
                </Text>
              </Card>
            ) : null}
            <Card>
              <StepTimeline
                steps={selectedTicket.timeline.map((step, idx) => ({
                  label: step.label,
                  detail: step.detail,
                  time: formatIstDateTime(step.timestamp),
                  state:
                    step.label === 'REJECTED'
                      ? 'danger'
                      : idx === selectedTicket.timeline.length - 1 &&
                          selectedTicket.status !== 'RESOLVED'
                        ? 'active'
                        : 'done',
                }))}
              />
            </Card>
          </View>
        ) : null}
      </BottomSheet>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

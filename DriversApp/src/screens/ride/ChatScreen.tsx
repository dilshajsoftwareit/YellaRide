import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Card, Icon, IconButton, ScreenContainer, ScreenHeader } from '../../components';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { isDemoMode } from '../../config/policy';
import { useTheme } from '../../hooks/useTheme';
import { RideOverlayStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatIstTime, getChatStage, getQuickReplyKeysForStage, isChatReadOnly } from '../../utils/chatHelpers';

type Props = NativeStackScreenProps<RideOverlayStackParamList, 'Chat'>;

export function ChatScreen({ navigation, route }: Props) {
  const { rideId, riderName } = route.params;
  const { colors, layout, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const activeRide = useAppStore((s) => s.activeRide);
  const scheduledRide = useAppStore((s) => s.scheduledRides.find((r) => r.id === rideId));
  const isOffline = useAppStore((s) => s.isOffline);
  const chatMessages = useAppStore((s) => s.chatMessages);
  const riderTyping = useAppStore((s) => s.riderTyping);
  const loadChat = useAppStore((s) => s.loadChat);
  const sendChat = useAppStore((s) => s.sendChat);
  const retryChatMessage = useAppStore((s) => s.retryChatMessage);
  const markChatRead = useAppStore((s) => s.markChatRead);

  const [text, setText] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);

  const readOnly = useMemo(
    () => isChatReadOnly(activeRide, rideId, scheduledRide),
    [activeRide, rideId, scheduledRide],
  );
  const stage = useMemo(
    () => (readOnly ? 'ended' : getChatStage(activeRide?.status, scheduledRide?.status)),
    [activeRide?.status, readOnly, scheduledRide?.status],
  );
  const quickReplyKeys = useMemo(() => getQuickReplyKeysForStage(stage), [stage]);

  useEffect(() => {
    let active = true;
    void loadChat(rideId)
      .then(() => {
        if (active) {
          setLoadError(null);
          markChatRead();
        }
      })
      .catch((err) => {
        if (active) {
          setLoadError(err instanceof Error ? err.message : t('system.genericErrorBody'));
        }
      });
    return () => {
      active = false;
    };
  }, [rideId, loadChat, markChatRead, t]);

  const handleSend = async (msgText: string, simulateFailure = false) => {
    const clean = msgText.trim();
    if (!clean || readOnly) return;
    setText('');
    await sendChat(rideId, clean, simulateFailure ? { simulateFailure: true } : undefined);
  };

  return (
    <ScreenContainer
      scroll={false}
      header={
        <ScreenHeader
          title={t('ride.chatTitle', { name: riderName })}
          onBack={() => navigation.goBack()}
        />
      }
    >
      <View
        style={[
          styles.noticeBanner,
          {
            backgroundColor: colors.infoSoft,
            borderColor: colors.info,
            borderRadius: radii.md,
            marginBottom: spacing.xs,
          },
        ]}
      >
        <Icon name="ShieldCheck" size={16} color={colors.info} />
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.caption, { color: colors.textPrimary, flex: 1 }]}>
          {t('ride.chatSafetyNotice')}
        </Text>
      </View>

      {isOffline && !readOnly ? (
        <View
          style={[
            styles.noticeBanner,
            {
              backgroundColor: colors.warningSoft,
              borderColor: colors.warning,
              borderRadius: radii.md,
              marginBottom: spacing.xs,
            },
          ]}
        >
          <Icon name="WifiOff" size={16} color={colors.warning} />
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.caption, { color: colors.textPrimary, flex: 1 }]}>
            {t('ride.chatOfflineNotice')}
          </Text>
        </View>
      ) : null}

      {loadError ? (
        <Card style={{ backgroundColor: colors.dangerSoft, borderColor: colors.danger, marginBottom: spacing.xs }}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.caption, { color: colors.danger }]}>
            {loadError}
          </Text>
        </Card>
      ) : null}

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ gap: spacing.xs, paddingBottom: spacing.md }}
      >
        {chatMessages.map((msg) => {
          const isDriver = msg.sender === 'driver';
          return (
            <View
              key={msg.id}
              style={[
                styles.bubble,
                {
                  alignSelf: isDriver ? 'flex-end' : 'flex-start',
                  backgroundColor: isDriver ? colors.primary : colors.surface,
                  borderColor: isDriver ? colors.primary : colors.border,
                  borderRadius: radii.lg,
                  padding: spacing.sm,
                },
              ]}
            >
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[
                  typography.caption,
                  {
                    color: isDriver ? colors.onPrimary : colors.textSecondary,
                    opacity: 0.85,
                    fontWeight: '700',
                    marginBottom: 2,
                  },
                ]}
              >
                {isDriver ? t('ride.chatSenderYou') : riderName}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[
                  typography.body,
                  { color: isDriver ? colors.onPrimary : colors.textPrimary },
                ]}
              >
                {msg.text}
              </Text>
              <View style={styles.metaRow}>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[
                    typography.caption,
                    {
                      color: isDriver ? colors.onPrimary : colors.textMuted,
                      opacity: isDriver ? 0.85 : 1,
                    },
                  ]}
                >
                  {formatIstTime(msg.createdAt)} IST
                </Text>
                {isDriver ? (
                  msg.deliveryStatus === 'failed' ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('ride.chatRetry')}
                      onPress={() => void retryChatMessage(rideId, msg.id)}
                      style={[styles.retryPill, { minHeight: 32 }]}
                    >
                      <Icon name="AlertCircle" size={12} color={colors.danger} />
                      <Text
                        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                        style={[typography.caption, { color: colors.danger, fontWeight: '700' }]}
                      >
                        {t('ride.chatFailedRetry')}
                      </Text>
                    </Pressable>
                  ) : (
                    <View style={styles.deliveryBadge}>
                      <Icon
                        name={
                          msg.deliveryStatus === 'delivered' || msg.deliveryStatus === 'read'
                            ? 'CheckCheck'
                            : msg.deliveryStatus === 'sending' || msg.deliveryStatus === 'queued'
                              ? 'Clock'
                              : 'Check'
                        }
                        size={12}
                        color={colors.onPrimary}
                      />
                      <Text
                        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                        style={[
                          typography.caption,
                          { color: colors.onPrimary, opacity: 0.9, fontSize: 11 },
                        ]}
                      >
                        {msg.deliveryStatus === 'queued'
                          ? t('ride.chatQueuedOffline')
                          : msg.deliveryStatus === 'sending'
                            ? t('ride.chatSending')
                            : msg.deliveryStatus === 'read'
                              ? t('ride.chatRead')
                              : msg.deliveryStatus === 'delivered'
                                ? t('ride.chatDelivered')
                                : t('ride.chatSent')}
                      </Text>
                    </View>
                  )
                ) : null}
              </View>
            </View>
          );
        })}

        {riderTyping && !readOnly ? (
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.caption, { color: colors.textSecondary, fontStyle: 'italic' }]}
          >
            {t('ride.chatTyping', { name: riderName })}
          </Text>
        ) : null}
      </ScrollView>

      {readOnly ? (
        <Card
          style={{
            backgroundColor: colors.glassTile,
            borderColor: colors.border,
            alignItems: 'center',
          }}
        >
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}>
            {t('ride.chatReadOnlyNotice')}
          </Text>
        </Card>
      ) : (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ maxHeight: 56, marginBottom: spacing.xs }}
            contentContainerStyle={{ gap: spacing.xs, alignItems: 'center', paddingRight: spacing.sm }}
          >
            {quickReplyKeys.map((key) => {
              const label = t(`ride.quickReplies.${key}`);
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  onPress={() => void handleSend(label)}
                  style={[
                    styles.quickChip,
                    {
                      minHeight: layout.hitTargetMin,
                      backgroundColor: colors.surfaceTinted,
                      borderColor: colors.border,
                      borderRadius: radii.pill,
                    },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    style={[typography.caption, { color: colors.primaryDark, fontWeight: '600' }]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={[styles.composer, { gap: spacing.xs }]}>
            <TextInput
              accessibilityLabel={t('ride.chatInputLabel')}
              placeholder={t('ride.chatInputPlaceholder')}
              placeholderTextColor={colors.textMuted}
              value={text}
              onChangeText={setText}
              style={[
                styles.input,
                typography.body,
                {
                  minHeight: layout.hitTargetMin,
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radii.md,
                  color: colors.textPrimary,
                  paddingHorizontal: spacing.sm,
                },
              ]}
            />
            <IconButton
              icon="Send"
              variant="tinted"
              accessibilityLabel={t('ride.chatSendLabel')}
              onPress={() => void handleSend(text)}
            />
            {process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' &&
            isDemoMode() &&
            text.trim().length > 0 ? (
              <IconButton
                icon="AlertTriangle"
                variant="danger"
                accessibilityLabel="Demo fail send"
                onPress={() => void handleSend(text, true)}
              />
            ) : null}
          </View>
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
  },
  bubble: {
    maxWidth: '82%',
    borderWidth: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 4,
  },
  deliveryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  retryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.9)',
  },
  quickChip: {
    paddingHorizontal: 14,
    borderWidth: 1,
    justifyContent: 'center',
    flexShrink: 0,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    borderWidth: 1.5,
  },
});

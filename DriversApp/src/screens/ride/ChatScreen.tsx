import { useUiText } from '../../i18n/useUiText';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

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
  const ui = useUiText();
  const { rideId, riderName } = route.params;
  const { colors, layout, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const showToast = useAppStore(s => s.showToast);
  const activeRide = useAppStore((s) => s.activeRide);
  const scheduledRide = useAppStore((s) => s.scheduledRides.find((r) => r.id === rideId));
  const isOffline = useAppStore((s) => s.isOffline);
  const chatMessages = useAppStore((s) => s.chatMessages);
  const riderTyping = useAppStore((s) => s.riderTyping);
  const loadChat = useAppStore((s) => s.loadChat);
  const sendChat = useAppStore((s) => s.sendChat);
  const retryChatMessage = useAppStore((s) => s.retryChatMessage);
  const markChatRead = useAppStore((s) => s.markChatRead);

  const listRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => { setKeyboardOpen(true); setEmojiOpen(false); listRef.current?.scrollToEnd({ animated: false }); });
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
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
      nativeKeyboardResize
      scroll={false}
      header={
        <ScreenHeader
          title={riderName}
          subtitle={readOnly ? ui("Ride conversation") : ui("Ongoing ride")}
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
        ref={listRef}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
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
          {!keyboardOpen ? <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ maxHeight: 56, marginBottom: spacing.xs }}
            contentContainerStyle={{ gap: spacing.xs, alignItems: 'center', paddingRight: spacing.sm }}
          >
            {stage === 'to_pickup' ? ['I’m arriving', 'Please wait'].map(label => <Pressable key={label} accessibilityRole="button" onPress={() => void handleSend(ui(label))} style={{ backgroundColor: colors.primarySoft, borderColor: colors.border, borderWidth: 1, borderRadius: 14, padding: 12 }}><Text style={{ color: colors.primary, fontWeight: '700' }}>{ui(label)}</Text></Pressable>) : null}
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
                      borderRadius: radii.md,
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
          </ScrollView> : null}
          {emojiOpen ? <View style={{ flexDirection: 'row', gap: 12, padding: 8 }}>{['🙂','👍','🙏'].map(emoji => <Pressable key={emoji} onPress={() => { setText(v => v + emoji); setEmojiOpen(false); }}><Text style={{ fontSize: 26 }}>{emoji}</Text></Pressable>)}</View> : null}

          <View style={[styles.composer, { gap: spacing.xs }]}>
            <IconButton icon="MessageSquare" accessibilityLabel={ui("Choose emoji")} onPress={() => setEmojiOpen(v => !v)} />
            <TextInput
              disableFullscreenUI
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
            <IconButton icon="Image" accessibilityLabel={ui("Attachments")} onPress={() => showToast(ui('Attachments are unavailable until the chat upload service is connected.'), 'info')} />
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
                accessibilityLabel={ui("Demo fail send")}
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
    backgroundColor: 'rgba(241,247,252,0.92)',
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
    borderWidth: 1,
  },
});

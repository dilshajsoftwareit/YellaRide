import { useUiText } from '../../i18n/useUiText';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  AppButton,
  Avatar,
  Card,
  IconButton,
  ScreenContainer,
  ScreenHeader,
  StatusChip,
} from '../../components';
import { isDemoMode } from '../../config/policy';
import { useTheme } from '../../hooks/useTheme';
import { RideOverlayStackParamList } from '../../navigation/types';
import { callApi, CallSession } from '../../services/communication';
import { MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatDurationSeconds } from '../../utils/format';

type Props = NativeStackScreenProps<RideOverlayStackParamList, 'Call'>;

export function CallScreen({ navigation, route }: Props) {
  const ui = useUiText();
  const { riderName, riderPhone } = route.params;
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();

  const [session, setSession] = useState<CallSession | null>(null);
  const [seconds, setSeconds] = useState(0);

  const startCallFlow = useCallback(
    async (simulateFailure = false) => {
      setSeconds(0);
      const started = await callApi.startCall({
        riderName,
        riderPhone,
        simulateFailure,
      });
      setSession(started);
      if (started.state === 'failed') return;
      const connected = await callApi.connectCall(started.sessionId);
      setSession(connected);
    },
    [riderName, riderPhone],
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const started = await callApi.startCall({ riderName, riderPhone });
      if (cancelled) return;
      setSession(started);
      if (started.state === 'failed') return;
      const connected = await callApi.connectCall(started.sessionId);
      if (!cancelled) setSession(connected);
    })();
    return () => {
      cancelled = true;
    };
  }, [riderName, riderPhone]);

  const callState = session?.state ?? 'connecting';

  useEffect(() => {
    if (callState !== 'connected') return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [callState]);

  const handleToggleMute = async () => {
    if (!session) return;
    const updated = await callApi.setMute(session.sessionId, !session.muted);
    setSession(updated);
  };

  const handleToggleSpeaker = async () => {
    if (!session) return;
    const updated = await callApi.setSpeaker(session.sessionId, !session.speaker);
    setSession(updated);
  };

  const handleEndCall = async () => {
    if (session && callState !== 'ended') {
      const ended = await callApi.endCall(session.sessionId);
      setSession(ended);
    } else {
      navigation.goBack();
    }
  };

  const chipLabel =
    callState === 'connecting'
      ? t('ride.callConnecting')
      : callState === 'connected'
        ? t('ride.callConnectedMasked')
        : callState === 'failed'
          ? t('ride.callFailed')
          : t('ride.callEnded');
  const chipTone =
    callState === 'connected'
      ? 'online'
      : callState === 'failed'
        ? 'danger'
        : callState === 'ended'
          ? 'offline'
          : 'info';

  return (
    <ScreenContainer
      scroll={false}
      header={<ScreenHeader title={t('ride.callTitle')} onBack={() => navigation.goBack()} />}
    >
      <View style={styles.center}>
        <Card hero style={{ alignItems: 'center', padding: spacing.xl, width: '100%', gap: spacing.xs }}>
          <StatusChip label={chipLabel} tone={chipTone} icon="PhoneCall" />
          <View style={{ height: spacing.md }} />
          <Avatar name={riderName} size={96} />
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[
              typography.display,
              { color: colors.textPrimary, marginTop: spacing.md, textAlign: 'center' },
            ]}
          >
            {riderName}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[
              typography.body,
              { color: colors.textSecondary, marginTop: 4, textAlign: 'center' },
            ]}
          >
            +91 ••••• {riderPhone.slice(-4)}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[
              typography.title,
              {
                color: callState === 'failed' ? colors.danger : colors.primary,
                marginTop: spacing.sm,
                textAlign: 'center',
              },
            ]}
          >
            {callState === 'failed'
              ? session?.errorReason ?? t('ride.callFailed')
              : callState === 'ended'
                ? `${t('ride.callEnded')} • ${formatDurationSeconds(seconds)}`
                : callState === 'connecting'
                  ? t('ride.callConnecting')
                  : formatDurationSeconds(seconds)}
          </Text>
          {callState === 'failed' || callState === 'ended' ? (
            <View style={{ width: '100%', gap: spacing.xs, marginTop: spacing.sm }}>
              <AppButton
                label={callState === 'failed' ? t('common.retry') : t('ride.callAgain')}
                variant="primary"
                icon="PhoneCall"
                onPress={() => void startCallFlow(false)}
              />
              <AppButton
                label={t('common.close')}
                variant="secondary"
                onPress={() => navigation.goBack()}
              />
            </View>
          ) : null}
          {process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' &&
          isDemoMode() &&
          callState === 'connected' ? (
            <AppButton
              label={ui("Demo: Simulate call drop")}
              variant="ghost"
              onPress={() => void startCallFlow(true)}
            />
          ) : null}
        </Card>
      </View>

      <View style={[styles.controls, { gap: spacing.xl, paddingBottom: spacing.xl }]}>
        <View style={styles.ctrlCol}>
          <IconButton
            icon={session?.muted ? 'MicOff' : 'Mic'}
            variant={session?.muted ? 'danger' : 'tinted'}
            accessibilityLabel={t('ride.mute')}
            onPress={() => void handleToggleMute()}
          />
          <Text
            style={[
              typography.caption,
              { color: colors.textSecondary, marginTop: 6, textAlign: 'center' },
            ]}
          >
            {t('ride.mute')}
          </Text>
        </View>
        <View style={styles.ctrlCol}>
          <IconButton
            icon="Volume2"
            variant={session?.speaker ? 'tinted' : 'surface'}
            accessibilityLabel={t('ride.speaker')}
            onPress={() => void handleToggleSpeaker()}
          />
          <Text
            style={[
              typography.caption,
              { color: colors.textSecondary, marginTop: 6, textAlign: 'center' },
            ]}
          >
            {t('ride.speaker')}
          </Text>
        </View>
        <View style={styles.ctrlCol}>
          <IconButton
            icon="PhoneOff"
            variant="danger"
            accessibilityLabel={t('ride.endCall')}
            onPress={() => void handleEndCall()}
          />
          <Text
            style={[
              typography.caption,
              { color: colors.danger, marginTop: 6, textAlign: 'center' },
            ]}
          >
            {t('ride.endCall')}
          </Text>
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'center',
  },
  ctrlCol: {
    alignItems: 'center',
  },
});

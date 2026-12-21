import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import * as Linking from 'expo-linking';
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share, StyleSheet, Text, View } from 'react-native';

import { AppButton, Card, Icon, ScreenContainer, ScreenHeader, StatusChip } from '../../components';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { SUPPORT_CONTACTS } from '../../config/policy';
import { useTheme } from '../../hooks/useTheme';
import { RootStackParamList } from '../../navigation/types';
import { apiService } from '../../services/api';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import {
  buildSosSharePayload,
  dispatchSosAlert,
  SosDispatchStatus,
} from '../../utils/sosController';

type Props = NativeStackScreenProps<RootStackParamList, 'SOS'>;

export function SOSScreen({ navigation, route }: Props) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const coords = useAppStore((s) => s.coords);
  const showToast = useAppStore((s) => s.showToast);

  const [sosStatus, setSosStatus] = useState<SosDispatchStatus>('idle');
  const [incidentId, setIncidentId] = useState<string>();
  const [errorMessage, setErrorMessage] = useState<string>();
  const [holding, setHolding] = useState(false);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasActiveRide = Boolean(route.params?.rideId);
  useEffect(() => () => { if (holdTimer.current) clearTimeout(holdTimer.current); }, []);

  const triggerSos = async () => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
    setSosStatus('sending');
    setErrorMessage(undefined);
    const result = await dispatchSosAlert({
      rideId: route.params?.rideId,
      coords,
      triggerSos: apiService.safety.triggerSos,
    });
    setHolding(false);
    setSosStatus(result.status);
    if (result.status === 'sent') {
      setIncidentId(result.incidentId);
      showToast(t('safety.sosActive'), 'danger');
    } else {
      setErrorMessage(result.errorMessage);
      showToast(t('safety.sosFailedToast'), 'warning');
    }
  };

  const handlePressIn = () => {
    if (sosStatus === 'sending' || holdTimer.current) return;
    setHolding(true);
    holdTimer.current = setTimeout(() => {
      holdTimer.current = null;
      void triggerSos();
    }, 2000);
  };

  const handlePressOut = () => {
    if (holdTimer.current) {
      clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
    setHolding(false);
  };

  const handleShareLocation = async () => {
    try {
      const payload = await buildSosSharePayload({
        rideId: route.params?.rideId,
        coords,
        shareLiveTrip: apiService.safety.shareLiveTrip,
      });
      await Share.share({ message: payload.message });
    } catch {
      showToast(t('system.genericErrorBody'), 'warning');
    }
  };

  const circleLabel =
    sosStatus === 'sending'
      ? t('safety.sosSendingBadge')
      : sosStatus === 'sent'
        ? 'SENT'
        : sosStatus === 'failed'
          ? 'FAILED'
          : holding
            ? 'HOLD...'
            : 'SOS';

  return (
    <ScreenContainer
      header={<ScreenHeader title={t('safety.sosTitle')} onBack={() => navigation.goBack()} />}
    >
      <Card
        hero
        style={{
          alignItems: 'center',
          paddingVertical: spacing.xl,
          gap: spacing.md,
          marginBottom: spacing.md,
        }}
      >
        {sosStatus === 'sending' ? (
          <StatusChip label={t('safety.sosSending')} tone="warning" />
        ) : null}
        {sosStatus === 'sent' ? (
          <StatusChip
            label={
              incidentId
                ? t('safety.sosSentWithId', { id: incidentId })
                : t('safety.sosActive')
            }
            tone="danger"
          />
        ) : null}
        {sosStatus === 'failed' ? (
          <StatusChip label={t('safety.sosFailedTitle')} tone="danger" />
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('safety.sosHold')}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          style={[
            styles.sosCircle,
            {
              backgroundColor: colors.danger,
              borderColor: colors.surface,
              shadowColor: colors.danger,
              shadowOffset: { width: 0, height: 8 },
              shadowRadius: holding ? 26 : 16,
              shadowOpacity: holding ? 0.55 : 0.3,
            },
          ]}
        >
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { borderRadius: 78, overflow: 'hidden' }]}
          >
            <LinearGradient
              colors={[colors.dangerGradientStart, colors.dangerGradientEnd]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          </View>
          <Icon name="ShieldAlert" size={46} color={colors.onDanger} />
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[
              typography.subtitle,
              { color: colors.onDanger, marginTop: 6, textAlign: 'center' },
            ]}
          >
            {circleLabel}
          </Text>
        </Pressable>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
        >
          {sosStatus === 'failed'
            ? errorMessage ?? t('safety.sosFailedBody')
            : sosStatus === 'sent'
              ? t('safety.sosSentConfirmation')
              : t('safety.sosHold')}
        </Text>
        {sosStatus === 'failed' ? (
          <AppButton
            label={t('safety.sosRetryCta')}
            variant="primary"
            icon="RefreshCw"
            onPress={() => void triggerSos()}
          />
        ) : null}
      </Card>

      <View style={{ gap: spacing.sm }}>
        <AppButton
          label={t('safety.callPolice')}
          variant="danger"
          icon="PhoneCall"
          onPress={() => void Linking.openURL(`tel:${SUPPORT_CONTACTS.sosEmergencyNumber}`)}
        />
        <AppButton
          label={
            hasActiveRide
              ? t('safety.shareLiveTrip')
              : t('safety.shareStaticSnapshot')
          }
          variant="secondary"
          icon="Share2"
          onPress={() => void handleShareLocation()}
        />
        <AppButton
          label={t('safety.contactsTitle')}
          variant="ghost"
          icon="Users"
          onPress={() =>
            navigation.navigate('Main', {
              screen: 'HomeTab',
              params: { screen: 'EmergencyContacts' },
            })
          }
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  sosCircle: {
    width: 156,
    height: 156,
    borderRadius: 78,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
  },
});

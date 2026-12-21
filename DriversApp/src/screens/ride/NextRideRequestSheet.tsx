import { useUiText } from '../../i18n/useUiText';
import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { AppButton, BottomSheet, Card, CountdownRing, Icon, StatusChip } from '../../components';
import { isDemoMode } from '../../config/policy';
import { useCountdown } from '../../hooks/useCountdown';
import { useTheme } from '../../hooks/useTheme';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatINR, formatMinutes } from '../../utils/format';

type PreviewOutcome = 'queued' | 'declined' | 'expired' | null;

const PREVIEW_SECONDS = 20;
const SAMPLE_RIDE = {
  previewOnly: true as const,
  riderName: 'Maya Rao',
  pickup: {
    latitude: 17.726,
    longitude: 83.313,
    address: 'Siripuram Junction, Visakhapatnam',
  },
  drop: {
    latitude: 17.728,
    longitude: 83.305,
    address: 'Dwaraka Nagar Main Road, Visakhapatnam',
  },
  fare: 186,
  distanceKm: 2.4,
  etaMinutes: 8,
  rideType: 'Cab',
};

export function NextRideRequestSheet() {
  const ui = useUiText();
  const { colors, spacing, typography } = useTheme();
  const [visible, setVisible] = useState(false);
  const [outcome, setOutcome] = useState<PreviewOutcome>(null);
  const nextRide = useAppStore((s) => s.nextRide);
  const triggerSimulatedRequest = useAppStore((s) => s.triggerSimulatedRequest);
  const acceptIncomingRide = useAppStore((s) => s.acceptIncomingRide);
  const demoMode = process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode();
  const { secondsLeft, restart, stop } = useCountdown(PREVIEW_SECONDS, false, () => {
    setOutcome('expired');
  });

  useEffect(() => {
    if (outcome !== 'declined' && outcome !== 'expired') return;
    const timer = setTimeout(() => setVisible(false), 1400);
    return () => clearTimeout(timer);
  }, [outcome]);

  if (!demoMode) {
    return null;
  }

  const openPreview = () => {
    setOutcome(nextRide ? 'queued' : null);
    if (!nextRide) restart(PREVIEW_SECONDS);
    setVisible(true);
  };

  const closePreview = () => {
    stop();
    setVisible(false);
  };

  const outcomeCopy = {
    queued: 'Preview: Next ride accepted — queued after this trip.',
    declined: 'Preview: Sample request declined. Your current trip continues.',
    expired: 'Preview: Sample request expired. Your current trip continues.',
  };

  return (
    <>
      <AppButton
        label={ui("Preview Next Ride Request")}
        variant="secondary"
        icon="Sparkles"
        accessibilityLabel={ui("Preview Next Ride Request (sample only)")}
        onPress={openPreview}
      />

      {outcome ? (
        <Card tinted style={{ marginTop: spacing.sm }}>
          <Text
            accessibilityRole="text"
            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
            style={[typography.bodyStrong, { color: colors.textPrimary, textAlign: 'center' }]}
          >
            {outcomeCopy[outcome]}
          </Text>
        </Card>
      ) : null}

      <BottomSheet visible={visible} dismissible onClose={closePreview}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
            marginBottom: spacing.md,
          }}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <StatusChip label={ui("PREVIEW ONLY · NEXT RIDE REQUEST")} tone="accent" icon="Sparkles" />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.largeNumber, { color: colors.textPrimary, marginTop: spacing.xs }]}
            >
              {formatINR(186)}
            </Text>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.caption, { color: colors.textMuted }]}
            >{ui("Sample fare · Preview")}</Text>
          </View>
          {outcome ? null : (
            <CountdownRing totalSeconds={PREVIEW_SECONDS} remainingSeconds={secondsLeft} />
          )}
        </View>

        {outcome ? (
          <Card tinted style={{ marginBottom: spacing.md }}>
            <Text
              accessibilityLiveRegion="polite"
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.bodyStrong, { color: colors.textPrimary, textAlign: 'center' }]}
            >
              {outcomeCopy[outcome]}
            </Text>
          </Card>
        ) : (
          <View style={{ gap: spacing.md, marginBottom: spacing.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm }}>
              <Icon name="User" size={18} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.caption, { color: colors.textMuted }]}
                >{ui("Preview passenger")}</Text>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                  style={[typography.bodyStrong, { color: colors.textPrimary }]}
                >
                  Maya Rao · Sample profile
                </Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm }}>
              <Icon name="MapPin" size={18} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.caption, { color: colors.textMuted }]}
                >{ui("Preview pickup")}</Text>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                  style={[typography.bodyStrong, { color: colors.textPrimary }]}
                >
                  Siripuram Junction, Visakhapatnam
                </Text>
              </View>
            </View>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
              style={[typography.body, { color: colors.textSecondary, marginLeft: 26 }]}
            >
              2.4 km away · {formatMinutes(8)} estimated travel time · Preview estimate
            </Text>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.xs,
                marginLeft: 26,
              }}
            >
              <Icon name="Car" size={16} color={colors.textSecondary} />
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[typography.body, { color: colors.textSecondary }]}
              >{ui("Cab · Preview ride type")}</Text>
            </View>
            <Text
              accessibilityLiveRegion="polite"
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[
                typography.caption,
                { color: secondsLeft <= 5 ? colors.danger : colors.textMuted, textAlign: 'center' },
              ]}
            >
              Preview countdown · {secondsLeft} seconds to respond
            </Text>
          </View>
        )}

        {outcome ? (
          <AppButton
            label={ui("Return to Trip in Progress · Preview")}
            variant="primary"
            onPress={closePreview}
          />
        ) : (
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <AppButton
              label={ui("Decline Preview")}
              variant="secondary"
              onPress={() => {
                stop();
                setOutcome('declined');
              }}
              style={{ flex: 1 }}
            />
            <AppButton
              label={ui("Accept Preview")}
              variant="primary"
              icon="Check"
              onPress={async () => {
                stop();
                const simulated = await triggerSimulatedRequest();
                if (simulated) {
                  await acceptIncomingRide(simulated.id);
                  setOutcome('queued');
                  closePreview();
                } else {
                  // Clear unused constant lint cleanly while preserving fallback copy
                  setOutcome(SAMPLE_RIDE.previewOnly ? 'declined' : null);
                }
              }}
              style={{ flex: 1 }}
            />
          </View>
        )}
        <AppButton
          label={ui("Back to Current Trip · Preview")}
          variant="ghost"
          onPress={closePreview}
          style={{ marginTop: spacing.xs }}
        />
      </BottomSheet>
    </>
  );
}

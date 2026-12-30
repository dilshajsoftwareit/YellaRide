import { useUiText } from '../../i18n/useUiText';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_BODY } from '../../theme';
import { VehiclePhotoAngle } from '../../types';
import { Card } from '../Card';
import { useReducedEffects } from '../glass/GlassBackground';
import { PopIn } from '../ScreenMotion';
import { DocumentPreviewModal } from '../guided/DocumentPreviewModal';
import { Icon } from '../Icon';

interface VehiclePhotoRowCardProps {
  angle: VehiclePhotoAngle;
  label: string;
  uri?: string;
  verified: boolean;
  needsRetake: boolean;
  failureReason?: string;
  disabled?: boolean;
  onCapture: () => void;
  onRemove: () => void;
}

/** Single-layer full-width horizontal card for live vehicle photo capture. */
export function VehiclePhotoRowCard({
  angle,
  label,
  uri,
  verified,
  needsRetake,
  failureReason,
  disabled = false,
  onCapture,
  onRemove,
}: VehiclePhotoRowCardProps) {
  const ui = useUiText();
  const { colors, radii, typography } = useTheme();
  const [previewOpen, setPreviewOpen] = useState(false);
  const reduced = useReducedEffects();
  const [bump] = useState(() => new Animated.Value(1));
  const wasVerified = useRef(verified);

  // A small bounce on the card the moment a photo gets verified.
  useEffect(() => {
    if (verified && !wasVerified.current && !reduced) {
      Animated.sequence([
        Animated.timing(bump, { toValue: 1.04, duration: 140, useNativeDriver: true }),
        Animated.spring(bump, { toValue: 1, friction: 4, useNativeDriver: true }),
      ]).start();
    }
    wasVerified.current = verified;
  }, [verified, reduced, bump]);

  const hasPhoto = Boolean(uri);
  const angleIcon = angle === 'front' || angle === 'back' ? 'CarFront' : 'Car';
  const statusText = verified ? 'Verified' : needsRetake ? 'Needs retake' : 'Not captured';
  const statusColor = verified
    ? colors.online
    : needsRetake
      ? colors.danger
      : colors.textSecondary;

  const btnBg = disabled
    ? colors.disabledBg
    : hasPhoto
      ? colors.inputFill
      : colors.primary;
  const btnBorder = disabled
    ? colors.disabledBorder
    : hasPhoto
      ? colors.inputBorder
      : colors.primary;
  const btnFg = disabled
    ? colors.disabledText
    : hasPhoto
      ? colors.primary
      : colors.onPrimary;

  return (
    <Animated.View style={{ transform: [{ scale: bump }] }}>
    <Card padding={12} style={styles.card}>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={hasPhoto ? `Preview ${label} photo` : `Capture ${label} photo`}
          disabled={disabled}
          onPress={hasPhoto ? () => setPreviewOpen(true) : onCapture}
          style={[
            styles.thumb,
            {
              borderRadius: radii.sm,
              backgroundColor: hasPhoto
                ? verified
                  ? colors.onlineSoft
                  : colors.dangerSoft
                : colors.inputFill,
              borderColor: needsRetake
                ? colors.danger
                : verified
                  ? colors.online
                  : colors.inputBorder,
            },
          ]}
        >
          {uri && !uri.startsWith('camera://') ? (
            <Image source={{ uri }} resizeMode="cover" style={styles.thumbImg} />
          ) : (
            <View style={styles.thumbPlaceholder}>
              <Icon
                name={angleIcon}
                size={34}
                color={hasPhoto ? (verified ? colors.online : colors.danger) : colors.primary}
              />
              {hasPhoto ? (
                <Text
                  maxFontSizeMultiplier={1.2}
                  numberOfLines={1}
                  style={[
                    typography.caption,
                    { color: verified ? colors.online : colors.danger, fontSize: 11 },
                  ]}
                >{ui("Preview")}</Text>
              ) : null}
            </View>
          )}
        </Pressable>

        <View style={styles.middle}>
          <Text
            maxFontSizeMultiplier={1.35}
            numberOfLines={1}
            style={[typography.subtitle, { color: colors.textPrimary, fontSize: 16, lineHeight: 22 }]}
          >
            {label}
          </Text>
          <View style={styles.statusRow}>
            {verified ? (
              <PopIn key="verified" delay={0}>
                <Icon name="CheckCircle2" size={14} color={colors.online} />
              </PopIn>
            ) : null}
            <Text
              maxFontSizeMultiplier={1.35}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={[typography.caption, { color: statusColor, flexShrink: 1 }]}
            >
              {statusText}
            </Text>
          </View>
          {hasPhoto ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Remove ${label} photo`}
              disabled={disabled}
              hitSlop={10}
              onPress={onRemove}
              style={styles.removeBtn}
            >
              <Text
                maxFontSizeMultiplier={1.25}
                numberOfLines={1}
                style={[typography.caption, { color: colors.danger }]}
              >{ui("Remove")}</Text>
            </Pressable>
          ) : null}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={hasPhoto ? `Retake ${label} photo` : `Capture ${label} photo`}
          disabled={disabled}
          hitSlop={4}
          onPress={onCapture}
          style={({ pressed }) => [
            styles.cameraBtn,
            {
              backgroundColor: pressed && !disabled ? colors.primarySoft : btnBg,
              borderColor: btnBorder,
              borderRadius: radii.sm,
            },
          ]}
        >
          <Icon name="Camera" size={16} color={btnFg} />
          <Text
            maxFontSizeMultiplier={1.25}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.82}
            style={[typography.caption, { color: btnFg, fontWeight: '600', fontSize: 13 }]}
          >
            {hasPhoto ? 'Retake' : 'Capture'}
          </Text>
        </Pressable>
      </View>

      {failureReason ? (
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[typography.caption, { color: colors.danger, marginTop: 8 }]}
        >
          {failureReason}
        </Text>
      ) : null}

      <DocumentPreviewModal
        uri={previewOpen ? uri : undefined}
        title={`${label} vehicle photo`}
        onClose={() => setPreviewOpen(false)}
        onReplace={() => {
          setPreviewOpen(false);
          onCapture();
        }}
        onDelete={() => {
          setPreviewOpen(false);
          onRemove();
        }}
        declineLabel={ui("Decline")}
      />
    </Card>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 120,
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  thumb: {
    width: 96,
    height: 96,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  thumbImg: {
    width: 96,
    height: 96,
  },
  thumbPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 4,
  },
  middle: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    gap: 4,
  },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  removeBtn: {
    alignSelf: 'flex-start',
    minHeight: 28,
    justifyContent: 'center',
  },
  cameraBtn: {
    minHeight: 48,
    paddingHorizontal: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    flexShrink: 0,
  },
});

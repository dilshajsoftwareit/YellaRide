import { useUiText } from '../../i18n/useUiText';
import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Share, StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import { isDemoMode } from '../../config/policy';
import { useTheme } from '../../hooks/useTheme';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { formatINR } from '../../utils/format';
import { buildUpiPaymentUri, generateQrMatrix } from '../../utils/qrGenerator';
import { AppButton } from '../AppButton';
import { useReducedEffects } from '../glass/GlassBackground';
import { GlassCard } from '../GlassCard';
import { Icon } from '../Icon';
import { IconButton } from '../IconButton';
import { StatusChip } from '../StatusChip';

interface UpiQrCardProps {
  amount?: number;
  reference: string;
  vpa?: string;
  payeeName?: string;
  upiUriOverride?: string;
  paid?: boolean;
  onSimulatePaid?: () => void;
  title?: string;
  subtitle?: string;
}

/** Shared UPI QR payment card used in Collect & Confirm Payment and Wallet Receive QR. */
export function UpiQrCard({
  amount,
  reference,
  vpa = '',
  payeeName = 'Driver Partner',
  upiUriOverride,
  paid = false,
  onSimulatePaid,
  title,
  subtitle,
}: UpiQrCardProps) {
  const ui = useUiText();
  const { colors, layout, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const showToast = useAppStore((s) => s.showToast);
  const reduced = useReducedEffects();
  const [pulseAnim] = useState(() => new Animated.Value(1));
  const resolvedTitle = title ?? t('wallet.qr.defaultTitle');

  const cleanAmount = typeof amount === 'number' && amount > 0 ? amount.toFixed(2).replace(/\.00$/, '') : undefined;

  const upiUri = useMemo(() => {
    if (upiUriOverride) return upiUriOverride;
    return buildUpiPaymentUri({
      pa: vpa,
      am: cleanAmount,
      tn: reference,
      pn: payeeName,
      cu: 'INR',
    });
  }, [cleanAmount, payeeName, reference, upiUriOverride, vpa]);

  const matrix = useMemo(() => generateQrMatrix(upiUri), [upiUri]);
  const qrSize = 224;
  const moduleCount = matrix.length;

  useEffect(() => {
    if (paid || reduced) {
      pulseAnim.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 0.65, duration: 900, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [paid, pulseAnim, reduced]);

  const handleCopyVpa = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(vpa).catch(() => undefined);
    }
    showToast(t('wallet.qr.copiedToast', { vpa }), 'success');
  };

  const handleShareQr = async () => {
    const text = cleanAmount
      ? `Pay ${formatINR(Number(cleanAmount))} to ${payeeName} via UPI (${vpa})\n${upiUri}`
      : `Pay ${payeeName} via UPI (${vpa})\n${upiUri}`;
    try {
      await Share.share({ message: text, title: t('wallet.qr.shareQr') });
    } catch {
      showToast(t('wallet.qr.shareCancelled'), 'info');
    }
  };

  return (
    <GlassCard hero style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg }}>
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.title, { color: colors.textPrimary }]}>
        {resolvedTitle}
      </Text>

      {cleanAmount ? (
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.largeNumber, { color: colors.textPrimary, textAlign: 'center' }]}
        >
          {formatINR(Number(cleanAmount))}
        </Text>
      ) : null}

      {subtitle ? (
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[typography.caption, { color: colors.textSecondary, textAlign: 'center' }]}
        >
          {subtitle}
        </Text>
      ) : null}

      {/* Pure opaque white rounded tile with generous quiet zone and no glass/blur over QR modules */}
      <View
        accessible
        accessibilityLabel={t('wallet.qr.accessibilityQr', { vpa })}
        style={[
          styles.qrWhiteBox,
          {
            backgroundColor: colors.qrBackground,
            borderRadius: radii.lg,
            borderColor: colors.borderStrong,
          },
        ]}
      >
        <Svg width={qrSize} height={qrSize} viewBox={`0 0 ${moduleCount} ${moduleCount}`}>
          <Rect x={0} y={0} width={moduleCount} height={moduleCount} fill={colors.qrBackground} />
          {matrix.map((row, r) =>
            row.map((dark, c) =>
              dark ? (
                <Rect
                  key={`${r}-${c}`}
                  x={c}
                  y={r}
                  width={1}
                  height={1}
                  fill={colors.qrForeground}
                />
              ) : null,
            ),
          )}
        </Svg>
      </View>

      {/* UPI ID + Copy + Share row */}
      <View
        style={[
          styles.vpaBar,
          {
            backgroundColor: colors.inputFill,
            borderColor: colors.border,
            borderRadius: radii.sm,
          },
        ]}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.textMuted }]}>
            UPI ID
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            numberOfLines={1}
            ellipsizeMode="middle"
            style={[typography.bodyStrong, { color: colors.textPrimary }]}
          >
            {vpa}
          </Text>
        </View>
        <IconButton
          icon="Copy"
          variant="tinted"
          accessibilityLabel={t('wallet.qr.copyUpi')}
          onPress={handleCopyVpa}
        />
        <IconButton
          icon="Share2"
          variant="surface"
          accessibilityLabel={t('wallet.qr.shareQr')}
          onPress={() => void handleShareQr()}
        />
      </View>

      <Animated.View style={{ opacity: paid ? 1 : pulseAnim }}>
        <StatusChip
          label={paid ? t('wallet.qr.paymentReceived') : t('wallet.qr.waitingPayment')}
          tone={paid ? 'online' : 'warning'}
          icon={paid ? 'CheckCircle2' : 'Clock'}
        />
      </Animated.View>

      {!paid && onSimulatePaid && process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode() ? (
        <AppButton
          label={ui("Simulate payment received")}
          variant="secondary"
          icon="Sparkles"
          onPress={onSimulatePaid}
          style={{ width: '100%', minHeight: layout.hitTargetMin }}
        />
      ) : paid ? (
        <View style={styles.paidNoteRow}>
          <Icon name="BadgeCheck" size={16} color={colors.online} />
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.caption, { color: colors.online, fontWeight: '700' }]}>
            UPI settlement verified for {reference}
          </Text>
        </View>
      ) : null}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  qrWhiteBox: {
    padding: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vpaBar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    overflow: 'hidden',
  },
  paidNoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
});

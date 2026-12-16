import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppButton, IconButton } from '..';
import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';
import { StepIndicator } from '../StepIndicator';

export function StepHeader({
  title,
  subtitle,
  step,
  total,
  onBack,
  labels,
  right,
  stepCaption,
  showStepper = true,
}: {
  title: string;
  subtitle?: string;
  step: number;
  total: number;
  onBack?: () => void;
  labels?: string[];
  right?: React.ReactNode;
  stepCaption?: string;
  showStepper?: boolean;
}) {
  const { colors, layout, spacing, typography } = useTheme();
  const displayStep = Math.min(Math.max(step, 1), total);
  const labelText =
    stepCaption ??
    `Step ${displayStep} of ${total}${labels?.[displayStep - 1] ? ` · ${labels[displayStep - 1]}` : ''}`;

  return (
    <View
      style={{
        paddingHorizontal: layout.screenPadding,
        paddingTop: spacing.xs,
        paddingBottom: spacing.sm,
      }}
    >
      {showStepper && total > 0 ? (
        <>
          <View style={styles.topRow}>
            <View style={styles.sideSlot}>
              {onBack ? (
                <IconButton icon="ArrowLeft" accessibilityLabel="Previous step" onPress={onBack} />
              ) : null}
            </View>
            <View style={styles.centerSlot}>
              <StepIndicator step={step} total={total} />
            </View>
            <View style={[styles.sideSlot, styles.rightSlot]}>{right ?? null}</View>
          </View>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[
              typography.caption,
              {
                color: colors.textSecondary,
                textAlign: 'center',
                marginTop: 6,
              },
            ]}
          >
            {labelText}
          </Text>
        </>
      ) : onBack || right ? (
        <View style={[styles.topRow, { justifyContent: 'space-between' }]}>
          <View style={styles.sideSlot}>
            {onBack ? (
              <IconButton icon="ArrowLeft" accessibilityLabel="Previous step" onPress={onBack} />
            ) : null}
          </View>
          <View style={styles.rightAuto}>{right ?? null}</View>
        </View>
      ) : null}

      <Text
        accessibilityRole="header"
        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
        style={[
          typography.display,
          {
            color: colors.textPrimary,
            fontSize: 22,
            lineHeight: 28,
            fontWeight: '600',
            textAlign: 'left',
            marginTop: showStepper && total > 0 ? spacing.sm : spacing.xs,
          },
        ]}
      >
        {title}
      </Text>

      {subtitle ? (
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[
            typography.body,
            {
              color: colors.textSecondary,
              textAlign: 'left',
              marginTop: 4,
            },
          ]}
        >
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

export function StepWizard({
  children,
  onNext,
  onBack,
  label = 'Continue',
  disabled = false,
  loading = false,
}: React.PropsWithChildren<{
  onNext: () => void;
  onBack?: () => void;
  label?: string;
  disabled?: boolean;
  loading?: boolean;
}>) {
  return (
    <View style={{ gap: 16 }}>
      {children}
      <AppButton label={label} onPress={onNext} disabled={disabled} loading={loading} />
      {onBack ? <AppButton label="Back" variant="ghost" onPress={onBack} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
  },
  sideSlot: {
    width: 48,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  rightSlot: {
    alignItems: 'flex-end',
  },
  rightAuto: {
    minWidth: 48,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  centerSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

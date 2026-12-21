import { useUiText } from '../../i18n/useUiText';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { AppButton, Icon } from '..';
import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';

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
  const ui = useUiText();
  const { layout, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const displayStep = Math.min(Math.max(step, 1), total);
  const labelText =
    stepCaption ??
    `${t('auth.stepOf', { step: displayStep, total })}${labels?.[displayStep - 1] ? ` · ${ui(labels[displayStep - 1])}` : ''}`;

  return (
    <View style={{ backgroundColor: '#083D91', paddingHorizontal: layout.screenPadding, paddingTop: 8, paddingBottom: 18, borderBottomWidth: 3, borderBottomColor: '#FFC928' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
        {onBack ? <Pressable accessibilityRole="button" accessibilityLabel={ui("Previous step")} onPress={onBack} style={{ width: 44, height: 44, justifyContent: 'center' }}><Icon name="ArrowLeft" color="#FFFFFF" size={25} /></Pressable> : <View style={{ width: 44 }} />}
        <Text style={{ color: '#FFFFFF', fontWeight: '900', fontStyle: 'italic', fontSize: 21 }}>Yella<Text style={{ color: '#FFC928' }}>Ride</Text></Text>
        <View style={{ minWidth: 44, alignItems: 'flex-end' }}>{right}</View>
      </View>
      <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.display, { color: '#FFFFFF', fontSize: 24, lineHeight: 30, fontWeight: '700', marginTop: spacing.xs }]}>{title}</Text>
      {subtitle ? <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.body, { color: '#DCE8F6', marginTop: 5 }]}>{subtitle}</Text> : null}
      {showStepper && total > 0 ? <View style={{ marginTop: 14, gap: 8 }}>
        <View style={{ flexDirection: 'row', gap: 5 }}>{Array.from({ length: total }, (_, i) => <View key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i < displayStep ? '#FFC928' : '#526C8C' }} />)}</View>
        <Text style={[typography.caption, { color: '#DCE8F6' }]}>{labelText}</Text>
      </View> : null}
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
  const ui = useUiText();
  return (
    <View style={{ gap: 16 }}>
      {children}
      <AppButton label={label} onPress={onNext} disabled={disabled} loading={loading} />
      {onBack ? <AppButton label={ui("Back")} variant="ghost" onPress={onBack} /> : null}
    </View>
  );
}

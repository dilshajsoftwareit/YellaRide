import React from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../theme';
import { Icon, IconName } from './Icon';

interface TextFieldProps extends TextInputProps {
  label: string;
  error?: string;
  prefixText?: string;
  leftIcon?: IconName;
  trailing?: React.ReactNode;
  helperText?: string;
}

export function TextField({
  label,
  error,
  prefixText,
  leftIcon,
  trailing,
  helperText,
  style,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const [focused, setFocused] = React.useState(false);
  const { colors, radii, spacing, typography } = useTheme();

  return (
    <View style={{ marginBottom: spacing.sm }}>
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
        style={[
          typography.label,
          { color: colors.textPrimary, marginBottom: 6 },
        ]}
      >
        {label}
      </Text>
      <View
        style={[
          styles.inputWrap,
          {
            backgroundColor: colors.inputFill,
            borderColor: error ? colors.danger : focused ? colors.primary : colors.inputBorder,
            borderWidth: focused || error ? 2 : 1,
            borderRadius: radii.sm,
            paddingHorizontal: spacing.md,
            gap: spacing.xs,
          },
        ]}
      >
        {leftIcon ? (
          <Icon name={leftIcon} size={20} color={focused ? colors.primary : colors.textSecondary} />
        ) : null}
        {prefixText ? (
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.bodyStrong, { color: colors.textPrimary }]}
          >
            {prefixText}
          </Text>
        ) : null}
        <TextInput
          disableFullscreenUI
          accessibilityLabel={label}
          placeholderTextColor={colors.textMuted}
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[styles.input, typography.body, { color: colors.textPrimary }, style]}
          {...rest}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
        />
        {trailing}
      </View>
      {error ? (
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[typography.caption, { color: colors.danger, marginTop: 4 }]}
        >
          {error}
        </Text>
      ) : helperText ? (
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[typography.caption, { color: colors.textSecondary, marginTop: 4 }]}
        >
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  inputWrap: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    paddingVertical: 12,
  },
});

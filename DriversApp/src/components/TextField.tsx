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
  helperText?: string;
}

export function TextField({
  label,
  error,
  prefixText,
  leftIcon,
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
        style={[typography.caption, { color: colors.textSecondary, marginBottom: 6 }]}
      >
        {label}
      </Text>
      <View
        style={[
          styles.inputWrap,
          {
            backgroundColor: focused ? colors.glassFallback : colors.glassTile,
            borderColor: error
              ? colors.danger
              : focused
                ? colors.primary
                : colors.glassBorder,
            borderWidth: focused || error ? 1.5 : 1,
            shadowColor: error ? colors.danger : colors.primary,
            shadowOpacity: focused || error ? 0.14 : 0.05,
            shadowRadius: focused ? 14 : 8,
            shadowOffset: { width: 0, height: 4 },
            borderRadius: radii.lg,
            paddingHorizontal: spacing.md,
            gap: spacing.xs,
          },
        ]}
      >
        {leftIcon ? <Icon name={leftIcon} size={20} color={focused ? colors.primary : colors.textMuted} /> : null}
        {prefixText ? (
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.bodyStrong, { color: colors.textPrimary }]}
          >
            {prefixText}
          </Text>
        ) : null}
        <TextInput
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
          style={[typography.caption, { color: colors.textMuted, marginTop: 4 }]}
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

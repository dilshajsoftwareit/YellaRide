import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../theme';
import { GlassPressable as Pressable } from './glass/GlassPressable';

export interface OTPInputHandle {
  focus: () => void;
  clear: () => void;
}

interface OTPInputProps {
  value: string;
  onChange: (code: string) => void;
  length?: number;
  error?: string;
  disabled?: boolean;
  accessibilityLabel?: string;
}

export const OTPInput = forwardRef<OTPInputHandle, OTPInputProps>(function OTPInput(
  {
    value,
    onChange,
    length = 6,
    error,
    disabled = false,
    accessibilityLabel = 'One time password input',
  },
  ref,
) {
  const { colors, radii, spacing, typography } = useTheme();
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const digits = value.replace(/\D/g, '').slice(0, length);

  useImperativeHandle(
    ref,
    () => ({
      focus: () => {
        inputRef.current?.focus();
      },
      clear: () => {
        onChange('');
        inputRef.current?.clear();
        inputRef.current?.focus();
      },
    }),
    [onChange],
  );

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        disabled={disabled}
        onPress={() => inputRef.current?.focus()}
        style={[styles.boxRow, { gap: length > 4 ? spacing.xs : spacing.sm }]}
      >
        {Array.from({ length }).map((_, index) => {
          const char = digits[index] ?? '';
          const isActive = index === Math.min(digits.length, length - 1);
          return (
            <View
              key={index}
              style={[
                styles.box,
                {
                  borderRadius: radii.lg,
                  borderWidth: isActive || error ? 1.5 : 1,
                  borderColor: error
                    ? colors.danger
                    : isActive || char
                      ? colors.primary
                      : colors.glassBorder,
                  backgroundColor: char ? colors.primarySoft : colors.glassTile,
                  shadowColor: error ? colors.danger : colors.primary,
                  shadowOpacity: isActive || error ? 0.16 : 0.05,
                  shadowRadius: 10,
                  shadowOffset: { width: 0, height: 4 },
                },
              ]}
            >
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}
              >
                {char}
              </Text>
            </View>
          );
        })}
      </Pressable>

      <TextInput
        ref={inputRef}
        value={digits}
        editable={!disabled}
        onChangeText={(txt) => onChange(txt.replace(/\D/g, '').slice(0, length))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        importantForAutofill="yes"
        maxLength={length}
        caretHidden
        style={styles.hiddenInput}
        accessibilityLabel={accessibilityLabel}
      />

      {error ? (
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[
            typography.caption,
            { color: colors.danger, marginTop: spacing.xs, textAlign: 'center' },
          ]}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
  },
  boxRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    width: '100%',
  },
  box: {
    flex: 1,
    maxWidth: 52,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hiddenInput: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
  },
});

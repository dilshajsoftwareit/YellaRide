import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../theme';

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
  focusRequest?: number;
  onInputFocus?: () => void;
}

export const OTPInput = forwardRef<OTPInputHandle, OTPInputProps>(function OTPInput(
  {
    value,
    onChange,
    length = 6,
    error,
    disabled = false,
    accessibilityLabel = 'One time password input',
    focusRequest = 0,
    onInputFocus,
  },
  ref,
) {
  const { colors, radii, spacing, typography } = useTheme();
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = React.useState(false);
  const digits = value.replace(/\D/g, '').slice(0, length);

  const focusFrame = useRef<number | null>(null);
  const handledRequest = useRef(0);
  const focusInput = useCallback(() => {
    if (disabled) return;
    if (focusFrame.current !== null) cancelAnimationFrame(focusFrame.current);
    // Android Back can hide the IME without releasing native TextInput focus.
    // A fresh focus transition reliably asks Android to open the keyboard again.
    if (inputRef.current?.isFocused() && !Keyboard.isVisible()) inputRef.current.blur();
    focusFrame.current = requestAnimationFrame(() => {
      focusFrame.current = null;
      inputRef.current?.focus();
    });
  }, [disabled]);

  useEffect(() => {
    if (!disabled && focusRequest > handledRequest.current) {
      handledRequest.current = focusRequest;
      focusInput();
    }
  }, [disabled, focusRequest, focusInput]);
  useEffect(() => () => {
    if (focusFrame.current !== null) cancelAnimationFrame(focusFrame.current);
  }, [disabled]);

  useImperativeHandle(ref, () => ({
    focus: focusInput,
    clear: () => {
      onChange('');
      inputRef.current?.clear();
      focusInput();
    },
  }), [focusInput, onChange]);

  return (
    <View style={styles.container}>
      <View style={styles.inputArea}>
      <Pressable
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        disabled={disabled}
        onPress={focusInput}
        style={[styles.boxRow, { gap: length > 4 ? spacing.xs : spacing.sm }]}
      >
        {Array.from({ length }).map((_, index) => {
          const char = digits[index] ?? '';
          const isActive = index === Math.min(digits.length, length - 1);
          const showFocused = (focused && isActive) || Boolean(error);
          return (
            <View
              key={index}
              style={[
                styles.box,
                {
                  borderRadius: radii.sm,
                  borderWidth: showFocused ? 2 : 1,
                  borderColor: error
                    ? colors.danger
                    : isActive || char
                      ? colors.primary
                      : colors.inputBorder,
                  backgroundColor: char ? colors.primarySoft : colors.inputFill,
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

      {/* Hide the entire native view, not only its text colour. Some Android
          native inputs render transparent glyph colours as the default colour.
          The pressable boxes also provide a focus target on platforms where a
          fully transparent input does not receive touches. */}
      <View pointerEvents="box-none" style={styles.hiddenInputLayer}>
      <TextInput
        disableFullscreenUI
        ref={inputRef}
        value={digits}
        editable={!disabled}
        onPressIn={() => { if (inputRef.current?.isFocused() && !Keyboard.isVisible()) focusInput(); }}
        showSoftInputOnFocus
        onFocus={() => { setFocused(true); onInputFocus?.(); }}
        onBlur={() => setFocused(false)}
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
      </View>
      </View>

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
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputArea: { width: '100%', position: 'relative' },
  hiddenInputLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    opacity: 0,
  },
  hiddenInput: {
    ...StyleSheet.absoluteFill,
    color: 'transparent',
    backgroundColor: 'transparent',
    padding: 0,
    fontSize: 18,
  },
});

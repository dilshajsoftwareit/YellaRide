import { useUiText } from '../i18n/useUiText';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../theme';
import { BottomSheet } from './BottomSheet';
import { Icon } from './Icon';

interface Country {
  name: string;
  dial: string;
  flag: string;
  /** Driver accounts can only be created for supported countries today. */
  supported: boolean;
}

/** Add a country here (and set supported: true) once the OTP backend accepts its numbers. */
const COUNTRIES: Country[] = [
  { name: 'India', dial: '+91', flag: '🇮🇳', supported: true },
  { name: 'United Arab Emirates', dial: '+971', flag: '🇦🇪', supported: false },
  { name: 'Saudi Arabia', dial: '+966', flag: '🇸🇦', supported: false },
  { name: 'Nepal', dial: '+977', flag: '🇳🇵', supported: false },
  { name: 'Bangladesh', dial: '+880', flag: '🇧🇩', supported: false },
  { name: 'Sri Lanka', dial: '+94', flag: '🇱🇰', supported: false },
  { name: 'Singapore', dial: '+65', flag: '🇸🇬', supported: false },
  { name: 'United Kingdom', dial: '+44', flag: '🇬🇧', supported: false },
  { name: 'United States', dial: '+1', flag: '🇺🇸', supported: false },
];

interface PhoneFieldProps extends TextInputProps {
  label: string;
  error?: string;
  helperText?: string;
}

/** Mobile number field with a tappable country-code chip that opens a country list. */
export function PhoneField({ label, error, helperText, style, onFocus, onBlur, ...rest }: PhoneFieldProps) {
  const ui = useUiText();
  const { colors, radii, spacing, typography } = useTheme();
  const [focused, setFocused] = useState(false);
  const [open, setOpen] = useState(false);
  const [country, setCountry] = useState<Country>(COUNTRIES[0]);

  return (
    <View style={{ marginBottom: spacing.sm }}>
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
        style={[typography.label, { color: colors.textPrimary, marginBottom: 6 }]}
      >
        {label}
      </Text>
      <View
        style={[
          styles.wrap,
          {
            backgroundColor: colors.inputFill,
            borderColor: error ? colors.danger : focused ? colors.primary : colors.inputBorder,
            borderWidth: focused || error ? 2 : 1,
            borderRadius: radii.sm,
            paddingRight: spacing.md,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Country code ${country.dial}. Tap to change`}
          onPress={() => setOpen(true)}
          style={[styles.chip, { borderRightColor: colors.inputBorder }]}
        >
          <Text style={styles.flag}>{country.flag}</Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[typography.bodyStrong, { color: colors.textPrimary }]}
          >
            {country.dial}
          </Text>
          <Icon name="ChevronDown" size={16} color={colors.textSecondary} />
        </Pressable>
        <TextInput
          disableFullscreenUI
          accessibilityLabel={label}
          keyboardType="phone-pad"
          placeholderTextColor={colors.textMuted}
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[styles.input, typography.body, { color: colors.textPrimary }, style]}
          {...rest}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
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
          style={[typography.caption, { color: colors.textSecondary, marginTop: 4 }]}
        >
          {helperText}
        </Text>
      ) : null}

      <BottomSheet visible={open} onClose={() => setOpen(false)}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
          style={[typography.title, { color: colors.textPrimary, marginBottom: spacing.sm }]}
        >{ui("Select country")}</Text>
        {COUNTRIES.map((c) => {
          const selected = c.dial === country.dial;
          return (
            <Pressable
              key={c.dial}
              disabled={!c.supported}
              accessibilityRole="button"
              accessibilityState={{ selected, disabled: !c.supported }}
              onPress={() => {
                setCountry(c);
                setOpen(false);
              }}
              style={[
                styles.option,
                {
                  borderBottomColor: colors.border,
                  backgroundColor: selected ? colors.primarySoft : 'transparent',
                  opacity: c.supported ? 1 : 0.5,
                },
              ]}
            >
              <Text style={styles.flagBig}>{c.flag}</Text>
              <View style={{ flex: 1 }}>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.bodyStrong, { color: colors.textPrimary }]}
                >
                  {c.name}
                </Text>
                {!c.supported ? (
                  <Text style={[typography.caption, { color: colors.textSecondary }]}>{ui("Coming soon")}</Text>
                ) : null}
              </View>
              <Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>{c.dial}</Text>
              {selected ? <Icon name="Check" size={18} color={colors.primary} /> : null}
            </Pressable>
          );
        })}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { minHeight: 52, flexDirection: 'row', alignItems: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    alignSelf: 'stretch',
    borderRightWidth: 1,
    marginRight: 10,
  },
  flag: { fontSize: 18 },
  flagBig: { fontSize: 24 },
  input: { flex: 1, paddingVertical: 12 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
  },
});
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { Icon } from '../Icon';
import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';

export function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  const { colors, radii, spacing, typography } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ marginBottom: spacing.sm }}>
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
        style={[typography.label, { color: colors.textPrimary, marginBottom: 6 }]}
      >
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label + ': ' + (value || 'Select')}
        onPress={() => setOpen(true)}
        style={{
          minHeight: 52,
          borderWidth: open ? 2 : 1,
          borderColor: open ? colors.primary : colors.inputBorder,
          borderRadius: radii.sm,
          paddingHorizontal: spacing.md,
          paddingVertical: 12,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.xs,
          backgroundColor: colors.inputFill,
        }}
      >
        <Icon name="MapPin" size={18} color={open ? colors.primary : colors.textSecondary} />
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[
            typography.body,
            { color: value ? colors.textPrimary : colors.textMuted, flex: 1 },
          ]}
        >
          {value || 'Select ' + label.toLowerCase()}
        </Text>
        <Icon name="ChevronDown" size={18} color={colors.primary} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View
          style={{
            flex: 1,
            justifyContent: 'center',
            padding: 24,
            backgroundColor: colors.overlay,
          }}
        >
          <View
            accessibilityViewIsModal
            style={{
              maxHeight: '75%',
              borderRadius: radii.lg,
              borderWidth: 1,
              borderColor: colors.border,
              padding: 20,
              backgroundColor: colors.surface,
            }}
          >
            <Pressable
              accessibilityRole="button"
              onPress={() => setOpen(false)}
              style={{ minHeight: 48, justifyContent: 'center' }}
            >
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.title, { color: colors.primary }]}
              >
                {label} · Close
              </Text>
            </Pressable>
            <ScrollView>
              {options.map((option) => {
                const selected = option === value;
                return (
                  <Pressable
                    key={option}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      onChange(option);
                      setOpen(false);
                    }}
                    style={{
                      minHeight: 48,
                      justifyContent: 'center',
                      padding: 12,
                      borderRadius: radii.xs,
                      backgroundColor: selected ? colors.primarySoft : colors.surface,
                    }}
                  >
                    <Text
                      maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                      style={[
                        selected ? typography.bodyStrong : typography.body,
                        { color: selected ? colors.primary : colors.textPrimary },
                      ]}
                    >
                      {option}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

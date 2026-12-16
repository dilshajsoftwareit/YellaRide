import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { Icon } from '../Icon';
import { useTheme } from '../../hooks/useTheme';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';

export function validDate(value: string) {
  const d = new Date(value + 'T12:00:00Z');
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !isNaN(d.getTime()) &&
    d.toISOString().slice(0, 10) === value
  );
}

export function DateInput({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
}) {
  const { colors, radii, spacing, typography } = useTheme();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(new Date());
  const [view, setView] = useState<'days' | 'months' | 'years'>('days');
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const offset = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
  const choose = (day: number) => {
    onChange(
      [
        month.getFullYear(),
        String(month.getMonth() + 1).padStart(2, '0'),
        String(day).padStart(2, '0'),
      ].join('-'),
    );
    setOpen(false);
  };
  const button = (text: string, action: () => void) => (
    <Pressable
      accessibilityRole="button"
      onPress={action}
      style={{ minHeight: 48, paddingHorizontal: 10, justifyContent: 'center' }}
    >
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
        style={[typography.bodyStrong, { color: colors.primary }]}
      >
        {text}
      </Text>
    </Pressable>
  );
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
        accessibilityLabel={label + ': ' + (value || 'Select date')}
        onPress={() => {
          setMonth(validDate(value) ? new Date(value + 'T12:00:00') : new Date());
          setView('days');
          setOpen(true);
        }}
        style={{
          borderWidth: open || error ? 2 : 1,
          borderColor: error ? colors.danger : open ? colors.primary : colors.inputBorder,
          borderRadius: radii.sm,
          paddingHorizontal: spacing.md,
          paddingVertical: 12,
          minHeight: 52,
          flexDirection: 'row',
          gap: spacing.xs,
          alignItems: 'center',
          backgroundColor: colors.inputFill,
        }}
      >
        <Icon name="Calendar" size={20} color={open ? colors.primary : colors.textSecondary} />
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[
            typography.body,
            { color: value ? colors.textPrimary : colors.textMuted, flex: 1 },
          ]}
        >
          {value || 'Select date'}
        </Text>
      </Pressable>
      {error ? (
        <Text
          accessibilityRole="alert"
          maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
          style={[typography.caption, { color: colors.danger, marginTop: 4 }]}
        >
          {error}
        </Text>
      ) : null}
      <Modal transparent visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>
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
              width: '100%',
              maxWidth: 400,
              alignSelf: 'center',
              borderRadius: radii.lg,
              borderWidth: 1,
              borderColor: colors.border,
              padding: 16,
              backgroundColor: colors.surface,
            }}
          >
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.title, { color: colors.textPrimary }]}
            >
              {label}
            </Text>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              {button('‹', () => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1)))}
              {button(month.toLocaleString('en-IN', { month: 'long' }), () => setView('months'))}
              {button(String(month.getFullYear()), () => setView('years'))}
              {button('›', () => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1)))}
            </View>
            {view === 'years' ? (
              <ScrollView
                style={{ height: 290 }}
                contentOffset={{ x: 0, y: Math.max(0, month.getFullYear() - 1900 - 2) * 48 }}
              >
                {Array.from(
                  { length: new Date().getFullYear() + 31 - 1900 },
                  (_, i) => 1900 + i,
                ).map((year) => (
                  <View key={year}>
                    {button(String(year), () => {
                      setMonth(new Date(year, month.getMonth(), 1));
                      setView('months');
                    })}
                  </View>
                ))}
              </ScrollView>
            ) : view === 'months' ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {Array.from({ length: 12 }, (_, i) => (
                  <View key={i} style={{ width: '33.33%' }}>
                    {button(
                      new Date(2000, i, 1).toLocaleString('en-IN', { month: 'short' }),
                      () => {
                        setMonth(new Date(month.getFullYear(), i, 1));
                        setView('days');
                      },
                    )}
                  </View>
                ))}
              </View>
            ) : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                  <Text
                    key={d}
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    style={[
                      typography.caption,
                      {
                        width: '14.28%',
                        textAlign: 'center',
                        color: colors.textSecondary,
                        paddingVertical: 8,
                      },
                    ]}
                  >
                    {d}
                  </Text>
                ))}
                {Array.from({ length: offset }, (_, i) => (
                  <View key={'blank' + i} style={{ width: '14.28%' }} />
                ))}
                {Array.from({ length: days }, (_, i) => (
                  <Pressable
                    key={i}
                    accessibilityRole="button"
                    accessibilityLabel={
                      String(i + 1) +
                      ' ' +
                      month.toLocaleString('en-IN', { month: 'long', year: 'numeric' })
                    }
                    onPress={() => choose(i + 1)}
                    style={{
                      width: '14.28%',
                      minHeight: 48,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text
                      maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                      style={[typography.body, { color: colors.textPrimary }]}
                    >
                      {i + 1}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
            {button('Cancel', () => setOpen(false))}
          </View>
        </View>
      </Modal>
    </View>
  );
}

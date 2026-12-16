import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../theme';
import { Icon } from './Icon';

export function StepIndicator({ step, total }: { step: number; total: number }) {
  const { colors, typography } = useTheme();
  return (
    <View
      style={styles.track}
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: total, now: Math.min(step, total) }}
    >
      {Array.from({ length: total }, (_, index) => {
        const completed = index + 1 < step;
        const current = index + 1 === step;
        return (
          <React.Fragment key={index}>
            {index > 0 && (
              <View
                style={[
                  styles.line,
                  { backgroundColor: index < step ? colors.primary : colors.border },
                ]}
              />
            )}
            <View
              style={[
                styles.node,
                {
                  backgroundColor:
                    completed || current ? colors.primary : colors.powderAccent,
                  borderColor:
                    completed || current ? colors.primary : colors.inputBorder,
                },
              ]}
            >
              {completed ? (
                <Icon name="Check" size={14} color={colors.onPrimary} strokeWidth={2.2} />
              ) : (
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[
                    typography.caption,
                    {
                      color: current ? colors.onPrimary : colors.textPrimary,
                      fontWeight: '600',
                    },
                  ]}
                >
                  {index + 1}
                </Text>
              )}
            </View>
          </React.Fragment>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    maxWidth: 216,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  node: {
    minWidth: 28,
    minHeight: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  line: { flex: 1, height: 1.5 },
});

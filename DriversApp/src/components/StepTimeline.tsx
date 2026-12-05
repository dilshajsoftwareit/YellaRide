import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../theme';

export interface TimelineStep {
  label: string;
  detail?: string;
  time?: string;
  state: 'done' | 'active' | 'pending' | 'danger';
}

interface StepTimelineProps {
  steps: TimelineStep[];
}

export function StepTimeline({ steps }: StepTimelineProps) {
  const { colors, spacing, typography } = useTheme();

  return (
    <View>
      {steps.map((step, idx) => {
        const isLast = idx === steps.length - 1;
        const dotColor =
          step.state === 'done'
            ? colors.primary
            : step.state === 'active'
              ? colors.accent
              : step.state === 'danger'
                ? colors.danger
                : colors.borderStrong;

        return (
          <View key={`${step.label}-${idx}`} style={styles.row}>
            <View style={styles.railCol}>
              <View
                style={[
                  styles.dot,
                  {
                    backgroundColor: dotColor,
                    borderColor: step.state === 'active' ? colors.accentSoft : colors.surface,
                    borderWidth: step.state === 'active' ? 4 : 2,
                  },
                ]}
              />
              {!isLast ? (
                <View style={[styles.line, { backgroundColor: colors.borderStrong }]} />
              ) : null}
            </View>
            <View style={[styles.body, { paddingBottom: isLast ? 0 : spacing.sm }]}>
              <View style={styles.topLine}>
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                  style={[typography.bodyStrong, { color: colors.textPrimary, flex: 1 }]}
                >
                  {step.label}
                </Text>
                {step.time ? (
                  <Text
                    maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                    style={[typography.caption, { color: colors.textMuted }]}
                  >
                    {step.time}
                  </Text>
                ) : null}
              </View>
              {step.detail ? (
                <Text
                  maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                  style={[typography.caption, { color: colors.textSecondary, marginTop: 2 }]}
                >
                  {step.detail}
                </Text>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  railCol: {
    width: 24,
    alignItems: 'center',
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    marginTop: 4,
  },
  line: {
    width: 2,
    flex: 1,
    marginVertical: 4,
  },
  body: {
    flex: 1,
    paddingStart: 8,
  },
  topLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});

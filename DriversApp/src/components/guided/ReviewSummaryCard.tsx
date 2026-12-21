import { useUiText } from '../../i18n/useUiText';
import React from 'react';
import { Text, View } from 'react-native';
import { AppButton, Card } from '..';
import { useTheme } from '../../hooks/useTheme';
export function ReviewSummaryCard({
  title,
  rows,
  onEdit,
}: {
  title: string;
  rows: { label: string; value: string }[];
  onEdit?: () => void;
}) {
  const ui = useUiText();
  const { colors, typography } = useTheme();
  return (
    <Card style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={[typography.title, { color: colors.textPrimary, flex: 1 }]}>{title}</Text>
        {onEdit ? <AppButton label={ui("Edit")} variant="ghost" onPress={onEdit} /> : null}
      </View>
      {rows.map((r) => (
        <View key={r.label} style={{ gap: 4, paddingVertical: 4 }}>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>{r.label}</Text>
          <Text selectable style={[typography.bodyStrong, { color: colors.textPrimary }]}>
            {r.value || 'Not provided'}
          </Text>
        </View>
      ))}
    </Card>
  );
}

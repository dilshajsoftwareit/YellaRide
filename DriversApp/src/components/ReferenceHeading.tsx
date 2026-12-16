import React from 'react';
import { Text, View } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { LogoMark } from './DriverWordmark';

export function BrandMark() {
  return <LogoMark size={34} />;
}

export function ReferenceHeading({
  title,
  subtitle,
  eyebrow,
  showMark = true,
  compact = false,
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  /** Hide the corner mark when the heading shares a row with artwork. */
  showMark?: boolean;
  /** Smaller title for narrow columns (e.g. beside an illustration). */
  compact?: boolean;
}) {
  const { colors, typography } = useTheme();
  return (
    <View style={{ gap: 10, marginBottom: 22 }}>
      {eyebrow ? (
        <View
          style={{
            alignSelf: 'flex-start',
            backgroundColor: colors.primarySoft,
            borderRadius: 999,
            paddingHorizontal: 12,
            paddingVertical: 5,
          }}
        >
          <Text style={[typography.caption, { color: colors.primary, fontWeight: '600' }]}>
            {eyebrow}
          </Text>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 16, alignItems: 'flex-start' }}>
        <Text
          accessibilityRole="header"
          style={[
            typography.display,
            compact ? { fontSize: 24, lineHeight: 30 } : null,
            { color: colors.textPrimary, flex: 1, minWidth: 0 },
          ]}
        >
          {title}
        </Text>
        {showMark ? <BrandMark /> : null}
      </View>
      {subtitle ? (
        <Text style={[typography.body, { color: colors.textSecondary, maxWidth: 330 }]}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

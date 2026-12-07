import React from 'react';
import { Text, View } from 'react-native';

import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../theme';
import { GlassSurface } from './glass/GlassSurface';
import { Icon, IconName } from './Icon';
import { IconBadge } from './IconBadge';

interface PaymentMethodRowProps {
  title: string;
  subtitle?: string;
  icon: IconName;
  selected?: boolean;
  onPress?: () => void;
}

/** Drivio glass tile row for selecting payment or payout options. */
export function PaymentMethodRow({
  title,
  subtitle,
  icon,
  selected = false,
  onPress,
}: PaymentMethodRowProps) {
  const { colors, layout, spacing, typography } = useTheme();

  return (
    <GlassSurface
      variant="tile"
      radius={layout.tileRadius}
      padding={spacing.sm}
      onPress={onPress}
      style={{
        borderColor: selected ? colors.primary : colors.glassBorder,
        borderWidth: selected ? 1.5 : 1,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <IconBadge icon={icon} tone={selected ? 'primary' : 'neutral'} size={40} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE} style={[typography.bodyStrong, { color: colors.textPrimary }]}>
            {title}
          </Text>
          {subtitle ? (
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE_BODY} style={[typography.caption, { color: colors.textSecondary, marginTop: 2 }]}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <View
          style={{
            width: 22,
            height: 22,
            borderRadius: 11,
            borderWidth: 1.5,
            borderColor: selected ? colors.primary : colors.borderStrong,
            backgroundColor: selected ? colors.primary : 'transparent',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {selected ? <Icon name="Check" size={13} color={colors.onPrimary} strokeWidth={2.2} /> : null}
        </View>
      </View>
    </GlassSurface>
  );
}

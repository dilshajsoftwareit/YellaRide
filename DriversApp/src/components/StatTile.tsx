import React, { useEffect, useState } from 'react';
import { Animated, Text, View, ViewStyle } from 'react-native';
import { useReducedEffects } from './glass/GlassBackground';
import { useTheme } from '../hooks/useTheme';
import { GlassSurface } from './glass/GlassSurface';
import { IconBadge } from './IconBadge';
import { IconName } from './Icon';
import { ProgressBar } from './ProgressBar';
interface StatTileProps {
  label: string;
  value: string;
  icon: IconName;
  tone?: 'primary' | 'accent' | 'online';
  progress?: number;
  barProgress?: number;
  progressCaption?: string;
  sparkline?: number[];
  deltaText?: string;
  compactColumns?: boolean;
  ringSize?: number;
  onPress?: () => void;
  style?: ViewStyle;
}
export function StatTile({
  label,
  value,
  icon,
  tone = 'primary',
  progress,
  barProgress,
  progressCaption,
  deltaText,
  onPress,
  style,
}: StatTileProps) {
  const { colors, typography } = useTheme();
  const reduced = useReducedEffects();
  const [entrance] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) {
      entrance.setValue(1);
      return;
    }
    entrance.setValue(0);
    const animation = Animated.timing(entrance, {
      toValue: 1,
      duration: 650,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [entrance, reduced, value]);
  return (
    <GlassSurface
      variant="tile"
      padding={16}
      onPress={onPress}
      style={[{ flex: 1, gap: 12, minWidth: 0, minHeight: 132 }, style]}
    >
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <IconBadge icon={icon} tone={tone} size={30} iconSize={17} />
        <Text style={[typography.caption, { color: colors.textSecondary, flex: 1 }]}>{label}</Text>
      </View>
      <Animated.Text
        style={[
          {
            opacity: entrance,
            transform: [
              { translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) },
            ],
          },
          typography.mediumNumber,
          { fontSize: 26, lineHeight: 32, color: colors.textPrimary, letterSpacing: -0.8 },
        ]}
      >
        {value}
      </Animated.Text>
      {barProgress !== undefined ? <ProgressBar progress={barProgress} height={4} /> : null}
      {progress !== undefined && barProgress === undefined ? (
        <ProgressBar progress={progress} height={3} />
      ) : null}
      {deltaText || progressCaption ? (
        <Text
          style={[
            typography.caption,
            { color: deltaText ? colors.online : colors.textSecondary, fontSize: 11 },
          ]}
        >
          {deltaText ?? progressCaption}
        </Text>
      ) : null}
    </GlassSurface>
  );
}

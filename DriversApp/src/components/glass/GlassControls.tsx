import React from 'react';
import { View, ViewStyle } from 'react-native';

export { IconButton as GlassIconButton } from '../IconButton';
export { StatusChip as GlassPill } from '../StatusChip';
export { Toggle as GlassToggle } from '../Toggle';

export function BentoRow({ children, style }: React.PropsWithChildren<{ style?: ViewStyle }>) {
  return <View style={[{ flexDirection: 'row', gap: 10 }, style]}>{children}</View>;
}

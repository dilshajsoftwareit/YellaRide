import React from 'react';
import { Pressable as NativePressable, PressableProps } from 'react-native';
import { useReducedEffects } from './GlassBackground';
export function GlassPressable({ style, ...props }: PressableProps) {
  const reduced = useReducedEffects();
  return (
    <NativePressable
      {...props}
      style={(state) => [
        typeof style === 'function' ? style(state) : style,
        state.pressed && !reduced ? { transform: [{ scale: 0.97 }] } : undefined,
      ]}
    />
  );
}

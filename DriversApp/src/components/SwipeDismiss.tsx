import React, { useEffect, useMemo, useState } from 'react';
import { Animated, PanResponder, View } from 'react-native';

import { useReducedEffects } from './glass/GlassBackground';
import { shouldDismissSwipe, shouldStartHorizontalSwipe } from '../utils/notificationSwipe';

/** Horizontal swipe only, leaving vertical list scrolling and normal taps intact. */
export function SwipeDismiss({ children, onDismiss }: React.PropsWithChildren<{ onDismiss: () => void }>) {
  const reduced = useReducedEffects();
  const [x] = useState(() => new Animated.Value(0));
  const responder = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) => shouldStartHorizontalSwipe(g.dx, g.dy),
    onPanResponderMove: (_, g) => x.setValue(g.dx),
    onPanResponderRelease: (_, g) => {
      if (shouldDismissSwipe(g.dx, g.dy, g.vx)) {
        if (reduced) { onDismiss(); return; }
        Animated.timing(x, { toValue: Math.sign(g.dx) * 1000, duration: 150, useNativeDriver: true }).start(({ finished }) => {
          if (finished) onDismiss();
        });
      } else {
        Animated.spring(x, { toValue: 0, useNativeDriver: true }).start();
      }
    },
    onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: true }).start(),
    onPanResponderTerminationRequest: () => true,
  }), [onDismiss, reduced, x]);
  useEffect(() => () => x.stopAnimation(), [x]);
  return <View style={{ width: '100%', overflow: 'hidden' }}>
    <Animated.View {...responder.panHandlers} style={{ transform: [{ translateX: x }] }}>
      {children}
    </Animated.View>
  </View>;
}

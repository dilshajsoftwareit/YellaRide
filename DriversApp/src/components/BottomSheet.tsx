import { GlassBackdrop, useReducedEffects } from './glass/GlassBackground';
import React, { useEffect, useState } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { GlassPressable as Pressable } from './glass/GlassPressable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../hooks/useTheme';
import { CONTENT_MAX_WIDTH } from '../theme';

interface BottomSheetProps {
  visible: boolean;
  onClose?: () => void;
  children: React.ReactNode;
  dismissible?: boolean;
}

export function BottomSheet({ visible, onClose, children, dismissible = true }: BottomSheetProps) {
  const { colors, radii, spacing } = useTheme();
  const reduced = useReducedEffects();
  const insets = useSafeAreaInsets();
  const [slideAnim] = useState(() => new Animated.Value(300));

  useEffect(() => {
    if (visible) {
      if (reduced) {
        slideAnim.stopAnimation();
        slideAnim.setValue(0);
        return;
      }
      slideAnim.setValue(300);
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: true,
        speed: 18,
        bounciness: 3,
      }).start();
    }
  }, [visible, slideAnim, reduced]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduced ? 'none' : 'fade'}
      onRequestClose={dismissible ? onClose : undefined}
    >
      <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
        <Pressable
          style={styles.scrim}
          onPress={dismissible ? onClose : undefined}
          accessibilityLabel="Close bottom sheet"
        />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={0}
          style={styles.sheetDock}
        >
          <Animated.View
            style={[
              styles.sheet,
              {
                backgroundColor: colors.glassFallback,
                borderColor: colors.glassBorder,
                borderWidth: 1,
                borderBottomWidth: 0,
                borderTopLeftRadius: radii.xxl,
                borderTopRightRadius: radii.xxl,
                shadowColor: colors.glassShadow,
                shadowOpacity: colors.mode === 'dark' ? 0.28 : 0.14,
                shadowRadius: 24,
                shadowOffset: { width: 0, height: -8 },
                paddingBottom: Math.max(insets.bottom, spacing.md),
                paddingTop: spacing.sm,
                paddingHorizontal: spacing.lg,
                maxWidth: CONTENT_MAX_WIDTH,
                overflow: 'hidden',
                opacity: slideAnim.interpolate({
                  inputRange: [0, 300],
                  outputRange: [1, 0.4],
                  extrapolate: 'clamp',
                }),
                transform: [{ translateY: slideAnim }],
              },
            ]}
          >
            <GlassBackdrop intensity={24} radius={radii.xxl} />
            <View style={[styles.handle, { backgroundColor: colors.borderStrong }]} />
            <ScrollView
              bounces={false}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {children}
            </ScrollView>
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  scrim: {
    ...StyleSheet.absoluteFill,
  },
  sheetDock: {
    width: '100%',
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheet: {
    overflow: 'hidden',
    width: '100%',
    maxHeight: '88%',
  },
  handle: {
    width: 44,
    height: 5,
    borderRadius: 3,
    alignSelf: 'center',
    marginBottom: 12,
  },
});

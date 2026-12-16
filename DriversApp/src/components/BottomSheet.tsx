import { useReducedEffects } from './glass/GlassBackground';
import React, { useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  GestureResponderHandlers,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { GlassPressable as Pressable } from './glass/GlassPressable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../hooks/useTheme';
import { CONTENT_MAX_WIDTH } from '../theme';

/** Pull distance (px) or fling speed that closes a dismissible sheet. */
const DISMISS_DISTANCE = 110;
const DISMISS_VELOCITY = 1.1;

/**
 * Drag-to-close handling for the grab handle. Kept outside React state so the pan
 * handlers always read the latest props, which are pushed in from an effect.
 */
class SheetDragController {
  private dismissible = true;
  private visible = false;
  private onClose: (() => void) | undefined;
  private readonly slide: Animated.Value;
  readonly responder: { panHandlers: GestureResponderHandlers };

  constructor(slide: Animated.Value) {
    this.slide = slide;
    this.responder = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dy) > 3,
      onPanResponderMove: (_e, g) => {
        // Full travel downward when dismissible; a stiff rubber band otherwise.
        const dy = g.dy > 0 ? (this.dismissible ? g.dy : g.dy * 0.2) : g.dy * 0.15;
        this.slide.setValue(dy);
      },
      onPanResponderRelease: (_e, g) => {
        if (this.dismissible && (g.dy > DISMISS_DISTANCE || g.vy > DISMISS_VELOCITY)) {
          Animated.timing(this.slide, {
            toValue: 600,
            duration: 180,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
          }).start(() => {
            this.onClose?.();
            // If the parent kept the sheet open (e.g. a save in progress), bring it back.
            setTimeout(() => {
              if (this.visible) this.settle();
            }, 250);
          });
        } else {
          this.settle();
        }
      },
      onPanResponderTerminate: () => this.settle(),
    });
  }

  sync(visible: boolean, dismissible: boolean, onClose: (() => void) | undefined) {
    this.visible = visible;
    this.dismissible = dismissible && Boolean(onClose);
    this.onClose = onClose;
  }

  private settle() {
    Animated.spring(this.slide, {
      toValue: 0,
      useNativeDriver: true,
      damping: 18,
      stiffness: 240,
    }).start();
  }
}

interface BottomSheetProps {
  visible: boolean;
  onClose?: () => void;
  children: React.ReactNode;
  dismissible?: boolean;
  footer?: React.ReactNode;
}

export function BottomSheet({
  visible,
  onClose,
  children,
  dismissible = true,
  footer,
}: BottomSheetProps) {
  const { colors, radii, spacing } = useTheme();
  const reduced = useReducedEffects();
  const insets = useSafeAreaInsets();
  const [slideAnim] = useState(() => new Animated.Value(300));
  const [drag] = useState(() => new SheetDragController(slideAnim));

  useEffect(() => {
    drag.sync(visible, dismissible, onClose);
  }, [drag, visible, dismissible, onClose]);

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
        damping: 20,
        stiffness: 210,
        mass: 0.9,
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
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderWidth: 1,
                borderBottomWidth: 0,
                borderTopLeftRadius: radii.lg,
                borderTopRightRadius: radii.lg,
                shadowColor: colors.glassShadow,
                shadowOpacity: 0.08,
                shadowRadius: 12,
                shadowOffset: { width: 0, height: -4 },
                paddingBottom: Math.max(insets.bottom, spacing.md),
                paddingTop: spacing.sm,
                paddingHorizontal: spacing.md,
                maxWidth: CONTENT_MAX_WIDTH,
                overflow: 'hidden',
                opacity: slideAnim.interpolate({
                  inputRange: [0, 300, 600],
                  outputRange: [1, 0.6, 0.3],
                  extrapolate: 'clamp',
                }),
                transform: [{ translateY: slideAnim }],
              },
            ]}
          >
            <View
              {...drag.responder.panHandlers}
              accessible={false}
              hitSlop={{ top: 10, bottom: 6 }}
              style={styles.handleZone}
            >
              <View style={[styles.handle, { backgroundColor: colors.borderStrong }]} />
            </View>
            <ScrollView
              bounces={false}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {children}
            </ScrollView>
            {footer ? (
              <View style={{ paddingTop: 16, borderTopWidth: 1, borderColor: colors.border }}>
                {footer}
              </View>
            ) : null}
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
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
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
  handleZone: {
    alignSelf: 'stretch',
    alignItems: 'center',
    paddingTop: 2,
    paddingBottom: 14,
    marginTop: -4,
  },
  handle: {
    width: 44,
    height: 5,
    borderRadius: 3,
  },
});

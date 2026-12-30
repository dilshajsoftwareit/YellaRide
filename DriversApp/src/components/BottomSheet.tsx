import { useUiText } from '../i18n/useUiText';
import { useReducedEffects } from './glass/GlassBackground';
import { useTranslation } from 'react-i18next';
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

import { useAndroidKeyboard } from '../hooks/useAndroidKeyboard';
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

/** A separate handle-only resize controller; does not dismiss the ride request. */
class ResizeDragController {
  private dockHeight = 0;
  private measuredHeight = 0;
  private dragStart = 0;
  private limit = 0.88;
  readonly responder: { panHandlers: GestureResponderHandlers };
  constructor(private setHeight: (height: number) => void) {
    this.responder = PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 5 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderGrant: () => { this.dragStart = this.measuredHeight; },
      onPanResponderMove: (_, g) => this.move(this.dragStart - g.dy),
    });
  }
  setLimit(value: number) { this.limit = value; }
  setDockHeight(value: number) { this.dockHeight = value; }
  setMeasuredHeight(value: number) { this.measuredHeight = value; }
  private move(height: number) {
    if (!this.dockHeight) return;
    const max = this.dockHeight * this.limit;
    const min = Math.min(max, this.dockHeight * 0.52);
    this.setHeight(Math.max(min, Math.min(max, height)));
  }
  toggle() {
    if (!this.dockHeight) return;
    const max = this.dockHeight * this.limit;
    const min = Math.min(max, this.dockHeight * 0.52);
    this.move(this.measuredHeight > (max + min) / 2 ? min : max);
  }
}

interface BottomSheetProps {
  visible: boolean;
  onClose?: () => void;
  children: React.ReactNode;
  dismissible?: boolean;
  footer?: React.ReactNode;
  maxHeightFraction?: number;
  resizable?: boolean;
}

export function BottomSheet({
  visible,
  onClose,
  children,
  dismissible = true,
  footer,
  maxHeightFraction,
  resizable = false,
}: BottomSheetProps) {
  const ui = useUiText();
  const { t } = useTranslation();
  const { colors, radii, spacing } = useTheme();
  const reduced = useReducedEffects();
  const insets = useSafeAreaInsets();
  const keyboardOpen = useAndroidKeyboard(visible);
  const [slideAnim] = useState(() => new Animated.Value(300));
  const [drag] = useState(() => new SheetDragController(slideAnim));
  // Only opt-in ride sheets resize. Other modal behavior is unchanged.
  const [resizeHeight, setResizeHeight] = useState<number | undefined>();
  const [resize] = useState(() => new ResizeDragController(setResizeHeight));
  const resizeLimit = maxHeightFraction ?? 0.88;
  useEffect(() => { resize.setLimit(resizeLimit); }, [resize, resizeLimit]);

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
          accessibilityLabel={ui("Close bottom sheet")}
        />
        <KeyboardAvoidingView
          enabled={Platform.OS === 'ios'}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={0}
          style={styles.sheetDock}
          onLayout={e => { resize.setDockHeight(e.nativeEvent.layout.height); }}
        >
          <Animated.View
            onLayout={e => { resize.setMeasuredHeight(e.nativeEvent.layout.height); }}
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
                paddingBottom: keyboardOpen ? spacing.md : Math.max(insets.bottom, spacing.md),
                paddingTop: spacing.sm,
                paddingHorizontal: spacing.md,
                maxWidth: CONTENT_MAX_WIDTH,
                ...(maxHeightFraction ? { maxHeight: `${maxHeightFraction * 100}%` as `${number}%` } : {}),
                ...(resizable && resizeHeight !== undefined ? { height: resizeHeight } : {}),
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
            {resizable ? (
              <View {...resize.responder.panHandlers}>
                <Pressable accessibilityRole="button" accessibilityLabel={t('ride.resizePanel')} onPress={() => resize.toggle()} style={[styles.handleZone, { paddingVertical: 12 }]}>
                  <View style={[styles.handle, { backgroundColor: colors.borderStrong }]} />
                </Pressable>
              </View>
            ) : (
            <View
              {...drag.responder.panHandlers}
              accessible={false}
              hitSlop={{ top: 10, bottom: 6 }}
              style={styles.handleZone}
            >
              <View style={[styles.handle, { backgroundColor: colors.borderStrong }]} />
            </View>
            )}
            <ScrollView
              style={{ flexGrow: resizable && resizeHeight !== undefined ? 1 : 0, flexShrink: 1, minHeight: 0 }}
              contentContainerStyle={{ paddingBottom: spacing.sm }}
              removeClippedSubviews={false}
              bounces={false}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {children}
            </ScrollView>
            {footer ? (
              <View style={{ paddingTop: 10, borderTopWidth: 1, borderColor: colors.border, flexShrink: 0 }}>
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
    flexShrink: 1,
    minHeight: 0,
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

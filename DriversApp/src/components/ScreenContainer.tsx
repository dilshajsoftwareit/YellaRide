import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { Edge, SafeAreaView } from 'react-native-safe-area-context';

import { useAndroidKeyboard } from '../hooks/useAndroidKeyboard';
import { useTheme } from '../hooks/useTheme';
import { CONTENT_MAX_WIDTH } from '../theme';
import { OfflineBanner } from './OfflineBanner';
import { GlassBackground, SceneProvider } from './glass/GlassBackground';

interface ScreenContainerProps {
  children: React.ReactNode;
  sceneVariant?: 'home' | 'plain' | 'welcome';
  scroll?: boolean;
  edges?: Edge[];
  header?: React.ReactNode;
  footer?: React.ReactNode;
  contentStyle?: ViewStyle;
  noPadding?: boolean;
  nativeKeyboardResize?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
}

export function ScreenContainer({
  children,
  sceneVariant = 'plain',
  scroll = true,
  edges = ['top', 'bottom'],
  header,
  footer,
  contentStyle,
  noPadding = false,
  nativeKeyboardResize = true,
  refreshing = false,
  onRefresh,
}: ScreenContainerProps) {
  const { colors, layout, spacing } = useTheme();
  // Android already resizes the viewport above the keyboard.
  const keyboardOpen = useAndroidKeyboard(nativeKeyboardResize);
  const visibleEdges = keyboardOpen ? edges.filter(edge => edge !== 'bottom') : edges;
  const pad = noPadding ? 0 : layout.screenPadding;

  const inner = scroll ? (
    <ScrollView
      removeClippedSubviews={false}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        ) : undefined
      }
      contentContainerStyle={[
        styles.scrollContent,
        { padding: pad, paddingBottom: pad + spacing.lg },
        contentStyle,
      ]}
    >
      <View style={styles.centeredBox}>{children}</View>
    </ScrollView>
  ) : (
    <View style={[styles.flex, { padding: pad }, contentStyle]}>
      <View style={[styles.centeredBox, styles.flex]}>{children}</View>
    </View>
  );

  return (
    <SceneProvider>
      <SafeAreaView edges={visibleEdges} style={[styles.flex, { backgroundColor: colors.background }]}>
        <GlassBackground variant={sceneVariant} />
        {header ? <View style={styles.centeredBox}>{header}</View> : null}
        <OfflineBanner />
        <KeyboardAvoidingView
          style={[styles.centeredBox, styles.flex]}
          enabled={Platform.OS === 'ios' || !nativeKeyboardResize}
          behavior={Platform.OS === 'ios' ? 'padding' : nativeKeyboardResize ? undefined : 'height'}
          keyboardVerticalOffset={0}
        >
          {inner}
          {footer ? (
            <View style={styles.centeredBox}>
              <View
                style={{
                  paddingHorizontal: layout.screenPadding,
                  paddingVertical: spacing.sm,
                  // Solid backing so the action button never blends into the screen background.
                  backgroundColor: colors.surface,
                  borderTopWidth: 1,
                  borderTopColor: colors.border,
                  shadowColor: colors.shadowTint,
                  shadowOpacity: 0.08,
                  shadowRadius: 10,
                  shadowOffset: { width: 0, height: -3 },
                  elevation: 8,
                }}
              >
                {footer}
              </View>
            </View>
          ) : null}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SceneProvider>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
  },
  centeredBox: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
  },
});
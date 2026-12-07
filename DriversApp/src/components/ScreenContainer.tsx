import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  ViewStyle,
} from 'react-native';
import { Edge, SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../hooks/useTheme';
import { CONTENT_MAX_WIDTH, isTabletViewport } from '../theme';
import { OfflineBanner } from './OfflineBanner';
import { GlassBackdrop, GlassBackground, SceneProvider } from './glass/GlassBackground';

interface ScreenContainerProps {
  children: React.ReactNode;
  sceneVariant?: 'home' | 'plain' | 'welcome';
  scroll?: boolean;
  edges?: Edge[];
  header?: React.ReactNode;
  footer?: React.ReactNode;
  contentStyle?: ViewStyle;
  noPadding?: boolean;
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
  refreshing = false,
  onRefresh,
}: ScreenContainerProps) {
  const { colors, radii, spacing } = useTheme();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const pad = noPadding ? 0 : isTabletViewport(width) || isLandscape ? spacing.xl : spacing.lg;

  const inner = scroll ? (
    <ScrollView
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
      <SafeAreaView edges={edges} style={[styles.flex, { backgroundColor: colors.background }]}>
        <GlassBackground variant={sceneVariant} />
        {header ? <View style={styles.centeredBox}>{header}</View> : null}
        <OfflineBanner />
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={0}
        >
          {inner}
          {footer ? (
            <View style={styles.centeredBox}>
              <View
                style={[
                  styles.footerOuter,
                  {
                    backgroundColor: colors.glassFrosted,
                    borderColor: colors.glassBorder,
                    borderRadius: radii.xl,
                    shadowColor: colors.glassShadow,
                    shadowOpacity: colors.mode === 'dark' ? 0.24 : 0.1,
                    shadowRadius: 20,
                    shadowOffset: { width: 0, height: 10 },
                    marginHorizontal: spacing.lg,
                    marginBottom: spacing.xs,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.sm,
                    overflow: 'hidden',
                  },
                ]}
              >
                <GlassBackdrop intensity={24} radius={radii.xl} />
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
  footerOuter: {
    borderWidth: 1,
    overflow: 'hidden',
  },
});

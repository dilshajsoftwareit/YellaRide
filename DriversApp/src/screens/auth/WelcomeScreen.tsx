import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useRef, useState } from 'react';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppButton, Icon, ScreenContainer } from '../../components';
import { GlassPressable as Pressable } from '../../components/glass/GlassPressable';
import { useTheme } from '../../hooks/useTheme';
import { AuthStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import { MAX_FONT_SCALE_BODY, MAX_FONT_SCALE_DENSE } from '../../theme';

type Props = NativeStackScreenProps<AuthStackParamList, 'Welcome'>;

const INTRO_PAGES = [
  { title: 'introWelcomeTitle', body: 'introWelcomeBody', icon: 'CarFront' as const },
  { title: 'introEarnTitle', body: 'introEarnBody', icon: 'TrendingUp' as const },
  { title: 'introConfidenceTitle', body: 'introConfidenceBody', icon: 'ShieldCheck' as const },
];

export function WelcomeScreen({ navigation }: Props) {
  const { colors, layout, radii, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const language = useAppStore((s) => s.language);
  const { height } = useWindowDimensions();
  const pagerRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [pageWidth, setPageWidth] = useState(0);
  const [pageIndex, setPageIndex] = useState(0);
  const languageLabel = language === 'te' ? 'తెలుగు' : language === 'hi' ? 'हिन्दी' : 'English';
  const artworkSize = Math.min(236, Math.max(172, height * 0.31));

  const goToPage = (index: number) => {
    if (index < 0 || index >= INTRO_PAGES.length || pageWidth === 0) return;
    pagerRef.current?.scrollTo({ x: pageWidth * index, animated: true });
    setPageIndex(index);
  };

  const handleMomentumEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!pageWidth) return;
    setPageIndex(
      Math.min(INTRO_PAGES.length - 1, Math.round(event.nativeEvent.contentOffset.x / pageWidth)),
    );
  };

  return (
    <ScreenContainer
      sceneVariant="welcome"
      scroll={false}
      contentStyle={{ padding: 0 }}
      footer={
        <AppButton
          label={pageIndex === INTRO_PAGES.length - 1 ? t('auth.getStarted') : t('common.continue')}
          variant="primary"
          icon={pageIndex === INTRO_PAGES.length - 1 ? 'ArrowRight' : undefined}
          onPress={() =>
            pageIndex === INTRO_PAGES.length - 1
              ? navigation.navigate('Login')
              : goToPage(pageIndex + 1)
          }
        />
      }
    >
      <View style={{ flex: 1 }}>
        <View
          style={{
            minHeight: layout.hitTargetMin,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: spacing.xs,
            paddingHorizontal: spacing.md,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flex: 1 }}>
            <View
              style={{
                width: 38,
                height: 38,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: radii.md,
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <Icon name="CarFront" size={20} color={colors.primary} />
            </View>
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              numberOfLines={1}
              style={[typography.bodyStrong, { color: colors.textPrimary, flexShrink: 1 }]}
            >
              {t('common.appName')}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('auth.selectLanguage')}
              onPress={() => navigation.navigate('Language', { nextRoute: 'Welcome' })}
              style={({ pressed }) => ({
                minHeight: layout.hitTargetMin,
                paddingHorizontal: spacing.sm,
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.xxs,
                opacity: pressed ? 0.75 : 1,
              })}
            >
              <Icon name="Globe" size={16} color={colors.primary} />
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, { color: colors.primary, fontWeight: '700' }]}
              >
                {languageLabel}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('auth.skipIntro')}
              onPress={() => navigation.navigate('Login')}
              style={({ pressed }) => ({
                minHeight: layout.hitTargetMin,
                justifyContent: 'center',
                paddingHorizontal: spacing.xs,
                opacity: pressed ? 0.75 : 1,
              })}
            >
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.caption, { color: colors.textSecondary, fontWeight: '700' }]}
              >
                {t('auth.skipIntro')}
              </Text>
            </Pressable>
          </View>
        </View>

        <View
          style={{ flex: 1 }}
          onLayout={(event) => setPageWidth(event.nativeEvent.layout.width)}
        >
          {pageWidth > 0 ? (
            <ScrollView
              ref={pagerRef}
              horizontal
              pagingEnabled
              bounces={false}
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={handleMomentumEnd}
              accessibilityLabel={t('auth.introPagerLabel')}
              style={{ flex: 1 }}
            >
              {INTRO_PAGES.map((page) => {
                return (
                  <View key={page.title} style={{ width: pageWidth, flex: 1 }}>
                    <ScrollView
                      showsVerticalScrollIndicator={false}
                      contentContainerStyle={{
                        flexGrow: 1,
                        alignItems: 'center',
                        justifyContent: 'center',
                        paddingHorizontal: spacing.md,
                        paddingVertical: spacing.sm,
                      }}
                    >
                      <View
                        style={{
                          width: '100%',
                          maxWidth: 420,
                          alignItems: 'center',
                          gap: spacing.md,
                        }}
                      >
                        <View
                          style={{
                            width: artworkSize,
                            height: artworkSize,
                            borderRadius: radii.xl,
                            backgroundColor: colors.glassFrosted,
                            borderColor: colors.glassBorder,
                            borderWidth: 1,
                            shadowColor: colors.glassShadow,
                            shadowOpacity: 0.12,
                            shadowRadius: 24,
                            shadowOffset: { width: 0, height: 12 },
                            alignItems: 'center',
                            justifyContent: 'center',
                            overflow: 'hidden',
                          }}
                        >
                          <View
                            style={{
                              position: 'absolute',
                              width: artworkSize * 0.72,
                              height: artworkSize * 0.72,
                              borderRadius: artworkSize,
                              backgroundColor: colors.glassTile,
                              borderWidth: 1,
                              borderColor: colors.glassBorder,
                            }}
                          />
                          <View
                            style={{
                              width: artworkSize * 0.44,
                              height: artworkSize * 0.44,
                              borderRadius: artworkSize,
                              backgroundColor: colors.primary,
                              shadowColor: colors.primary,
                              shadowOpacity: 0.3,
                              shadowRadius: 16,
                              shadowOffset: { width: 0, height: 8 },
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Icon
                              name={page.icon}
                              size={artworkSize * 0.22}
                              color={colors.onPrimary}
                              strokeWidth={1.75}
                            />
                          </View>
                          <View
                            style={{
                              position: 'absolute',
                              top: '17%',
                              right: '14%',
                              width: 18,
                              height: 18,
                              borderRadius: 9,
                              backgroundColor: colors.chartYellow,
                            }}
                          />
                          <View
                            style={{
                              position: 'absolute',
                              bottom: '16%',
                              left: '15%',
                              width: 12,
                              height: 12,
                              borderRadius: 6,
                              backgroundColor: colors.accent,
                            }}
                          />
                        </View>

                        <View style={{ width: '100%', alignItems: 'center', gap: spacing.sm }}>
                          <Text
                            accessibilityRole="header"
                            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                            style={[
                              typography.display,
                              { color: colors.textPrimary, textAlign: 'center' },
                            ]}
                          >
                            {t(`auth.${page.title}`)}
                          </Text>
                          <Text
                            maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                            style={[
                              typography.body,
                              { color: colors.textSecondary, textAlign: 'center', maxWidth: 340 },
                            ]}
                          >
                            {t(`auth.${page.body}`)}
                          </Text>
                        </View>

                        <View
                          accessibilityRole="tablist"
                          accessibilityLabel={t('auth.introPagerLabel')}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: spacing.xs,
                            paddingVertical: spacing.xs,
                          }}
                        >
                          {INTRO_PAGES.map((_, dotIndex) => (
                            <Pressable
                              key={dotIndex}
                              accessibilityRole="tab"
                              accessibilityState={{ selected: dotIndex === pageIndex }}
                              accessibilityLabel={t('auth.introPage', { page: dotIndex + 1 })}
                              onPress={() => goToPage(dotIndex)}
                              style={{
                                minWidth: layout.hitTargetMin,
                                minHeight: layout.hitTargetMin,
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <View
                                style={{
                                  width: dotIndex === pageIndex ? 24 : 8,
                                  height: 8,
                                  borderRadius: radii.pill,
                                  backgroundColor:
                                    dotIndex === pageIndex ? colors.primary : colors.borderStrong,
                                }}
                              />
                            </Pressable>
                          ))}
                        </View>
                      </View>
                    </ScrollView>
                  </View>
                );
              })}
            </ScrollView>
          ) : null}
        </View>
      </View>
    </ScreenContainer>
  );
}

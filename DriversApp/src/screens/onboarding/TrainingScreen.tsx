import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import {
  AppButton,
  Card,
  IconBadge,
  IconName,
  ProgressBar,
  ScreenContainer,
  ScreenHeader,
} from '../../components';
import { useTheme } from '../../hooks/useTheme';
import { OnboardingStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';
import {
  CONTENT_MAX_WIDTH,
  MAX_FONT_SCALE_BODY,
  MAX_FONT_SCALE_DENSE,
  isTabletViewport,
} from '../../theme';

type Props = NativeStackScreenProps<OnboardingStackParamList, 'Training'>;

const TRAINING_CARDS: { title: string; body: string; icon: IconName }[] = [
  {
    title: 'Safe pickup & QR verification',
    body: 'Always verify the rider via QR scan or 4-digit boarding PIN before starting any trip.',
    icon: 'QrCode',
  },
  {
    title: 'Zero-tolerance road safety',
    body: 'Follow speed limits, wear seatbelts/helmets, and never use handheld calls while moving.',
    icon: 'ShieldCheck',
  },
  {
    title: 'Transparent payouts & wallet',
    body: 'Track gross vs net earnings per ride and withdraw via instant UPI anytime above ₹100.',
    icon: 'Wallet',
  },
  {
    title: '24/7 SOS & live trip sharing',
    body: 'Use the SOS button during an emergency to alert emergency contacts and our safety team.',
    icon: 'ShieldAlert',
  },
];

export function TrainingScreen({ navigation }: Props) {
  const { colors, spacing, typography } = useTheme();
  const { t } = useTranslation();
  const driver = useAppStore((s) => s.driver);
  const completeTraining = useAppStore((s) => s.completeTraining);
  const { width, height } = useWindowDimensions();
  const pad = isTabletViewport(width) || width > height ? spacing.xl : spacing.md;
  const cardWidth = Math.min(width, CONTENT_MAX_WIDTH) - pad * 2;

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(false);

  const translatedCards = TRAINING_CARDS.map((card, i) => ({
    ...card,
    title: t(`onboarding.trainingCard${i + 1}Title`, { defaultValue: card.title }),
    body: t(`onboarding.trainingCard${i + 1}Body`, { defaultValue: card.body }),
  }));

  const isLast = index >= translatedCards.length - 1;

  const handleNext = () => {
    const next = Math.min(translatedCards.length - 1, index + 1);
    setIndex(next);
    scrollRef.current?.scrollTo({ x: next * cardWidth, animated: true });
  };

  const handleFinish = async () => {
    setLoading(true);
    try {
      await completeTraining();
      if (driver?.kycStatus !== 'APPROVED') {
        navigation.navigate('KycReviewSubmit');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer
      header={
        <ScreenHeader title={t('onboarding.trainingTitle')} onBack={() => navigation.goBack()} />
      }
      footer={
        isLast ? (
          <AppButton
            label={t('onboarding.finishTraining')}
            variant="primary"
            icon="CheckCircle2"
            loading={loading}
            onPress={() => void handleFinish()}
          />
        ) : (
          <AppButton
            label={t('onboarding.nextCard')}
            variant="primary"
            icon="ArrowRight"
            onPress={handleNext}
          />
        )
      }
    >
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
        style={[
          typography.body,
          { color: colors.textSecondary, marginBottom: spacing.sm, textAlign: 'center' },
        ]}
      >
        {t('onboarding.trainingSubtitle')}
      </Text>
      <ProgressBar progress={(index + 1) / TRAINING_CARDS.length} tone="online" />
      <View style={{ height: spacing.md }} />

      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => {
          const next = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, cardWidth));
          setIndex(Math.min(TRAINING_CARDS.length - 1, Math.max(0, next)));
        }}
      >
        {translatedCards.map((item, idx) => (
          <View key={item.title} style={{ width: cardWidth }}>
            <Card hero style={{ ...styles.slideCard, gap: spacing.md, padding: spacing.xl }}>
              <IconBadge icon={item.icon} tone="primary" size={60} />
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
                style={[typography.title, { color: colors.textPrimary, textAlign: 'center' }]}
              >
                {idx + 1}. {item.title}
              </Text>
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE_BODY}
                style={[typography.body, { color: colors.textSecondary, textAlign: 'center' }]}
              >
                {item.body}
              </Text>
            </Card>
          </View>
        ))}
      </ScrollView>

      <View style={[styles.dotsRow, { marginTop: spacing.md }]}>
        {TRAINING_CARDS.map((item, idx) => (
          <View
            key={item.title}
            style={[
              styles.dot,
              {
                width: idx === index ? 20 : 8,
                backgroundColor: idx === index ? colors.primary : colors.borderStrong,
              },
            ]}
          />
        ))}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  slideCard: {
    minHeight: 248,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
});

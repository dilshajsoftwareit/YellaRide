import { PageDot } from '../../components/guided/ProgressVisuals';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppButton, ScreenContainer } from '../../components';
import { IllustrationCard } from '../../components/guided/IllustrationCard';
import { StepHeader } from '../../components/guided/StepWizard';
import { TrainingTopic } from '../../components/guided/TrainingArtwork';
import { FadeUp } from '../../components/ScreenMotion';
import { useTheme } from '../../hooks/useTheme';
import { useAppStore } from '../../store/useAppStore';
import { OnboardingStackParamList } from '../../navigation/types';
import { navigationRef } from '../../navigation/navigationRef';
const cards: { title: string; topic: TrainingTopic; bullets: string[]; quote: string }[] = [
  {
    title: 'Help is one tap away',
    topic: 'emergency',
    bullets: [
      'Stop in a safe place first.',
      'Open SOS to reach emergency help.',
      'Keep your emergency contacts up to date.',
    ],
    quote: 'Safe rides build trusted drivers.',
  },
  {
    title: 'Keep someone informed',
    topic: 'sharing',
    bullets: [
      'Share trip details with a trusted contact.',
      'Follow the approved route.',
      'Contact support when a route feels unsafe.',
    ],
    quote: 'Every journey deserves peace of mind.',
  },
  {
    title: 'The right rider, every time',
    topic: 'otp',
    bullets: [
      'Confirm the pickup and rider name.',
      'Ask for the passenger trip OTP.',
      'Start the ride only after verification.',
    ],
    quote: 'A careful start makes a better journey.',
  },
  {
    title: 'Drive with care',
    topic: 'driving',
    bullets: [
      'Wear your seat belt and ask riders to buckle up.',
      'Put your phone in a mount.',
      'Take breaks and respect speed limits.',
    ],
    quote: 'Arriving safely is the real achievement.',
  },
];
export function TrainingScreen({
  navigation,
}: NativeStackScreenProps<OnboardingStackParamList, 'Training'>) {
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { colors, typography } = useTheme();
  const complete = useAppStore((s) => s.completeTraining);
  const approved = useAppStore((s) => s.driver?.kycStatus === 'APPROVED');
  const card = cards[index];
  return (
    <ScreenContainer
      header={
        <StepHeader
          title="Driver training"
          step={index + 1}
          total={4}
          onBack={() => (index ? setIndex(index - 1) : navigation.goBack())}
        />
      }
      footer={
        <View style={{ gap: 8 }}>
          <AppButton
            label={
              index === 3
                ? approved
                  ? 'Complete training & go to Home'
                  : 'Complete training & review KYC'
                : 'Next'
            }
            loading={busy}
            onPress={async () => {
              if (index < 3) {
                void Haptics.selectionAsync().catch(() => undefined);
                setIndex(index + 1);
                return;
              }
              setBusy(true);
              try {
                await complete();
                void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
                  () => undefined,
                );
                if (!approved) navigation.navigate('KycReviewSubmit');
                else
                  navigationRef.navigate('Main', { screen: 'HomeTab', params: { screen: 'Home' } });
              } catch {
                setError('Could not save training. Please retry.');
              } finally {
                setBusy(false);
              }
            }}
          />
        </View>
      }
    >
      <FadeUp key={index} distance={24}>
      <IllustrationCard title={card.title} topic={card.topic} quote={card.quote}>
        {card.bullets.map((text, i) => (
          <FadeUp key={text} delay={250 + i * 120} distance={10} style={{ flexDirection: 'row', gap: 8 }}>
            <Text style={{ color: colors.accent }}>✓</Text>
            <Text style={[typography.body, { color: colors.textSecondary, flex: 1 }]}>{text}</Text>
          </FadeUp>
        ))}
      </IllustrationCard>
      </FadeUp>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 24 }}>
        {cards.map((_, i) => (
          <PageDot key={i} active={index === i} />
        ))}
      </View>
      {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
    </ScreenContainer>
  );
}
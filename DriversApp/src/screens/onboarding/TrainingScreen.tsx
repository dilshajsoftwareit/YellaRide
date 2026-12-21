import { useUiText } from '../../i18n/useUiText';
import { PageDot } from '../../components/guided/ProgressVisuals';
import * as Haptics from 'expo-haptics';
import React, { useMemo, useState } from 'react';
import { PanResponder, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppButton, Card, Icon, ScreenContainer } from '../../components';
import { StepHeader } from '../../components/guided/StepWizard';
import { FadeUp } from '../../components/ScreenMotion';
import { useTheme } from '../../hooks/useTheme';
import { useAppStore } from '../../store/useAppStore';
import { OnboardingStackParamList } from '../../navigation/types';
const cards: { title: string; topic: 'emergency' | 'sharing' | 'otp' | 'driving'; bullets: string[] }[] = [
  {
    title: 'Help is one tap away',
    topic: 'emergency',
    bullets: [
      'Stop in a safe place first.',
      'Open SOS to reach emergency help.',
      'Keep your emergency contacts up to date.',
    ],
  },
  {
    title: 'Keep someone informed',
    topic: 'sharing',
    bullets: [
      'Share trip details with a trusted contact.',
      'Follow the approved route.',
      'Contact support when a route feels unsafe.',
    ],
  },
  {
    title: 'The right rider, every time',
    topic: 'otp',
    bullets: [
      'Confirm the pickup and rider name.',
      'Ask for the passenger trip OTP.',
      'Start the ride only after verification.',
    ],
  },
  {
    title: 'Drive with care',
    topic: 'driving',
    bullets: [
      'Wear your seat belt and ask riders to buckle up.',
      'Put your phone in a mount.',
      'Take breaks and respect speed limits.',
    ],
  },
];
export function TrainingScreen({
  navigation,
}: NativeStackScreenProps<OnboardingStackParamList, 'Training'>) {
  const ui = useUiText();
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { colors, typography } = useTheme();
  const complete = useAppStore((s) => s.completeTraining);
  const approved = useAppStore((s) => s.driver?.kycStatus === 'APPROVED');
  const card = cards[index];
  const lessonSwipe = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_event, g) => !busy && Math.abs(g.dx) > 20 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderRelease: (_event, g) => {
      if (g.dx < -65) setIndex(i => Math.min(cards.length - 1, i + 1));
      else if (g.dx > 65) setIndex(i => Math.max(0, i - 1));
    },
  }), [busy]);
  if (!approved) {
    return <ScreenContainer header={<StepHeader title={ui("Driver training")} step={1} total={4} onBack={() => navigation.navigate('KycHub')} />}>
      <Text style={[typography.title, { color: colors.textPrimary }]}>{ui("Complete KYC first")}</Text>
      <Text style={[typography.body, { color: colors.textSecondary, marginVertical: 16 }]}>{ui("Verify your identity and vehicle before starting the driver training module.")}</Text>
      <AppButton label={ui("Return to KYC")} onPress={() => navigation.navigate('KycHub')} />
    </ScreenContainer>;
  }
  return (
    <ScreenContainer
      header={
        <StepHeader
          title={ui("Driver training")}
          step={index + 1}
          total={4}
          onBack={() => { if (index) setIndex(index - 1); else if (navigation.canGoBack()) navigation.goBack(); }}
        />
      }
      footer={
        <View style={{ gap: 8 }}>
          <AppButton
            label={
              index === 3
                ? approved
                  ? ui('Complete training & go to Home')
                  : ui('Return to KYC')
                : ui('Next')
            }
            loading={busy}
            variant="gold"
            onPress={async () => {
              if (index < 3) {
                void Haptics.selectionAsync().catch(() => undefined);
                setIndex(index + 1);
                return;
              }
              if (!approved) { navigation.navigate('KycHub'); return; }
              setBusy(true);
              setError('');
              try {
                await complete();
                void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
                  () => undefined,
                );
                // RootNavigator unlocks Home only after the stored completion flag is true.
              } catch {
                setError(ui("Could not save training. Please retry."));
              } finally {
                setBusy(false);
              }
            }}
          />
        </View>
      }
    >
      <View {...lessonSwipe.panHandlers}>
      <FadeUp key={index} distance={24}>
      <Card ink style={{ gap: 16, paddingVertical: 24, marginBottom: 14 }}>
        <Icon name={card.topic === 'emergency' ? 'ShieldAlert' : card.topic === 'sharing' ? 'MapPin' : card.topic === 'otp' ? 'KeyRound' : 'Car'} size={42} color="#F6C544" />
        <Text style={[typography.title, { color: '#FFFFFF', fontSize: 24 }]}>{ui(card.title)}</Text>
      </Card>
      <Card style={{ gap: 16, paddingVertical: 20 }}>
        {card.bullets.map((text, i) => (
          <FadeUp key={text} delay={250 + i * 120} distance={10} style={{ flexDirection: 'row', gap: 8 }}>
            <Text style={{ color: colors.accent }}>✓</Text>
            <Text style={[typography.body, { color: colors.textSecondary, flex: 1 }]}>{ui(text)}</Text>
          </FadeUp>
        ))}
      </Card>
      </FadeUp>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 24 }}>
        {cards.map((_, i) => (
          <PageDot key={i} active={index === i} />
        ))}
      </View>
      <Text style={[typography.caption, { color: colors.textSecondary, textAlign: "center", marginTop: 12 }]}>{ui("Swipe to change lesson")}</Text>
      </View>
      {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
    </ScreenContainer>
  );
}
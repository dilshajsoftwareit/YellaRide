import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import React, { useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';

import { AppButton, Card, IconBadge, ScreenContainer } from '../../components';
import { DriverWordmark } from '../../components/DriverWordmark';
import { IconName } from '../../components/Icon';
import { PageDot } from '../../components/guided/ProgressVisuals';
import { IntroKind, IntroScene } from '../../components/intro/IntroScenes';
import { FadeUp } from '../../components/ScreenMotion';
import { useTheme } from '../../hooks/useTheme';
import { AuthStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';

type Feature = { icon: IconName; title: string; body: string };
type SlideCopy = { title: string; body: string; features?: { title: string; body: string }[] };
type Copy = {
  language: string;
  skip: string;
  next: string;
  start: string;
  slides: [SlideCopy, SlideCopy, SlideCopy];
};

/** What each slide shows. The words live in COPY below, one set per language. */
const SLIDE_SETUP: { kind: IntroKind; icons?: IconName[] }[] = [
  { kind: 'taxi' },
  { kind: 'driver', icons: ['Clock', 'Coins', 'ShieldCheck'] },
  { kind: 'safety', icons: ['KeyRound', 'MapPin', 'ShieldAlert'] },
];

const COPY: Record<'en' | 'hi' | 'te', Copy> = {
  en: {
    language: 'English',
    skip: 'Skip',
    next: 'Continue',
    start: 'Get started',
    slides: [
      { title: 'Drive more.\nEarn more.', body: 'Join drivers earning better with every ride.' },
      {
        title: 'Welcome,\ndriver.',
        body: 'Take control of your time and earn on your own terms.',
        features: [
          { title: 'Flexible hours', body: 'Drive whenever you want.' },
          { title: 'Great earnings', body: 'More rides, more earnings.' },
          { title: 'Safe and secure', body: 'We have your back, always.' },
        ],
      },
      {
        title: 'Every ride.\nMore confidence.',
        body: 'Safety and support, whenever you need them.',
        features: [
          { title: 'Verify the rider', body: 'Confirm their trip OTP before starting.' },
          { title: 'Share the route', body: 'Keep a trusted contact informed.' },
          { title: 'Get help', body: 'Open SOS during a ride for assistance.' },
        ],
      },
    ],
  },
  hi: {
    language: 'हिन्दी',
    skip: 'छोड़ें',
    next: 'आगे बढ़ें',
    start: 'शुरू करें',
    slides: [
      {
        title: 'ज़्यादा चलाएँ।\nज़्यादा कमाएँ।',
        body: 'हर राइड के साथ बेहतर कमाने वाले ड्राइवरों से जुड़ें।',
      },
      {
        title: 'स्वागत है,\nड्राइवर।',
        body: 'अपने समय पर नियंत्रण रखें और अपनी शर्तों पर कमाएँ।',
        features: [
          { title: 'लचीले घंटे', body: 'जब चाहें तब चलाएँ।' },
          { title: 'बेहतरीन कमाई', body: 'ज़्यादा राइड, ज़्यादा कमाई।' },
          { title: 'सुरक्षित और भरोसेमंद', body: 'हम हमेशा आपके साथ हैं।' },
        ],
      },
      {
        title: 'हर राइड।\nज़्यादा भरोसा।',
        body: 'सुरक्षा और सहायता, जब भी ज़रूरत हो।',
        features: [
          { title: 'राइडर की पुष्टि करें', body: 'ट्रिप शुरू करने से पहले उनका OTP जाँचें।' },
          { title: 'रूट साझा करें', body: 'किसी भरोसेमंद व्यक्ति को जानकारी देते रहें।' },
          { title: 'मदद पाएँ', body: 'राइड के दौरान सहायता के लिए SOS खोलें।' },
        ],
      },
    ],
  },
  te: {
    language: 'తెలుగు',
    skip: 'దాటవేయి',
    next: 'కొనసాగించండి',
    start: 'ప్రారంభించండి',
    slides: [
      {
        title: 'ఎక్కువ నడపండి.\nఎక్కువ సంపాదించండి.',
        body: 'ప్రతి రైడ్‌తో మెరుగ్గా సంపాదిస్తున్న డ్రైవర్లతో చేరండి.',
      },
      {
        title: 'స్వాగతం,\nడ్రైవర్.',
        body: 'మీ సమయాన్ని మీ చేతుల్లో ఉంచుకోండి, మీ షరతులపై సంపాదించండి.',
        features: [
          { title: 'సౌకర్యవంతమైన సమయాలు', body: 'మీకు నచ్చినప్పుడు నడపండి.' },
          { title: 'మంచి సంపాదన', body: 'ఎక్కువ రైడ్లు, ఎక్కువ సంపాదన.' },
          { title: 'సురక్షితం, భద్రం', body: 'మేము ఎల్లప్పుడూ మీకు తోడుగా ఉంటాము.' },
        ],
      },
      {
        title: 'ప్రతి రైడ్.\nమరింత నమ్మకం.',
        body: 'మీకు అవసరమైనప్పుడల్లా భద్రత, సహాయం.',
        features: [
          { title: 'రైడర్‌ను ధృవీకరించండి', body: 'ప్రారంభించే ముందు వారి ట్రిప్ OTP నిర్ధారించండి.' },
          { title: 'మార్గాన్ని షేర్ చేయండి', body: 'నమ్మకమైన వ్యక్తికి తెలియజేస్తూ ఉండండి.' },
          { title: 'సహాయం పొందండి', body: 'రైడ్ సమయంలో సహాయం కోసం SOS తెరవండి.' },
        ],
      },
    ],
  },
};

export function WelcomeScreen({
  navigation,
}: NativeStackScreenProps<AuthStackParamList, 'Welcome'>) {
  const { colors, typography } = useTheme();
  const { height } = useWindowDimensions();
  const language = useAppStore((s) => s.language);
  const copy = COPY[language as keyof typeof COPY] ?? COPY.en;
  const sceneHeight = Math.min(280, Math.max(210, Math.round(height * 0.3)));
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const pager = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const lastSlide = SLIDE_SETUP.length - 1;

  const go = (i: number) => {
    setIndex(i);
    pager.current?.scrollTo({ x: i * width, animated: true });
  };
  const changeIndex = (next: number) => {
    if (next !== index) void Haptics.selectionAsync().catch(() => undefined);
    setIndex(next);
  };

  return (
    <ScreenContainer
      sceneVariant="welcome"
      scroll={false}
      contentStyle={{ padding: 0 }}
      footer={
        <AppButton
          label={index === lastSlide ? copy.start : copy.next}
          onPress={() => (index === lastSlide ? navigation.navigate('Login') : go(index + 1))}
        />
      }
    >
      <View
        style={{ paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'space-between' }}
      >
        <AppButton
          label={copy.language}
          icon="Globe"
          variant="ghost"
          onPress={() => navigation.navigate('Language', { nextRoute: 'Welcome' })}
        />
        <AppButton label={copy.skip} variant="ghost" onPress={() => navigation.navigate('Login')} />
      </View>
      <View style={{ flex: 1 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 ? (
          <ScrollView
            ref={pager}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            scrollEventThrottle={16}
            onScroll={(e) => {
              // Dots follow the swipe instead of waiting for it to settle.
              const next = Math.round(e.nativeEvent.contentOffset.x / width);
              if (next !== index && next >= 0 && next <= lastSlide) changeIndex(next);
            }}
            onMomentumScrollEnd={(e) =>
              changeIndex(Math.round(e.nativeEvent.contentOffset.x / width))
            }
          >
            {SLIDE_SETUP.map((setup, i) => {
              const slide = copy.slides[i];
              const features: Feature[] | undefined = slide.features?.map((f, j) => ({
                icon: setup.icons?.[j] ?? 'ShieldCheck',
                title: f.title,
                body: f.body,
              }));
              // Changing the key when a slide becomes active replays its entrance.
              const phase = index === i ? 'on' : 'off';
              return (
                <View key={setup.kind} style={{ width }}>
                  <ScrollView
                    contentContainerStyle={{
                      paddingHorizontal: 20,
                      paddingVertical: 8,
                      flexGrow: 1,
                      justifyContent: 'center',
                      gap: 18,
                    }}
                    showsVerticalScrollIndicator={false}
                  >
                    {i === 0 ? (
                      <View style={{ alignItems: 'center', paddingBottom: 4 }}>
                        <DriverWordmark />
                      </View>
                    ) : null}
                    <FadeUp key={`scene-${phase}`} distance={24}>
                      <IntroScene kind={setup.kind} height={sceneHeight} />
                    </FadeUp>
                    <FadeUp key={`copy-${phase}`} delay={120} style={{ gap: 8 }}>
                      <Text
                        accessibilityRole="header"
                        style={[
                          typography.display,
                          { color: colors.textPrimary, fontSize: 34, lineHeight: 44 },
                        ]}
                      >
                        {slide.title}
                      </Text>
                      <Text style={[typography.body, { color: colors.textSecondary, fontSize: 15, lineHeight: 22 }]}>
                        {slide.body}
                      </Text>
                    </FadeUp>
                    {features ? (
                      <Card padding={6} style={{ gap: 0 }}>
                        {features.map((item, j) => (
                          <FadeUp key={`${item.icon}-${phase}`} delay={240 + j * 90} distance={12}>
                            <View
                              style={{
                                flexDirection: 'row',
                                gap: 14,
                                alignItems: 'center',
                                paddingVertical: 12,
                                paddingHorizontal: 12,
                                borderBottomWidth: j === features.length - 1 ? 0 : 1,
                                borderColor: colors.borderStrong,
                              }}
                            >
                              <IconBadge icon={item.icon} tone="primary" size={44} />
                              <View style={{ flex: 1, gap: 2 }}>
                                <Text style={[typography.bodyStrong, { color: colors.textPrimary }]}>
                                  {item.title}
                                </Text>
                                <Text style={[typography.caption, { color: colors.textSecondary }]}>
                                  {item.body}
                                </Text>
                              </View>
                            </View>
                          </FadeUp>
                        ))}
                      </Card>
                    ) : null}
                  </ScrollView>
                </View>
              );
            })}
          </ScrollView>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, padding: 16 }}>
        {SLIDE_SETUP.map((setup, i) => (
          <Pressable
            key={setup.kind}
            accessibilityRole="button"
            accessibilityLabel={`${i + 1} / ${SLIDE_SETUP.length}`}
            hitSlop={10}
            onPress={() => go(i)}
          >
            <PageDot active={index === i} />
          </Pressable>
        ))}
      </View>
    </ScreenContainer>
  );
}

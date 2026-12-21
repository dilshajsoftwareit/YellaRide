import { useUiText } from '../../i18n/useUiText';
import React, { useRef, useState } from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon, IconName } from '../../components/Icon';
import { UrbanHero, UrbanWordmark, urban } from '../../components/auth/UrbanAuthLayout';
import { AuthStackParamList } from '../../navigation/types';
import { useAppStore } from '../../store/useAppStore';

type SlideCopy = { title: string; body: string; features?: { title: string; body: string }[] };
type Copy = {
  language: string;
  skip: string;
  next: string;
  start: string;
  slides: [SlideCopy, SlideCopy, SlideCopy];
};

/** What each slide shows. The words live in COPY below, one set per language. */
const SLIDE_SETUP: { kind: string; icons?: IconName[] }[] = [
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
      { title: 'Drive your future\nforward.', body: 'Join YellaRide and turn every journey into an opportunity.' },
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

export function WelcomeScreen({ navigation }: NativeStackScreenProps<AuthStackParamList, 'Welcome'>) {
  const ui = useUiText();
  const language = useAppStore((s) => s.language);
  const copy = COPY[language as keyof typeof COPY] ?? COPY.en;
  const [index, setIndex] = useState(0);
  const { width } = useWindowDimensions();
  const pager = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const pageCount = copy.slides.length;
  const go = (next: number) => {
    const target = Math.max(0, Math.min(pageCount - 1, next));
    pager.current?.scrollTo({ x: target * width, animated: true });
    setIndex(target);
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: urban.navy }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 10 }}>
        <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Language', { nextRoute: 'Welcome' })} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, padding: 8 }}>
          <Icon name="Globe" color="#FFFFFF" size={18} /><Text style={{ color: '#FFFFFF', fontWeight: '600' }}>{copy.language}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Login')} style={{ padding: 10 }}><Text style={{ color: '#D5E2F0', fontWeight: '600' }}>{copy.skip}</Text></Pressable>
      </View>
      <ScrollView ref={pager} horizontal pagingEnabled bounces={false} showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setIndex(Math.max(0, Math.min(pageCount - 1, Math.round(e.nativeEvent.contentOffset.x / width))))}
        style={{ flex: 1 }} contentContainerStyle={{ alignItems: 'stretch' }}>
        {copy.slides.map((slide, i) => (
          <ScrollView key={i} style={{ width }} contentContainerStyle={{ flexGrow: 1, paddingBottom: 20 }} showsVerticalScrollIndicator={false} nestedScrollEnabled>
            {i === 0 ? <UrbanHero><View style={{ paddingTop: 24, paddingBottom: 160 }}><UrbanWordmark /></View></UrbanHero> : <View style={{ alignItems: 'center', paddingVertical: 24 }}><UrbanWordmark compact /></View>}
            <View style={{ paddingHorizontal: 26, paddingTop: 22, gap: 16 }}>
              <Text accessibilityRole="header" style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 32, lineHeight: 40, textAlign: 'center' }}>
                {i === 0 && language === 'en' ? <>Drive your future <Text style={{ color: urban.yellow }}>forward.</Text></> : slide.title}
              </Text>
              <Text style={{ color: '#CBD9EA', fontSize: 16, lineHeight: 24, textAlign: 'center' }}>{slide.body}</Text>
              {slide.features?.map((feature, j) => <View key={feature.title} style={{ flexDirection: 'row', paddingVertical: 12, gap: 14, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#3A5575' }}>
                <Icon name={SLIDE_SETUP[i].icons?.[j] ?? 'ShieldCheck'} color={urban.yellow} size={25} />
                <View style={{ flex: 1, gap: 4 }}><Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '700' }}>{feature.title}</Text><Text style={{ color: '#CBD9EA', fontSize: 14 }}>{feature.body}</Text></View>
              </View>)}
            </View>
          </ScrollView>
        ))}
      </ScrollView>
      <View style={{ gap: 12, paddingHorizontal: 24, paddingVertical: 14 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 7 }}>
          {Array.from({ length: pageCount }, (_, i) => <Pressable key={i} accessibilityRole="button" accessibilityLabel={`Page ${i + 1}`} onPress={() => go(i)} hitSlop={8}><View style={{ height: 4, width: i === index ? 24 : 9, backgroundColor: i === index ? urban.yellow : '#55708D', borderRadius: 3 }} /></Pressable>)}
        </View>
        <Pressable accessibilityRole="button" onPress={() => index === pageCount - 1 ? navigation.navigate('Login') : go(index + 1)} style={{ backgroundColor: urban.yellow, borderRadius: 16, minHeight: 56, justifyContent: 'center', alignItems: 'center', flexDirection: 'row', gap: 12 }}>
          <Text style={{ color: urban.navy, fontSize: 17, fontWeight: '700' }}>{index === pageCount - 1 ? copy.start : copy.next}</Text><Icon name="ArrowRight" size={20} color={urban.navy} />
        </Pressable>
        {index > 0 ? <Pressable accessibilityRole="button" onPress={() => go(index - 1)} style={{ padding: 8, alignSelf: 'center' }}><Text style={{ color: '#FFFFFF' }}>{ui("Back")}</Text></Pressable> : null}
      </View>
    </SafeAreaView>
  );
}

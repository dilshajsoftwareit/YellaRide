import { usePageStyle } from '../../theme/AppBackground';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { LocalizedPressable as Pressable, LocalizedText as Text } from '../../i18n/Localized';
import type { RootStackParamList } from '../../navigation/types';
import { useDay31Reward } from '../../services/day31Reward';

const navy = '#0B1F3A';
const blue = '#4FB3F6';
const days = Array.from({ length: 30 }, (_, i) => i + 1);
const angle = 2 * Math.PI / days.length;
const slice = `M100 100 L100 1 A99 99 0 0 1 ${100 + 99 * Math.sin(angle)} ${100 - 99 * Math.cos(angle)} Z`;

function ProgressRing({ count }: { count: number }) {
  return (
    <View style={styles.ring}>
      <Svg width="100%" height="100%" viewBox="0 0 200 200">
        {days.map(day => (
          <Path key={day} d={slice} transform={`rotate(${(day - 1) * 12} 100 100)`}
            fill={day <= count ? blue : '#D6E8FA'} stroke="#FFFFFF" strokeWidth={2} />
        ))}
        <Circle cx={100} cy={100} r={60} fill="#FFFFFF" />
      </Svg>
      <View style={styles.center}>
        <Text maxFontSizeMultiplier={1.25} style={styles.total}>{count}/30</Text>
        <Text maxFontSizeMultiplier={1.25} style={styles.caption}>DAYS DONE</Text>
      </View>
    </View>
  );
}

type Props = NativeStackScreenProps<RootStackParamList, 'RideStreak'>;

export default function RideStreakScreen({ navigation }: Props) {
  const pageStyle = usePageStyle();
  const { reward, claiming, claimReward, failed } = useDay31Reward();
  const count = reward?.currentStreak ?? 0;

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.screen, pageStyle]}>
      <StatusBar style="dark" />
      <SafeAreaView edges={['top']} style={[styles.statusBar, pageStyle]} />
      <ScrollView style={[styles.screen, pageStyle]} contentContainerStyle={styles.content}>
        <View style={[styles.header, pageStyle]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back to Home"
            onPress={() => navigation.goBack()} style={styles.back}>
            <Ionicons name="arrow-back" size={26} color={navy} />
          </Pressable>
          <Text style={styles.title}>🔥 30-Day Ride Streak</Text>
          <Text style={styles.headerSubtitle}>Complete one ride every day!</Text>
          {reward && (
            <>
              <Text style={styles.count}>{count} / 30 Days</Text>
              <Text style={styles.hint}>Keep your streak alive</Text>
            </>
          )}
        </View>
        {!reward ? (
          <Text style={styles.subtitle}>{failed ? 'Unable to load ride streak.' : 'Loading…'}</Text>
        ) : (
          <View style={styles.body}>
            <Text style={[styles.heading, styles.month]}>Your Monthly Progress</Text>
            <Text style={styles.subtitle}>{count} completed {count === 1 ? 'day' : 'days'}</Text>
            <ProgressRing count={count} />
            <Text style={styles.heading}>30-Day Calendar</Text>
            {Array.from({ length: 6 }, (_, row) => (
              <View key={row} style={styles.row}>
                {days.slice(row * 5, row * 5 + 5).map(day => {
                  const done = day <= count;
                  return (
                    <View key={day} accessible accessibilityLabel={`Day ${day}, ${done ? 'completed' : 'remaining'}`}
                      style={[styles.tile, done ? styles.completed : styles.remaining]}>
                      {done ? <Ionicons name="checkmark-circle-outline" size={22} color={navy} />
                        : <Text style={styles.number}>{day}</Text>}
                      <Text style={[styles.day, done && styles.dark]}>{done ? `Day ${day}` : 'Day'}</Text>
                    </View>
                  );
                })}
              </View>
            ))}
            {reward.status === 'unlocked' && (
              <>
                <Text style={[styles.heading, styles.month]}>Reward unlocked! Claim ₹100 OFF</Text>
                <Pressable accessibilityRole="button" disabled={claiming} onPress={claimReward} style={styles.claim}>
                  <Text style={styles.number}>Claim ₹100 OFF</Text>
                </Pressable>
              </>
            )}
            {reward.status === 'claimed' && <Text style={styles.subtitle}>Reward claimed</Text>}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },
  statusBar: { backgroundColor: blue },
  content: { paddingBottom: 32 },
  header: {
    paddingHorizontal: 16, paddingBottom: 20, gap: 6, backgroundColor: blue,
    borderBottomLeftRadius: 20, borderBottomRightRadius: 20,
  },
  back: { width: 44, height: 44, justifyContent: 'center' },
  title: { fontSize: 22, fontWeight: '700', color: navy },
  headerSubtitle: { color: navy, fontSize: 15 },
  count: { color: navy, fontSize: 30, fontWeight: '700', marginTop: 6 },
  hint: { color: navy, fontSize: 13 },
  body: { paddingHorizontal: 16, gap: 8 },
  heading: { color: navy, fontSize: 18, fontWeight: '700', marginBottom: 4 },
  month: { textAlign: 'center', marginTop: 20 },
  subtitle: { textAlign: 'center', color: '#5F6B7A', fontSize: 14, marginVertical: 4 },
  ring: { width: 200, maxWidth: '100%', aspectRatio: 1, alignSelf: 'center', marginTop: 12, marginBottom: 16 },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  total: { color: navy, fontWeight: '700', fontSize: 26 },
  caption: { fontSize: 11, color: '#58697E', marginTop: 4 },
  row: { flexDirection: 'row', gap: 8 },
  tile: {
    flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center',
    paddingVertical: 9, gap: 3, borderRadius: 9, backgroundColor: '#EAF2FB',
  },
  completed: { backgroundColor: blue },
  remaining: { borderWidth: 1, borderColor: '#D6E3F3' },
  number: { fontSize: 17, fontWeight: '600', color: navy, textAlign: 'center' },
  day: { color: '#58697E', fontSize: 11, textAlign: 'center' },
  dark: { color: navy },
  claim: { backgroundColor: blue, padding: 14, borderRadius: 28 },
});

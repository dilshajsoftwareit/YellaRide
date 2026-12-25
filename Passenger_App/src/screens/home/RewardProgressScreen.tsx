import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import type { RootStackParamList } from '../../navigation/types';
import { useRewardProgress } from '../../services/useRewardProgress';
import type { RewardDay } from '../../services/rewards';
import { useAppTheme } from '../../theme/ThemeProvider';

type Props = NativeStackScreenProps<RootStackParamList, 'RewardProgress'>;

// Each arc represents its own calendar date, beginning at twelve o'clock.
const point = (angle: number) => [100 + 79 * Math.sin(angle), 100 - 79 * Math.cos(angle)].join(' ');
const arcs = Array.from({ length: 28 }, (_, i) => {
  const step = Math.PI * 2 / 28;
  return 'M ' + point(i * step + 0.011) + ' A 79 79 0 0 1 ' + point((i + 1) * step - 0.011);
});

export default function RewardProgressScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { profileTheme: { reward, rewardGold, navy } } = useAppTheme();
  const { data, failed, message, retry } = useRewardProgress();
  const ink = { color: navy };
  const fill = (day: RewardDay) => reward[day];
  const days = data.weeks.flatMap(week => week.days);

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + 8, backgroundColor: reward.header }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => navigation.goBack()} style={styles.back}>
          <Ionicons name="arrow-back" color={navy} size={25} />
        </Pressable>
        <View style={styles.titles}>
          <Text style={[styles.heading, ink]}>{data.completedDays} / 28 Days</Text>
          <Text style={[styles.subtitle, ink]}>Keep your streak alive</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]}>
        <Text style={[styles.section, styles.center, ink]}>Your Reward Progress</Text>
        <View style={styles.ring} accessible accessibilityLabel={data.completedDays + ' of 28 days done'}>
          <Svg width="100%" height="100%" viewBox="0 0 200 200">
            {arcs.map((d, i) => (
              <Path key={i} d={d} fill="none" stroke={fill(days[i])} strokeWidth={37} />
            ))}
          </Svg>
          <View style={styles.ringText}>
            <Text style={[styles.heading, ink]}>{data.completedDays}/28</Text>
            <Text style={[styles.caption, ink]}>DAYS DONE</Text>
          </View>
        </View>
        {failed && (
          <Pressable accessibilityRole="button" onPress={() => retry.current()} style={styles.retry}>
            <Text style={[styles.center, ink]}>Couldn’t refresh progress. Tap to retry.</Text>
          </Pressable>
        )}
        {!!message && <Text accessibilityLiveRegion="polite" style={[styles.center, ink]}>{message}</Text>}
        <Text style={[styles.section, ink]}>28-Day Calendar</Text>
        {data.weeks.map((week, row) => (
          <View key={row} style={styles.week}>
            <Text style={[styles.weekTitle, ink]}>Week {row + 1} · <Text style={{ color: rewardGold }}>₹25</Text></Text>
            <View style={styles.row}>
              {week.days.map((day, col) => {
                const number = row * 7 + col + 1;
                const done = day === 'completed';
                const prize = col === 6;
                const status = prize ? (week.unlocked ? ', ₹25 credited' : ', ₹25 locked') : '';
                return (
                  <View key={number} accessible accessibilityLabel={'Day ' + number + ', ' + day + status}
                    style={[styles.tile, { backgroundColor: fill(day), borderColor: reward.border }]}>
                    <Text style={[styles.number, ink, done && styles.doneNumber]}>{number}</Text>
                    {prize ? (
                      <View style={styles.prize}>
                        <View style={styles.icons}>
                          <Ionicons name={week.unlocked ? 'lock-open' : 'lock-closed'} size={13} color={rewardGold} />
                          {done && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                        </View>
                        <Text style={[styles.amount, { color: rewardGold }]}>₹25</Text>
                      </View>
                    ) : done ? (
                      <Ionicons name="checkmark-circle-outline" color="#FFFFFF" size={19} />
                    ) : <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.small, ink]}>Day</Text>}
                  </View>
                );
              })}
            </View>
          </View>
        ))}
        <View style={[styles.summary, { borderColor: reward.border }]}>
          <View style={styles.total}>
            <Text style={[styles.section, ink]}>Total earned</Text>
            <Text style={[styles.totalAmount, ink]}>₹{data.earned}</Text>
          </View>
          <Text style={[styles.expiry, ink]}>
            {data.expiry ? 'Unused rewards expire at the end of ' + data.expiry + ' (IST).' : 'Unused rewards expire 7 days after you complete Week 4.'}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingBottom: 18,
    borderBottomLeftRadius: 22, borderBottomRightRadius: 22 },
  back: { height: 44, width: 44, justifyContent: 'center', alignItems: 'center' },
  titles: { flex: 1, gap: 4 },
  heading: { fontWeight: '800', fontSize: 27 },
  subtitle: { fontSize: 14 },
  content: { paddingHorizontal: 16, paddingTop: 20, width: '100%', maxWidth: 580, alignSelf: 'center' },
  section: { fontSize: 19, fontWeight: '700' },
  center: { textAlign: 'center' },
  ring: { alignSelf: 'center', width: '54%', maxWidth: 202, aspectRatio: 1, marginVertical: 18 },
  ringText: { ...StyleSheet.absoluteFill, justifyContent: 'center', alignItems: 'center' },
  caption: { fontSize: 11, marginTop: 3, letterSpacing: 0.5 },
  retry: { paddingVertical: 10 },
  week: { marginTop: 12, gap: 6 },
  weekTitle: { fontSize: 14, fontWeight: '700' },
  row: { flexDirection: 'row', gap: 5 },
  tile: { flex: 1, minWidth: 0, minHeight: 64, paddingVertical: 4, borderWidth: 1, borderRadius: 11,
    alignItems: 'center', justifyContent: 'center', gap: 2 },
  number: { fontSize: 16, fontWeight: '800' },
  doneNumber: { fontSize: 14, backgroundColor: '#FFFFFF', paddingHorizontal: 5, borderRadius: 8, overflow: 'hidden' },
  small: { fontSize: 10 },
  prize: { alignItems: 'center' },
  icons: { flexDirection: 'row', alignItems: 'center' },
  amount: { fontSize: 12, fontWeight: '800' },
  summary: { borderRadius: 18, borderWidth: 1, padding: 16, marginTop: 22, backgroundColor: '#FFFFFFEE' },
  total: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalAmount: { fontSize: 25, fontWeight: '800' },
  expiry: { marginTop: 6, fontSize: 13, lineHeight: 19 },
});

import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useRewardProgress } from '../../services/useRewardProgress';
import { spacing } from '../../theme/colors';

const brown = '#643F03';
const dots = { pending: '#DBC28B', completed: '#C98A00' };
const gift = require('../../../assets/rewards/weekly-gift.png');

export default function RewardCard({ onOpen }: { onOpen: () => void }) {
  const { data, message } = useRewardProgress();
  const { width } = useWindowDimensions();
  const [measured, setMeasured] = useState(0);
  const w = measured || width - spacing.md * 2;
  const scale = Math.min(w / 400, 1.4);
  const dot = 7.4 * scale;

  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`View 28-Day Reward, ${data.completedDays} days done`} onPress={onOpen} style={styles.card} onLayout={event => setMeasured(event.nativeEvent.layout.width)}>
      <View style={[styles.hero, { minHeight: 110 * scale, paddingLeft: w * 0.048 }]}>
        <View style={styles.copy}>
          <View style={styles.row}>
            <Ionicons name="lock-closed-outline" size={19 * scale} color={brown} />
            <Text style={[styles.title, { fontSize: 17 * scale }]}>28-Day Reward</Text>
          </View>
          <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.headline, { fontSize: 36 * scale }]}>Earn up to ₹100</Text>
          <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.text, { fontSize: 17 * scale }]}>1 ride daily for 7 days = ₹25</Text>
        </View>
        <Image accessible={false} source={gift} resizeMode="contain" style={[styles.gift, { height: 103 * scale }]} />
      </View>
      <View style={styles.divider} />
      <View style={[styles.weeks, { paddingVertical: 9 * scale }]}>
        {[0, 1, 2, 3].map(index => {
          const week = data.weeks[index];
          return (
            <View key={index} style={[styles.week, index > 0 && styles.separator]}>
              <View style={styles.weekLabel}>
                <Text style={[styles.title, { fontSize: 13 * scale }]}>Week {index + 1}</Text>
                {week.unlocked && (
                  <Ionicons name="checkmark" color={dots.completed} size={13 * scale}
                    style={{ position: 'absolute', right: -15 * scale }} accessibilityLabel="Week completed" />
                )}
              </View>
              <Text style={[styles.prize, { fontSize: 19 * scale }]}>₹25</Text>
              <View style={[styles.days, { gap: 3 * scale, marginTop: 5 * scale }]}>
                {week.days.map((day, i) => (
                  <View key={i} accessible accessibilityLabel={'Day ' + (index * 7 + i + 1) + ', ' + day}
                    style={{ backgroundColor: dots[day], width: dot, height: dot, borderRadius: dot / 2 }} />
                ))}
              </View>
            </View>
          );
        })}
      </View>
      {!!message && <Text accessibilityLiveRegion="polite" style={styles.notice}>{message}</Text>}
      <View style={[styles.footer, { minHeight: 34 * scale, marginBottom: 7 * scale }]}>
        <Ionicons name="lock-closed-outline" size={17 * scale} color={brown} />
        <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.footerText, { fontSize: 11 * scale }]}>
          Credited automatically each week. Use within 7 days after Week 4.
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { width: '100%', backgroundColor: '#FFF3CC', borderRadius: 20, borderWidth: 1, borderColor: '#ECD298' },
  hero: { flexDirection: 'row', alignItems: 'center' },
  copy: { width: '68%', gap: 2, paddingVertical: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  title: { color: brown, fontWeight: '600' },
  headline: { color: brown, fontWeight: '900', letterSpacing: -0.8 },
  text: { color: brown, fontWeight: '500' },
  gift: { width: '31%', transform: [{ scaleX: -1 }, { rotate: '-8deg' }] },
  divider: { height: 1, backgroundColor: '#EAD5A4', marginHorizontal: '2.5%' },
  weeks: { flexDirection: 'row', paddingHorizontal: '0.6%' },
  weekLabel: { alignSelf: 'center', justifyContent: 'center' },
  week: { flex: 1, alignItems: 'center', paddingVertical: 2 },
  separator: { borderLeftWidth: 1, borderColor: '#EED9AA' },
  prize: { color: brown, fontWeight: '900' },
  days: { flexDirection: 'row', justifyContent: 'center' },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    marginHorizontal: '2.5%', paddingHorizontal: 8, borderRadius: 999, backgroundColor: '#EED6A8' },
  footerText: { color: brown, flexShrink: 1, textAlign: 'center' },
  notice: { color: brown, textAlign: 'center', marginBottom: 8, fontWeight: '600' },
});

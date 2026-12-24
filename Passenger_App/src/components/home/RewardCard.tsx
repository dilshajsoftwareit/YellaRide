import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { LocalizedPressable as Pressable, LocalizedText as Text } from '../../i18n/Localized';
import type { Day31Reward } from '../../services/day31Reward';
import { spacing } from '../../theme/colors';

type Props = Day31Reward & {
  requiredDays: number;
  rewardAmount: number;
  onOpen: () => void;
  onClaim: () => void;
  claiming?: boolean;
};

export default function RewardCard({
  currentStreak, requiredDays, rewardAmount, status, onOpen, onClaim, claiming = false,
}: Props) {
  const locked = status === 'locked';
  const unlocked = status === 'unlocked';
  const disabled = !unlocked || claiming;
  const label = locked ? `Complete ${requiredDays} days to unlock`
    : unlocked ? `Claim ₹${rewardAmount} OFF` : 'Reward claimed';

  return (
    <View style={styles.card}>
      <Pressable style={[StyleSheet.absoluteFill, { zIndex: 1 }]} accessibilityRole="button" accessibilityLabel="View ride streak" onPress={onOpen} />
      <View pointerEvents="none" style={styles.row}>
        <Ionicons name={locked ? 'lock-closed-outline' : 'lock-open-outline'} size={19} color="#8A6100" />
        <Text style={styles.title}>Day {requiredDays + 1} Special Reward</Text>
      </View>
      <Text style={styles.amount}>₹{rewardAmount} OFF</Text>
      {locked && (
        <Text style={styles.body}>Complete {requiredDays} consecutive days to unlock your reward.</Text>
      )}
      <View>
        <Text style={styles.body}>{currentStreak}/{requiredDays} days completed</Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.min(100, currentStreak / requiredDays * 100)}%` }]} />
        </View>
      </View>
      <Pressable
        pointerEvents={unlocked ? "auto" : "none"}
        accessible={unlocked}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled, busy: claiming }}
        disabled={disabled}
        onPress={onClaim}
        style={[styles.row, styles.button, unlocked && styles.active]}
      >
        {locked && <Ionicons name="lock-closed-outline" size={15} color="#6B5521" />}
        <Text style={[styles.label, unlocked && styles.white]}>{label}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: '100%', backgroundColor: '#FFF3C4', borderRadius: 20, padding: spacing.md, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flexShrink: 1, fontSize: 16, fontWeight: '600', color: '#111111' },
  amount: { fontSize: 28, fontWeight: '700', color: '#9A6700' },
  body: { fontSize: 14, color: '#6B5A2E' },
  track: { marginTop: 6, backgroundColor: '#D9CBA6', borderRadius: 2 },
  fill: { height: 4, borderRadius: 2, backgroundColor: '#9A6700' },
  button: {
    minHeight: 48, borderRadius: 999, backgroundColor: '#D9CBA6',
    justifyContent: 'center', paddingVertical: spacing.sm, paddingHorizontal: 12,
  },
  label: { flexShrink: 1, textAlign: 'center', fontSize: 15, fontWeight: '600', color: '#6B5521' },
  active: { zIndex: 2, backgroundColor: '#9A6700' },
  white: { color: '#FFFFFF' },
});

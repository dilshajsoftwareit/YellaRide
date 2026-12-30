import React from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Circle } from 'react-native-svg';
import { Icon } from '../Icon';

type Props = {
  uri?: string;
  checking: boolean;
  verified: boolean;
  failed: boolean;
  onPress: () => void;
};

function Portrait() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 144 144">
      <Circle cx="72" cy="72" r="72" fill="#EAF2FF" />
      <Path d="M13 145Q20 110 53 105L72 115L91 105Q124 110 131 145" fill="#2462BE" />
      <Path d="M57 87V105Q72 125 87 105V87" fill="#C6835C" />
      <Path
        d="M45 55Q34 51 40 67Q41 72 46 72Q50 94 72 99Q94 94 98 72Q103 72 104 67Q110 51 99 55V39H45Z"
        fill="#E8A779"
      />
      <Path
        d="M44 59Q31 24 59 20Q76 8 95 24Q112 30 100 59L94 43Q79 46 60 36Q57 44 49 45Z"
        fill="#16345B"
      />
      <Path
        d="M53 52Q58 49 64 52M80 52Q86 49 91 52M64 79Q72 86 80 79"
        stroke="#593C36"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />
      <Circle cx="59" cy="60" r="2.7" fill="#162D49" />
      <Circle cx="85" cy="60" r="2.7" fill="#162D49" />
      <Path
        d="M72 61L69 70H74"
        stroke="#B76D49"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      <Path d="M54 104Q72 127 90 104" stroke="white" strokeWidth="4" fill="none" />
    </Svg>
  );
}

export function LivePhotoPreview({ uri, checking, verified, failed, onPress }: Props) {
  const done = verified && !checking && !failed;
  const accent = done ? '#087552' : failed ? '#B42318' : '#083D91';
  const label = checking
    ? 'Checking your photo?'
    : done || uri
      ? 'Retake live photo'
      : 'Take live photo';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={checking}
      onPress={onPress}
      style={({ pressed }) => [styles.container, { opacity: pressed ? 0.75 : 1 }]}
    >
      <View style={[styles.ring, { borderColor: accent, borderStyle: uri ? 'solid' : 'dashed' }]}>
        <View style={styles.crop}>
          {uri ? (
            <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          ) : (
            <Portrait />
          )}
          {checking && (
            <View style={styles.overlay}>
              <ActivityIndicator size="large" color="white" />
            </View>
          )}
        </View>
        <View style={[styles.badge, { backgroundColor: accent }]}>
          <Icon name={done ? 'CheckCircle2' : 'Camera'} color="white" size={22} />
        </View>
      </View>
      <Text accessibilityLiveRegion="polite" style={[styles.label, { color: accent }]}>
        {label}
      </Text>
      {!checking && !failed && (
        <Text style={styles.hint}>
          {done
            ? 'Live photo verified'
            : 'Look straight ahead in good light. Keep your whole face visible.'}
        </Text>
      )}
    </Pressable>
  );
}
const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: 9, paddingVertical: 4 },
  ring: { width: 156, height: 156, borderRadius: 78, padding: 5, borderWidth: 2, marginBottom: 4 },
  crop: { flex: 1, borderRadius: 72, overflow: 'hidden', backgroundColor: '#EAF2FF' },
  overlay: {
    position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
    backgroundColor: 'rgba(10,32,65,0.48)',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    right: 0,
    bottom: 2,
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 3,
    borderColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: 17, fontWeight: '700' },
  hint: { fontSize: 14, lineHeight: 20, textAlign: 'center', maxWidth: 260, color: '#526176' },
});

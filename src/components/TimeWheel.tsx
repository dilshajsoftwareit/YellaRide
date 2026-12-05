import { LocalizedText as Text, LocalizedPressable as Pressable } from '../i18n/Localized';
import { useAppTheme } from '../theme/ThemeProvider';
import { useEffect, useRef, useState, type ElementRef } from 'react';
import { View, StyleSheet, ScrollView, type NativeSyntheticEvent, type NativeScrollEvent } from 'react-native';
import { formatDay } from '../services/scheduled';
import { colors } from '../theme/colors';
import { themedStyles } from '../theme/runtime';

const ITEM_H = 44;
const ROWS = 5; // visible rows in a wheel (the middle one is selected)
const MINUTE_STEP = 1; // every minute: 00, 01, 02 ... 59
const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1));
const MINUTES = Array.from({ length: 60 / MINUTE_STEP }, (_, i) => String(i * MINUTE_STEP).padStart(2, '0'));
const AMPM = ['am', 'pm'];

// One scrolling column. It snaps to a row; the row in the middle is the chosen one.
function Wheel({ items, index, onChange, width }: {
  items: string[];
  index: number;
  onChange: (i: number) => void;
  width: number;
}) {
  const ref = useRef<ElementRef<typeof ScrollView>>(null);

  // Start on the chosen row. The parent remounts the wheel each time the sheet opens.
  useEffect(() => {
    const t = setTimeout(() => ref.current?.scrollTo({ y: index * ITEM_H, animated: false }), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.max(0, Math.min(items.length - 1, Math.round(e.nativeEvent.contentOffset.y / ITEM_H)));
    if (i !== index) onChange(i);
  };

  return (
    <View style={{ width, height: ITEM_H * ROWS }}>
      <ScrollView
        ref={ref}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_H}
        snapToAlignment="start"
        decelerationRate="fast"
        scrollEventThrottle={16}
        onScroll={onScroll}
        contentContainerStyle={{ paddingVertical: ITEM_H * 2 }}
      >
        {items.map((label, i) => {
          const gap = Math.abs(i - index);
          return (
            <Pressable
              key={i}
              style={styles().wheelItem}
              onPress={() => ref.current?.scrollTo({ y: i * ITEM_H, animated: true })}
              accessibilityRole="button"
              accessibilityState={{ selected: i === index }}
            >
              <Text
                style={[styles().wheelText, i === index && styles().wheelTextOn, { opacity: gap === 0 ? 1 : gap === 1 ? 0.55 : 0.25 }]}
                translate={false}
                numberOfLines={1}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

type Props = {
  days: number[]; // midnight timestamps of the days that can be chosen
  initial: number; // the time the wheels start on
  onChange: (time: number) => void; // called with the chosen time whenever a wheel moves
  showDay?: boolean; // false hides the day column (the day is chosen somewhere else); days then holds that one day
};

// Day, hour, minute (every minute) and am/pm wheels.
export default function TimeWheel({ days, initial, onChange, showDay = true }: Props) {
  useAppTheme();
  const [dayIdx, setDayIdx] = useState(() => Math.max(0, days.indexOf(new Date(initial).setHours(0, 0, 0, 0))));
  const [hourIdx, setHourIdx] = useState(() => (new Date(initial).getHours() % 12 || 12) - 1);
  const [minIdx, setMinIdx] = useState(() => Math.min(MINUTES.length - 1, Math.floor(new Date(initial).getMinutes() / MINUTE_STEP)));
  const [pm, setPm] = useState(() => (new Date(initial).getHours() >= 12 ? 1 : 0));

  const picked = (() => {
    const d = new Date(days[dayIdx] ?? days[0] ?? Date.now());
    d.setHours(((hourIdx + 1) % 12) + 12 * pm, minIdx * MINUTE_STEP, 0, 0);
    return d.getTime();
  })();

  useEffect(() => {
    onChange(picked);
  }, [picked, onChange]);

  return (
    <View style={styles().wheels}>
      <View style={styles().band} pointerEvents="none" />
      {showDay ? <Wheel items={days.map((d) => formatDay(d))} index={dayIdx} onChange={setDayIdx} width={128} /> : null}
      <Wheel items={HOURS} index={hourIdx} onChange={setHourIdx} width={56} />
      <Wheel items={MINUTES} index={minIdx} onChange={setMinIdx} width={56} />
      <Wheel items={AMPM} index={pm} onChange={setPm} width={56} />
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  wheels: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  band: {
    position: 'absolute', left: 0, right: 0, top: ITEM_H * 2, height: ITEM_H,
    borderRadius: 10, backgroundColor: colors.powerLight,
  },
  wheelItem: { height: ITEM_H, alignItems: 'center', justifyContent: 'center' },
  wheelText: { fontSize: 19, color: colors.ink },
  wheelTextOn: { fontWeight: '700' },
}));
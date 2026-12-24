import { useAppTheme } from '../theme/ThemeProvider';
import { useState, useEffect, useRef, useLayoutEffect } from 'react';
import {
  View,
  Text,
  Image,
  Pressable,
  Animated,
  PanResponder,
  Alert,
  type PanResponderCallbacks,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Progress } from './merge';
import { range, shuffle, solution, clues } from './logic';
import { Button, Grid, Pop, navy, s } from './ui';
export type Finish = { failed: boolean; detail?: string };
export type Props = {
  size: number;
  rewardAttempt?: boolean;
  progress?: Progress;
  persist: (state?: Progress, finish?: Finish) => void;
  scroll: (on: boolean) => void;
};
const cell = (size: number) => ({ width: size, height: size, padding: 2 });
const face = (backgroundColor = 'white') => ({
  flex: 1,
  backgroundColor,
  borderRadius: 10,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
});
function Result({
  message,
  again,
  label = 'Restart',
}: {
  message: string;
  again: () => void;
  label?: string;
}) {
  return message ? <Text style={s.label}>{message}</Text> : <Button label={label} press={again} />;
}
const logo = require('../../assets/plan/logo-pin.png');
export function CompletedLogo({ width }: { width: number }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <Image source={logo} style={{ width, height: (width * 206) / 163 }} resizeMode="contain" />
      <Confetti />
    </View>
  );
}
function Confetti() {
  const { profileTheme: theme } = useAppTheme();
  const [y] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const anim = Animated.timing(y, { toValue: 280, duration: 1400, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [y]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        flexDirection: 'row',
        gap: 7,
        transform: [{ translateY: y }],
        opacity: y.interpolate({ inputRange: [0, 220, 280], outputRange: [1, 1, 0] }),
      }}
    >
      {range(16).map((i) => (
        <View
          key={i}
          style={{
            width: 7,
            height: 11,
            marginTop: (i * i) % 40,
            backgroundColor: [theme.fill, theme.accent, theme.soft][i % 3],
            transform: [{ rotate: i * 41 + 'deg' }],
          }}
        />
      ))}
    </Animated.View>
  );
}
function makeResponders(initial: PanResponderCallbacks[]) {
  let callbacks = initial;
  const responders = range(initial.length).map((i) =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: (e, g) => callbacks[i].onPanResponderGrant?.(e, g),
      onPanResponderMove: (e, g) => callbacks[i].onPanResponderMove?.(e, g),
      onPanResponderTerminate: (e, g) => callbacks[i].onPanResponderTerminate?.(e, g),
      onPanResponderRelease: (e, g) => callbacks[i].onPanResponderRelease?.(e, g),
    }),
  );
  return {
    responders,
    update: (next: PanResponderCallbacks[]) => {
      callbacks = next;
    },
  };
}
// Keep gesture state alive while dragging, including across countdown ticks.
export function useGestures(configs: PanResponderCallbacks[]) {
  const [gestures] = useState(() => makeResponders(configs));
  useLayoutEffect(() => gestures.update(configs), [gestures, configs]);
  return gestures.responders;
}
function scrambled() {
  let a = shuffle(range(18));
  while (a.some((v, i) => v === i)) a = shuffle(range(18));
  return a;
}
export function Puzzle({ size, persist, scroll, rewardAttempt }: Props) {
  const { profileTheme: theme } = useAppTheme();
  const [tiles, set] = useState(scrambled);
  const [selected, select] = useState(-1);
  const [dragging, drag] = useState(-1);
  const [offset] = useState(() => new Animated.ValueXY());
  const correct = tiles.filter((v, i) => v === i).length;
  const w = Math.floor((size * 0.8) / 3),
    h = (w * 3 * 206) / 163 / 6;
  function swap(i: number, j: number) {
    const a = [...tiles];
    [a[i], a[j]] = [a[j], a[i]];
    set(a);
    select(-1);
    if (a.every((v, k) => v === k)) persist();
  }
  function release() {
    scroll(true);
    drag(-1);
    offset.setValue({ x: 0, y: 0 });
  }
  const gestures = useGestures(
    tiles.map(
      (_, i): PanResponderCallbacks => ({
        onPanResponderGrant: () => {
          scroll(false);
          drag(i);
        },
        onPanResponderMove: (_, g) => offset.setValue({ x: g.dx, y: g.dy }),
        onPanResponderTerminate: release,
        onPanResponderRelease: (_, g) => {
          release();
          const x = (i % 3) + Math.round(g.dx / w),
            y = Math.floor(i / 3) + Math.round(g.dy / h);
          if (x < 0 || x >= 3 || y < 0 || y >= 6) return;
          const j = y * 3 + x;
          if (j !== i) swap(i, j);
          else if (selected >= 0) swap(selected, i);
          else select(i);
        },
      }),
    ),
  );
  return (
    <>
      <Text style={s.label}>{correct}/18 · Drag or tap two pieces to swap</Text>
      {correct === 18 ? (
        <CompletedLogo width={w * 3} />
      ) : (
        <View style={{ width: w * 3, flexDirection: 'row', flexWrap: 'wrap', backgroundColor: 'white' }}>
          {tiles.map((v, i) => {
            const pan = gestures[i];
            return (
              <Animated.View
                key={i}
                {...pan.panHandlers}
                style={{
                  width: w,
                  height: h,
                  overflow: 'hidden',
                  backgroundColor: 'white',
                  zIndex: dragging === i ? 2 : 0,
                  transform: dragging === i ? offset.getTranslateTransform() : [],
                }}
              >
                <Image
                  source={logo}
                  resizeMode="contain"
                  style={{
                    width: w * 3,
                    height: h * 6,
                    left: -(v % 3) * w,
                    top: -Math.floor(v / 3) * h,
                    position: 'absolute',
                  }}
                />
                <View
                  style={{
                    flex: 1,
                    borderWidth: selected === i || i === v ? 3 : 1,
                    borderColor: selected === i ? theme.accent : i === v ? '#078453' : theme.fill,
                  }}
                >
                  <Text
                    style={{
                      color: navy,
                      fontSize: 11,
                      alignSelf: 'flex-start',
                      backgroundColor: '#FFFFFFCC',
                    }}
                  >
                    {v + 1}
                  </Text>
                </View>
              </Animated.View>
            );
          })}
        </View>
      )}
      <Button
        label="Instructions"
        press={() =>
          Alert.alert(
            'Logo puzzle',
            'Arrange 1–18 from left to right, top to bottom. Drag a piece onto another or tap two to swap. Green edges mark correct pieces.',
          )
        }
      />
      {!rewardAttempt && (
        <Result
          message={correct === 18 ? 'Logo complete!' : ''}
          label="Restart"
          again={() => {
            set(scrambled());
            select(-1);
          }}
        />
      )}
    </>
  );
}
export function Sudoku({ size, persist, rewardAttempt }: Props) {
  const { profileTheme: theme } = useAppTheme();
  const [b, set] = useState(clues);
  const [active, select] = useState(1);
  const d = Math.floor(size / 4);
  function enter(n: number) {
    if (b === solution) return;
    const next = b.slice(0, active) + n + b.slice(active + 1);
    set(next);
    if (next === solution) persist();
  }
  return (
    <>
      <Text style={s.label}>Use 1–4 once per row, column and box.</Text>
      <Grid n={4} size={d}>
        {[...b].map((v, i) => (
          <Pressable
            key={i}
            disabled={clues[i] !== '0'}
            style={[
              cell(d),
              {
                borderRightWidth: i % 4 === 1 ? 2 : 0,
                borderBottomWidth: Math.floor(i / 4) === 1 ? 2 : 0,
                borderColor: navy,
              },
            ]}
            onPress={() => select(i)}
          >
            <View
              style={face(
                v !== '0' && v !== solution[i]
                  ? '#FFB7B7'
                  : i === active
                    ? theme.fill
                    : clues[i] !== '0'
                      ? theme.soft
                      : 'white',
              )}
            >
              <Text style={s.title}>{v === '0' ? '' : v}</Text>
            </View>
          </Pressable>
        ))}
      </Grid>
      <View style={s.row}>
        {[1, 2, 3, 4].map((n) => (
          <Button key={n} label={String(n)} press={() => enter(n)} />
        ))}
      </View>
      {!rewardAttempt && (
        <Result
          message={b === solution ? 'Solved!' : ''}
          label="Restart"
          again={() => {
            set(clues);
            select(1);
          }}
        />
      )}
    </>
  );
}
const icons = ['car', 'airplane', 'bicycle', 'bus', 'boat', 'train', 'rocket', 'location'] as const;
function deck() {
  return shuffle([...icons, ...icons]);
}
export function Memory({ size, persist, rewardAttempt }: Props) {
  const { profileTheme: theme } = useAppTheme();
  const [cards, deal] = useState(deck);
  const [open, flip] = useState<number[]>([]);
  const [matched, keep] = useState<number[]>([]);
  const [moves, count] = useState(0);
  const [start, begin] = useState(0);
  const [seconds, time] = useState(0);
  const done = matched.length === 16,
    d = Math.floor(size / 4);
  useEffect(() => {
    if (!start || done) return;
    const t = setInterval(() => time(Math.floor((performance.now() - start) / 1000)), 500);
    return () => clearInterval(t);
  }, [start, done]);
  useEffect(() => {
    if (open.length !== 2) return;
    const t = setTimeout(() => flip([]), 750);
    return () => clearTimeout(t);
  }, [open]);
  function play(i: number, now: number) {
    if (open.length === 2 || open.includes(i) || matched.includes(i)) return;
    if (!start) begin(now);
    if (!open.length) return flip([i]);
    count(moves + 1);
    if (cards[i] !== cards[open[0]]) return flip([...open, i]);
    keep([...matched, ...open, i]);
    flip([]);
    if (matched.length === 14)
      persist(undefined, {
        failed: false,
        detail: moves + 1 + ' moves in ' + Math.floor((now - start) / 1000) + 's',
      });
  }
  return (
    <>
      <Text style={s.label}>
        Moves {moves} · {seconds}s · {matched.length / 2}/8 pairs
      </Text>
      <Grid n={4} size={d}>
        {cards.map((icon, i) => {
          const show = open.includes(i) || matched.includes(i);
          return (
            <Pressable key={i} style={cell(d)} onPress={() => play(i, performance.now())}>
              <View style={[
                face(matched.includes(i) ? theme.soft : show ? 'white' : theme.fill),
                show && { borderColor: theme.accent, borderWidth: matched.includes(i) ? 2 : 1 },
              ]}>
                <Pop key={String(show)}>
                  <Ionicons size={d * 0.48} name={show ? icon : 'help'} color={show ? theme.accent : theme.navy} />
                </Pop>
              </View>
            </Pressable>
          );
        })}
      </Grid>
      {!rewardAttempt && (
        <Result
          message={done ? 'All pairs found!' : ''}
          label="Restart"
          again={() => {
            deal(deck());
            flip([]);
            keep([]);
            count(0);
            begin(0);
            time(0);
          }}
        />
      )}
    </>
  );
}
function useChallenge(persist: Props['persist']) {
  const [end, set] = useState(0);
  const [left, tick] = useState(0);
  const finish = useRef(persist);
  useEffect(() => {
    finish.current = persist;
  }, [persist]);
  useEffect(() => {
    if (!end) return;
    const t = setInterval(() => {
      const ms = end - performance.now();
      if (ms <= 0) {
        clearInterval(t);
        finish.current();
      }
      tick(Math.max(0, Math.ceil(ms / 1000)));
    }, 100);
    return () => clearInterval(t);
  }, [end]);
  return {
    left,
    end,
    start: () => {
      set(performance.now() + 20000);
      tick(20);
    },
  };
}
function target(size: number) {
  return {
    left: 12 + Math.random() * (size - 84),
    top: 12 + Math.random() * (size - 84),
    since: performance.now(),
  };
}
export function QuickTap({ size, persist }: Props) {
  const { profileTheme: theme } = useAppTheme();
  const [spot, move] = useState(() => target(size));
  const [score, set] = useState(0);
  const [best, record] = useState(Infinity);
  const [last, time] = useState(0);
  const { left, end, start } = useChallenge(() =>
    persist(undefined, {
      failed: true,
      detail: 'Time is up. Hits ' + score + (Number.isFinite(best) ? ' / Best ' + best + ' ms' : ''),
    }),
  );
  function hit() {
    const now = performance.now();
    if (now >= end) return;
    const ms = now - spot.since;
    if (score + 1 >= 10) {
      persist(undefined, { failed: false, detail: '10 hits / Best ' + Math.min(best, ms) + ' ms' });
      return;
    }
    set(score + 1);
    record(Math.min(ms, best));
    time(ms);
    move(target(size));
  }
  return (
    <>
      <Text style={s.label}>
        Hits {score}/10 · Best {best === Infinity ? '—' : best + ' ms'} · Last {last} ms
      </Text>
      {left ? (
        <>
          <Text style={s.title}>{left}s</Text>
          <View style={{ width: size, height: size, backgroundColor: 'white', borderRadius: 24 }}>
            <Pressable
              accessibilityLabel="Target"
              onPressIn={hit}
              style={{
                position: 'absolute',
                left: Math.min(size - 72, spot.left),
                top: Math.min(size - 72, spot.top),
                width: 60,
                height: 60,
                borderRadius: 30,
                backgroundColor: theme.fill,
                borderWidth: 10,
                borderColor: theme.accent,
              }}
            />
          </View>
        </>
      ) : (
        <Result
          message={end ? 'Time up! Score ' + score : ''}
          label="Start"
          again={() => {
            move(target(size));
            set(0);
            record(Infinity);
            time(0);
            start();
          }}
        />
      )}
    </>
  );
}

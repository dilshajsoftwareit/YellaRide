import { useAppTheme } from '../theme/ThemeProvider';
import { memo, useState, useRef, useLayoutEffect, useCallback } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Alert, Animated, AppState, Pressable, Text, View, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useGestures, type Props } from './Games';
import {
  levels,
  levelOrder,
  lockMessage,
  emptyBest,
  generate,
  advance,
  move,
  reset,
  undo,
  type Round,
  type Progress,
  type Level,
} from './merge';
import { navy, s, Pop } from './ui';

const red = '#BF203A';
const instruction = 'Merge identical neighbors until one number remains.';

const Board = memo(function Board({
  board,
  level,
  result,
  size,
  scroll,
  play,
}: {
  board: number[];
  level: Level;
  result: Round['result'];
  size: number;
  scroll: Props['scroll'];
  play: (a: number, b: number) => boolean;
}) {
  const { profileTheme: theme } = useAppTheme();
  const { n } = levels[level];
  const d = Math.floor(size / n);
  const [selected, select] = useState(-1);
  const [active, drag] = useState(-1);
  const [offset] = useState(() => new Animated.ValueXY());
  const [flight, setFlight] = useState<{ from: number; to: number; value: number }>();
  const [travel] = useState(() => new Animated.Value(0));
  useLayoutEffect(() => {
    if (!flight) return;
    travel.setValue(0);
    const animation = Animated.timing(travel, { toValue: 1, duration: 165, useNativeDriver: true });
    animation.start(({ finished }) => {
      if (finished) setFlight(undefined);
    });
    return () => animation.stop();
  }, [flight, travel]);
  function release() {
    scroll(true);
    drag(-1);
    offset.setValue({ x: 0, y: 0 });
  }
  function tap(i: number) {
    if (result || !board[i]) return;
    if (selected === i) return select(-1);
    if (selected < 0 || board[selected] !== board[i]) return select(i);
    select(-1);
    if (play(selected, i)) setFlight({ from: selected, to: i, value: board[i] });
  }
  const gestures = useGestures(
    board.map((v, i) => ({
      onPanResponderGrant: () => {
        if (!v || result) return;
        drag(i);
        scroll(false);
      },
      onPanResponderMove: (_, g) => {
        if (v && !result) offset.setValue({ x: g.dx, y: g.dy });
      },
      onPanResponderTerminate: release,
      onPanResponderRelease: (_, g) => {
        release();
        if (!v || result) return;
        if (Math.hypot(g.dx, g.dy) < 10) return tap(i);
        select(-1);
        const x = (i % n) + Math.round(g.dx / d),
          y = Math.floor(i / n) + Math.round(g.dy / d);
        if (x >= 0 && x < n && y >= 0 && y < n) play(i, y * n + x);
      },
    })),
  );
  return (
    <View style={{ width: d * n, flexDirection: 'row', flexWrap: 'wrap' }}>
      {board.map((v, i) => {
        const power = Math.log2(v || 2);
        const diameter = Math.floor(d * (0.5 + 0.053 * power));
        return (
          <Animated.View
            key={i}
            {...gestures[i].panHandlers}
            accessible={!!v}
            accessibilityRole="button"
            accessibilityLabel={String(v)}
            accessibilityState={{ selected: selected === i }}
            onAccessibilityTap={() => tap(i)}
            style={{
              width: d,
              height: d,
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: active === i ? 2 : 0,
              transform: active === i ? offset.getTranslateTransform() : [],
            }}
          >
            {v ? (
              <Pop key={v}>
                <View
                  style={{
                    width: diameter,
                    height: diameter,
                    borderRadius: diameter / 2,
                    backgroundColor: theme.tiles[power - 1],
                    borderWidth: selected === i ? 3 : 0,
                    borderColor: theme.accent,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    adjustsFontSizeToFit
                    numberOfLines={1}
                    style={{ fontSize: Math.min(23, d * 0.245), fontWeight: '700', color: power >= 6 ? 'white' : theme.navy }}
                  >
                    {v}
                  </Text>
                </View>
              </Pop>
            ) : (
              <Text style={{ color: red, fontSize: Math.min(30, d * 0.43), fontWeight: '600' }}>×</Text>
            )}
          </Animated.View>
        );
      })}
      {flight && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: (flight.from % n) * d,
            top: Math.floor(flight.from / n) * d,
            width: d,
            height: d,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: travel.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 0.85, 0] }),
            transform: [
              { translateX: Animated.multiply(travel, ((flight.to % n) - (flight.from % n)) * d) },
              {
                translateY: Animated.multiply(
                  travel,
                  (Math.floor(flight.to / n) - Math.floor(flight.from / n)) * d,
                ),
              },
              { scale: travel.interpolate({ inputRange: [0, 1], outputRange: [1, 0.5] }) },
            ],
          }}
        >
          <View
            style={{
              backgroundColor: theme.tiles[Math.log2(flight.value) - 1],
              width: d * 0.6,
              height: d * 0.6,
              borderRadius: d,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={[styles.stat, { color: flight.value >= 64 ? 'white' : theme.navy }]}>{flight.value}</Text>
          </View>
        </Animated.View>
      )}
    </View>
  );
});

export function Numbers({ progress, persist, size, scroll, rewardAttempt }: Props) {
  const { profileTheme: theme } = useAppTheme();
  const control = [styles.control, { backgroundColor: theme.fill, borderColor: theme.accent }];
  const controlLabel = [styles.stat, { color: theme.navy }];
  const [state, set] = useState<Progress>(() => progress ?? { best: emptyBest });
  const [version, remount] = useState(0);
  const current = useRef(state);
  const write = useRef(persist);
  useLayoutEffect(() => {
    write.current = persist;
  }, [persist]);
  const clock = useRef({ last: 0, active: false });
  // Read the actual foreground interval on every action, including at the deadline.
  const commit = useCallback((round?: Round, save = true) => {
    const old = current.current;
    if (old.round?.result) return;
    const best = { ...old.best };
    if (round) best[round.level] = Math.max(best[round.level], round.score);
    const next = { ...old, round, best };
    current.current = next;
    set(next);
    if (save) write.current(next);
  }, []);
  const replace = useCallback(
    (round?: Round) => {
      clock.current.last = performance.now();
      if (current.current.round?.result) return;
      scroll(true);
      remount((v) => v + 1);
      commit(round);
    },
    [scroll, commit],
  );
  const tick = useCallback(() => {
    const timer = clock.current;
    if (!timer.active) return;
    const now = performance.now(),
      delta = Math.max(0, now - timer.last);
    timer.last = now;
    const r = current.current.round;
    if (!r) return;
    if (!r.result && r.started) {
      const next = advance(r, delta);
      if (next !== r) commit(next, !!next.result);
    }
  }, [commit]);
  useFocusEffect(
    useCallback(() => {
      const timer = clock.current;
      if (current.current.round?.result) return;
      function pause() {
        if (!timer.active) return;
        tick();
        timer.active = false;
        if (current.current.round && !current.current.round.result) write.current(current.current);
      }
      function resume() {
        if (!timer.active) {
          timer.last = performance.now();
          timer.active = true;
        }
      }
      if (AppState.currentState !== 'background' && AppState.currentState !== 'inactive') resume();
      const sub = AppState.addEventListener('change', (status) =>
        status === 'active' ? resume() : pause(),
      );
      const id = setInterval(tick, 100);
      return () => {
        clearInterval(id);
        sub.remove();
        pause();
      };
    }, [tick]),
  );
  const play = useCallback(
    (a: number, b: number) => {
      tick();
      const r = current.current.round;
      if (!r || !clock.current.active) return false;
      const next = move(r, a, b);
      if (next !== r) commit(next);
      return next !== r;
    },
    [tick, commit],
  );
  const { round: r, best, completed = 0 } = state;
  if (!r)
    return (
      <View style={[s.center, { width: size }]}>
        <Text style={s.label}>{instruction}</Text>
        <Text style={s.title}>Choose a level</Text>
        {levelOrder.map((level, index) => {
          const locked = lockMessage(level, completed);
          const { n, target, count, seconds } = levels[level];
          return (
            <Pressable
              accessibilityRole="button"
              key={level}
              onPress={() => (locked ? Alert.alert(locked) : replace(generate(level)))}
              style={({ pressed }) => [
                s.card,
                locked && { backgroundColor: '#DFE4EB' },
                { width: '100%', gap: 6, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <View style={styles.line}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={[s.title, { color: locked ? '#526176' : theme.accent }]}>{level}</Text>
                  {locked ? (
                    <Ionicons name="lock-closed" size={20} color="#526176" />
                  ) : index < completed ? (
                    <Ionicons name="checkmark-circle" size={22} color="#168346" />
                  ) : null}
                </View>
                <Text style={s.label}>{seconds}s</Text>
              </View>
              <Text style={{ color: navy }}>
                {n} × {n} · {count} circles · Target {target}
              </Text>
              {locked && <Text style={{ color: '#465368', fontWeight: '600' }}>{locked}</Text>}
              <Text style={{ color: locked ? '#526176' : theme.accent, fontWeight: '600' }}>
                Best {best[level]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    );
  if (r.result) return null;
  const limit = levels[r.level].seconds * 1000;
  const left = Math.max(0, limit - r.elapsed);
  const color = left <= 5000 ? red : theme.accent;
  return (
    <View style={{ width: size, alignItems: 'center', gap: 9 }}>
      <Text style={s.label}>{instruction}</Text>
      <View style={styles.line}>
        <Text style={styles.stat}>{r.level}</Text>
        <Text style={styles.stat}>Score {r.score}</Text>
        <Text style={styles.stat}>Best {best[r.level]}</Text>
      </View>
      <View style={styles.line}>
        <Text style={{ color: navy }}>{r.started ? 'Time left' : 'First merge starts timer'}</Text>
        <Text style={[styles.stat, { color }]}>{Math.ceil(left / 1000)}s</Text>
      </View>
      <View style={[styles.track, { backgroundColor: theme.soft }]}>
        <View
          style={{
            backgroundColor: color,
            width: ((100 * left) / limit + '%') as `${number}%`,
            height: 8,
          }}
        />
      </View>
      <Board
        key={version}
        size={size}
        board={r.board}
        level={r.level}
        result={r.result}
        scroll={scroll}
        play={play}
      />
      <View style={styles.line}>
        <Pressable
          accessibilityRole="button"
          disabled={!r.good}
          onPress={() => {
            tick();
            const latest = current.current.round;
            if (latest && latest.initial === r.initial) replace(undo(latest));
          }}
          style={[control, { opacity: r.good ? 1 : 0.45 }]}
        >
          <Text style={controlLabel}>Last good move</Text>
        </Pressable>
        {!rewardAttempt && (
          <Pressable
            accessibilityRole="button"
            style={control}
            onPress={() => {
              tick();
              if (!current.current.round?.result) replace(reset(r));
            }}
          >
            <Text style={controlLabel}>Reset game</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  line: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  track: { width: '100%', borderRadius: 5, overflow: 'hidden' },
  stat: { color: navy, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  control: {
    flex: 1,
    minHeight: 46,
    padding: 6,
    justifyContent: 'center',
    borderRadius: 24,
    borderWidth: 1,
  },
});

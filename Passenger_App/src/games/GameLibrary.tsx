import { useAppTheme } from '../theme/ThemeProvider';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Pressable, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AppBackButton from '../components/ui/AppBackButton';
import type { RootStackParamList } from '../navigation/types';
import { catalog, type GameId } from './registry';
import { levelOrder, type Progress } from './merge';
import { loadLibrary, startAttempt, RETENTION, type RideReward } from './rewards';
import { navy, s, Button } from './ui';

const tabs = ['Games', 'Ride Reward', 'History'] as const;
const date = (at: number) => new Date(at).toLocaleString();
function remaining(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}
function MergeScores({ best }: { best: Progress['best'] }) {
  const { profileTheme: theme } = useAppTheme();
  return (
    <View style={{ gap: 8 }}>
      <Text style={[s.label, { textAlign: 'left' }]}>Best scores</Text>
      <View style={s.row}>
        {levelOrder.map((level) => (
          <View
            key={level}
            style={{
              flex: 1,
              minWidth: 76,
              paddingVertical: 10,
              alignItems: 'center',
              gap: 4,
              backgroundColor: theme.soft,
              borderRadius: 12,
            }}
          >
            <Text style={{ color: navy }}>{level}</Text>
            {best[level] > 0 ? (
              <Text style={[s.title, { color: theme.accent }]}>{best[level]}</Text>
            ) : (
              <Text style={{ fontSize: 12, textAlign: 'center', color: '#475B78' }}>Not played yet</Text>
            )}
          </View>
        ))}
      </View>
    </View>
  );
}
function Heading({
  game,
  description = false,
}: {
  game: (typeof catalog)[number];
  description?: boolean;
}) {
  const { profileTheme: theme } = useAppTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ padding: 12, backgroundColor: theme.soft, borderRadius: 16 }}>
        <Ionicons name={game.icon} size={32} color={theme.accent} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[s.title, { textAlign: 'left' }]}>{game.name}</Text>
        {description && <Text style={{ color: '#475B78', fontSize: 15 }}>{game.description}</Text>}
      </View>
    </View>
  );
}
const card = [s.card, { width: '100%' as const, maxWidth: 520, alignSelf: 'center' as const, gap: 18 }];
export function YellaGamesScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParamList, 'YellaGames'>) {
  const { profileTheme: theme } = useAppTheme();
  const selected = route.params?.ride;
  const [tab, select] = useState<(typeof tabs)[number]>(selected ? 'Ride Reward' : 'Games');
  const [player, setPlayer] = useState<Progress>();
  const [scores, setScores] = useState<Partial<Record<GameId, number>>>({});
  const [rows, setRows] = useState<RideReward[]>();
  const [now, tick] = useState(0);
  const [error, fail] = useState(false);
  const [busy, loading] = useState(false);
  const opening = useRef(false);
  const refresh = useRef(() => {});
  useFocusEffect(
    useCallback(() => {
      setRows(undefined);
      let active = true,
        pending = false,
        deadline = Infinity;
      async function load() {
        if (pending || !active) return;
        pending = true;
        try {
          const data = await loadLibrary();
          if (!active) return;
          tick(data.now);
          setRows(data.rewards);
          setScores(data.scores);
          setPlayer(data.player);
          fail(false);
          deadline = data.rewards.reduce(
            (min, row) =>
              Math.min(min, row.status === 'active' ? row.expires : row.statusAt! + RETENTION),
            Infinity,
          );
        } catch {
          if (active) fail(true);
        } finally {
          pending = false;
        }
      }
      refresh.current = () => void load();
      void load();
      const timer = setInterval(() => {
        if (AppState.currentState !== 'active') return;
        const time = Date.now();
        tick(time);
        if (time >= deadline) void load();
      }, 1000);
      const sub = AppState.addEventListener('change', (status) => {
        if (status === 'active') void load();
      });
      return () => {
        active = false;
        clearInterval(timer);
        sub.remove();
      };
    }, []),
  );
  async function play(row: RideReward) {
    if (opening.current) return;
    opening.current = true;
    loading(true);
    try {
      const attempt = await startAttempt(row.ride, row.game);
      if (navigation.isFocused()) navigation.navigate('YellaGame', { gameId: row.game, attempt });
    } catch (e) {
      Alert.alert('Cannot start game', e instanceof Error ? e.message : 'Please try again.');
      refresh.current();
    } finally {
      opening.current = false;
      loading(false);
    }
  }
  const history = tab === 'History';
  const visible = rows?.filter((r) =>
    history
      ? r.status !== 'active' && r.statusAt! + RETENTION > now
      : r.status === 'active' && r.expires > now,
  );
  if (!history) visible?.sort((a, b) => Number(b.ride === selected) - Number(a.ride === selected));
  return (
    <View style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 }}>
          <AppBackButton color={navy} />
          <Text style={[s.title, { fontSize: 26 }]}>YellaGames</Text>
        </View>
        <View
          accessibilityRole="tablist"
          style={{
            flexDirection: 'row',
            marginHorizontal: 16,
            padding: 4,
            borderRadius: 17,
            backgroundColor: '#FFFFFF',
          }}
        >
          {tabs.map((name) => (
            <Pressable
              key={name}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === name }}
              onPress={() => {
                select(name);
                refresh.current();
              }}
              style={{
                flex: name === 'Ride Reward' ? 1.45 : 1,
                minHeight: 46,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 14,
                backgroundColor: tab === name ? theme.buttonFill : 'transparent',
              }}
            >
              <Text style={[s.label, { fontSize: 14, color: tab === name ? theme.navy : navy }]}>
                {name}
              </Text>
            </Pressable>
          ))}
        </View>
        <ScrollView key={tab} contentContainerStyle={{ padding: 16, gap: 16 }}>
          {tab === 'Games' ? (
            catalog.map((game) => (
              <View key={game.id} style={card}>
                <Heading game={game} description />
                {game.id === 'game-2048' ? (
                  player ? (
                    <MergeScores best={player.best} />
                  ) : (
                    <ActivityIndicator color={theme.accent} />
                  )
                ) : (
                  <Text style={[s.label, { textAlign: 'left' }]}>
                    {scores[game.id] != null ? 'Best score ' + scores[game.id] : 'Not played yet'}
                  </Text>
                )}
                <Button
                  label="Play"
                  press={() => navigation.navigate('YellaGame', { gameId: game.id })}
                />
              </View>
            ))
          ) : (
            <>
              {history && <Text style={s.label}>History is kept for 30 days</Text>}
              {error && <Button label="Retry loading games" press={() => refresh.current()} />}
              {!visible && !error && <ActivityIndicator color={theme.accent} />}
              {!error && visible?.length === 0 && (
                <Text style={s.label}>
                  {history ? 'No reward history yet' : 'Complete a ride to get a game reward'}
                </Text>
              )}
              {visible?.map((row) => {
                const game = catalog.find((g) => g.id === row.game);
                const completed = row.status === 'completed';
                return (
                  <View
                    key={row.ride}
                    style={[
                      card,
                      !history && row.ride === selected && { borderColor: theme.accent, borderWidth: 2 },
                    ]}
                  >
                    {game ? <Heading game={game} /> : <Text style={s.title}>{String(row.game) === 'rock-paper-scissors' ? 'Rock Paper Scissors' : row.game}</Text>}
                    <Text style={{ color: '#475B78' }}>Ride · {date(row.rideAt)}</Text>
                    {history ? (
                      <>
                        <Text style={[s.label, { color: completed ? '#117343' : '#B32437' }]}>
                          {completed ? 'Completed' : 'Expired'} · {date(row.statusAt!)}
                        </Text>
                        {completed && <Text style={s.label}>Score {row.score}</Text>}
                      </>
                    ) : (
                      <>
                        <Text style={[s.label, { color: theme.accent, fontVariant: ['tabular-nums'] }]}>
                          Expires in {remaining(row.expires - now)}
                        </Text>
                        <Button label="Play" disabled={busy || error || !game} press={() => play(row)} />
                      </>
                    )}
                  </View>
                );
              })}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

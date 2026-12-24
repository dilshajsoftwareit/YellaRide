import { useAppTheme } from '../theme/ThemeProvider';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import { GameLayout, gameSize } from './Screens';
import { catalog } from './registry';
import { CompletedLogo, type Finish } from './Games';
import { scheduleNextGame, nextGame, completedCount, won, type Progress, type Round } from './merge';
import {
  loadProgress,
  saveFreeScores,
  recordHigh,
  speedScore,
  finishAttempt,
  type Attempt,
} from './rewards';
import { s, Button } from './ui';
function reportSaveError() {
  Alert.alert('Could not save game result', 'Check available storage on your phone.');
}
function useMergeProgress() {
  const { profileTheme: theme } = useAppTheme();
  const [player, setPlayer] = useState<Progress>();
  const [error, setError] = useState(false);
  const request = useRef(0);
  const refresh = useCallback(() => {
    const id = ++request.current;
    setError(false);
    void loadProgress()
      .then((scores) => {
        if (request.current === id) setPlayer(scores);
      })
      .catch(() => {
        if (request.current === id) setError(true);
      });
  }, []);
  useFocusEffect(
    useCallback(() => {
      refresh();
      return () => {
        request.current++;
      };
    }, [refresh]),
  );
  return {
    player,
    best: player?.best,
    placeholder: error ? (
      <Button label="Retry loading scores" press={refresh} />
    ) : !player ? (
      <ActivityIndicator color={theme.accent} />
    ) : null,
  };
}

export function YellaGameScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParamList, 'YellaGame'>) {
  const game = catalog.find((item) => item.id === route.params.gameId);
  const back = () => (navigation.canGoBack() ? navigation.goBack() : navigation.replace('YellaGames'));
  if (!game)
    return (
      <GameLayout backLabel="Back to Games" onBack={back} scroll>
        <Text style={s.title}>Game unavailable</Text>
      </GameLayout>
    );
  if (game.id === 'game-2048')
    return <MergeScreen game={game} attempt={route.params.attempt} onBack={back} />;
  return <MiniGame key={game.id} game={game} attempt={route.params.attempt} onBack={back} />;
}

type PlayerProps = { game: (typeof catalog)[number]; attempt?: Attempt; onBack: () => void };

function MiniGame({ game, onBack, attempt }: PlayerProps) {
  const { profileTheme: theme } = useAppTheme();
  const { width, height } = useWindowDimensions();
  const size = gameSize(width, height);
  const [scroll, setScroll] = useState(true);
  const [result, finish] = useState<Finish>();
  const [points, setPoints] = useState<number>();
  const [started, start] = useState(() => performance.now());
  const closed = useRef(false);
  function end(outcome: Finish = { failed: false }) {
    if (closed.current) return;
    closed.current = true;
    setScroll(true);
    finish(outcome);
    if (attempt) {
      void finishAttempt(attempt, { failed: outcome.failed, elapsed: performance.now() - started })
        .then((data) => {
          if (data.score != null) setPoints(data.score);
        })
        .catch(reportSaveError);
    } else if (!outcome.failed) {
      const value = speedScore(performance.now() - started);
      setPoints(value);
      void recordHigh(game.id, value).catch(() => Alert.alert('Could not save best score'));
    }
  }
  return (
    <GameLayout backLabel={'\u2039 Back to Games'} scroll={scroll} onBack={onBack}>
      <Text style={s.title}>{game.name}</Text>
      {result ? (
        <View style={s.center}>
          <Text style={s.title}>{result.failed ? 'Game over' : 'Congratulations!'}</Text>
          {result.detail && <Text style={s.label}>{result.detail}</Text>}
          {points != null && <Text style={[s.label, { color: theme.accent }]}>Score {points}</Text>}
          {game.id === 'yellaride-logo-puzzle-18' && <CompletedLogo width={size * 0.8} />}
          {attempt ? (
            result.failed && <Button label="View Ride Reward" press={onBack} />
          ) : (
            <Button
              label="Play Again"
              press={() => {
                closed.current = false;
                start(performance.now());
                setPoints(undefined);
                finish(undefined);
              }}
            />
          )}
        </View>
      ) : (
        <game.component
          size={size}
          scroll={setScroll}
          rewardAttempt={!!attempt}
          persist={(_, outcome) => end(outcome)}
        />
      )}
    </GameLayout>
  );
}
function MergeScreen({ game, onBack, attempt }: PlayerProps) {
  const { profileTheme: theme } = useAppTheme();
  const { width, height } = useWindowDimensions();
  const { player, placeholder } = useMergeProgress();
  const [scroll, setScroll] = useState(true);
  const [session, setSession] = useState<Progress>();
  const [result, finish] = useState<Round>();
  const [confirmed, setConfirmed] = useState(false);
  const saved = useRef<Progress['best'] | undefined>(undefined);
  const progress = session ?? player;
  useFocusEffect(
    useCallback(() => {
      if (!result || attempt) return;
      return scheduleNextGame(result, (round) => {
        setSession((previous) => previous && { ...previous, round });
        finish(undefined);
      });
    }, [result, attempt]),
  );
  function persist(update?: Progress) {
    const round = update?.round;
    if (!update || !progress || !round) return;
    const completed = completedCount(progress.completed ?? 0, round);
    if (round.result) {
      setSession({ best: update.best, completed });
      finish(round);
      if (attempt)
        void finishAttempt(attempt, { round })
          .then(() => setConfirmed(true))
          .catch(reportSaveError);
      setScroll(true);
    }
    if (
      completed === (progress.completed ?? 0) &&
      update.best[round.level] <= (saved.current ?? progress.best)[round.level]
    )
      return;
    saved.current = update.best;
    void saveFreeScores(update.best, round).catch(() => {
      saved.current = undefined;
      Alert.alert('Could not save game progress');
    });
  }
  return (
    <GameLayout backLabel="‹ Back to Games" scroll={scroll} onBack={onBack}>
      <Text style={s.title}>{game.name}</Text>
      {result ? (
        <View style={s.card}>
          <View pointerEvents="none" style={{ position: 'absolute', inset: 0, borderRadius: 22, borderWidth: 2, borderColor: theme.fill }} />
          <Text style={s.title}>
            {attempt
              ? won(result)
                ? confirmed
                  ? 'Reward completed!'
                  : 'You won!'
                : result.result
              : nextGame(result).message}
          </Text>
          <Text style={s.label}>
            {result.level} · Score {result.score} · {(result.elapsed / 1000).toFixed(1)}s
          </Text>
        </View>
      ) : (
        (placeholder ??
        (progress && (
          <game.component
            size={gameSize(width, height)}
            progress={progress}
            rewardAttempt={!!attempt}
            persist={persist}
            scroll={setScroll}
          />
        )))
      )}
    </GameLayout>
  );
}

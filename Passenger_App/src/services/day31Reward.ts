import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { updateStreak, type RideStreak } from './rideStreak';

export type Day31Reward = {
  currentStreak: number;
  status: 'locked' | 'unlocked' | 'claimed';
};

const listeners = new Set<(state: RideStreak | null) => void>();

async function refresh(action: 'check' | 'claim' = 'check') {
  const state = await updateStreak(action).catch(() => null);
  listeners.forEach(listener => listener(state));
}

export function useStreakLifecycle() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function check() {
      clearTimeout(timer);
      void refresh();
      const now = new Date();
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = setTimeout(check, midnight.getTime() - now.getTime() + 100);
    }
    check();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') check();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);
}

export function useDay31Reward() {
  const [reward, setReward] = useState<Day31Reward | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [failed, setFailed] = useState(false);

  useFocusEffect(useCallback(() => {
    function receive(state: RideStreak | null) {
      setFailed(!state);
      setReward(state && {
        currentStreak: state.currentStreak,
        status: state.rewardClaimed ? 'claimed' : state.rewardUnlocked ? 'unlocked' : 'locked',
      });
    }
    setReward(null);
    setFailed(false);
    listeners.add(receive);
    void refresh();
    return () => { listeners.delete(receive); };
  }, []));

  async function claimReward() {
    if (claiming || reward?.status !== 'unlocked') return;
    setClaiming(true);
    await refresh('claim');
    setClaiming(false);
  }

  return { reward, claiming, claimReward, failed };
}

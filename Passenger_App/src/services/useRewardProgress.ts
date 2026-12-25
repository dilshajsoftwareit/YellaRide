import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useRef, useState } from 'react';
import { AppState, Platform, ToastAndroid } from 'react-native';
import { useAppTheme } from '../theme/ThemeProvider';
import { fetchProgress, onRewardChange, rewardsConfigured, type RewardProgress } from './rewards';

const empty: RewardProgress = {
  weeks: Array.from({ length: 4 }, () => ({
    days: Array.from({ length: 7 }, () => 'pending' as const),
    unlocked: false,
    creditId: null,
  })),
  earned: 0, completedDays: 0, expiry: null, refreshInMs: 0,
};

// One account-scoped snapshot for the transition between Home and the calendar.
// The server is authoritative for every dot, credit and date.
let snapshot: { account: string; data: RewardProgress } | undefined;

export function useRewardProgress() {
  const { userPhone } = useAppTheme();
  const [result, setResult] = useState(snapshot);
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState('');
  const retry = useRef<() => void>(() => {});

  useFocusEffect(useCallback(() => {
    setResult(snapshot);
    setFailed(false);
    setMessage('');
    if (!userPhone || !rewardsConfigured) return;
    const account = userPhone;
    let active = true;
    let pending = false;
    let dirty = false;
    let timer: ReturnType<typeof setTimeout>;
    let dismiss: ReturnType<typeof setTimeout>;
    async function refresh() {
      if (!active) return;
      if (pending) { dirty = true; return; }
      pending = true;
      clearTimeout(timer);
      try {
        const data = await fetchProgress(account);
        if (!active) return;
        snapshot = { account, data };
        setResult(snapshot);
        setFailed(false);
        timer = setTimeout(refresh, Math.min(30000, data.refreshInMs + 100));

        const ids = data.weeks.map(w => w.creditId).filter(Boolean).join(',');
        const key = 'rewardNotices:' + account;
        if (!ids) return;
        const seen = await AsyncStorage.getItem(key).catch(() => null);
        if (seen === ids || !active) return;
        const text = '₹25 added to your wallet';
        if (Platform.OS === 'android') ToastAndroid.show(text, ToastAndroid.SHORT);
        else {
          setMessage(text);
          dismiss = setTimeout(() => setMessage(''), 2500);
        }
        await AsyncStorage.setItem(key, ids).catch(() => undefined);
      } catch {
        if (!active) return;
        setFailed(true);
        clearTimeout(timer);
        timer = setTimeout(refresh, 30000);
      } finally {
        pending = false;
        if (dirty && active) { dirty = false; void refresh(); }
      }
    }
    const unsubscribe = onRewardChange(changed => {
      if (account === changed) void refresh();
    });
    retry.current = refresh;
    void refresh();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') void refresh();
      else clearTimeout(timer);
    });
    return () => {
      active = false;
      clearTimeout(timer);
      clearTimeout(dismiss);
      unsubscribe();
      sub.remove();
    };
  }, [userPhone]));

  return { data: result?.account === userPhone ? result?.data ?? empty : empty, failed, message, retry };
}

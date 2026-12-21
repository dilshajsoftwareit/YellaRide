import { getData } from './storageService';
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getProfile, getProfileStatus } from './userProfile';

// Where a notification opens when tapped. 'none' means it only gets marked as read.
export type NoteTarget =
  | { type: 'book' | 'refer' | 'rewards' | 'contacts' | 'upcoming' | 'profile' | 'wallet' | 'coins' | 'none' }
  | { type: 'ride'; id: string };

export type AppNotification = {
  id: string;
  key?: string; // the same key is saved only once
  title: string;
  body: string;
  at: number;
  read: boolean;
  target: NoteTarget;
};

export type NewNotification = {
  key?: string;
  title: string;
  body: string;
  target: NoteTarget;
};

const MAX_ITEMS = 100;
const HOUR = 60 * 60 * 1000;

// Screens listen here. `added` is set only when a brand new notification arrives (the pop-up uses it).
type Listener = (event: { added?: AppNotification }) => void;
const listeners = new Set<Listener>();

export function subscribeNotifications(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emit(event: { added?: AppNotification } = {}) {
  listeners.forEach((listener) => {
    try {
      listener(event);
    } catch (e) {
      console.log('Notification listener failed:', e);
    }
  });
}

// Notifications are saved on this phone, per phone number. Later: the Java API.
async function phoneKey() {
  return (await AsyncStorage.getItem('userPhone')) ?? 'guest';
}

async function storageKey() {
  return 'notifications:' + (await phoneKey());
}

async function seedKey() {
  return 'notificationsSeeded:' + (await phoneKey());
}

// The last profile percent we sent a "Finish your profile" notification for.
async function profileNoteKey() {
  return 'profileNotepercent:' + (await phoneKey());
}

async function readAll(): Promise<AppNotification[]> {
  try {
    const raw = await AsyncStorage.getItem(await storageKey());
    return raw ? (JSON.parse(raw) as AppNotification[]) : [];
  } catch (e) {
    return [];
  }
}

async function writeAll(list: AppNotification[]) {
  await AsyncStorage.setItem(await storageKey(), JSON.stringify(list.slice(0, MAX_ITEMS)));
}

// Jobs run one after another, so two notifications at the same moment never overwrite each other.
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);
  queue = run.catch(() => undefined);
  return run;
}

// Saves a notification and tells the app, so a pop-up shows on the current screen.
// It never throws, so the screen that calls it is never affected.
// Later: the backend creates these and the app only reads them.
export function notify(input: NewNotification): Promise<void> {
  return enqueue(async () => {
    const list = await readAll();
    if (input.key && list.some((n) => n.key === input.key)) return;
    const note: AppNotification = {
      id: 'N' + Date.now() + Math.random().toString(36).slice(2, 6),
      key: input.key,
      title: input.title,
      body: input.body,
      at: Date.now(),
      read: false,
      target: input.target,
    };
    await writeAll([note, ...list]);
    emit(await getData('banners') === 'off' ? {} : { added: note });
  }).catch((e) => {
    console.log('Saving notification failed:', e);
  });
}

export async function getNotifications(): Promise<AppNotification[]> {
  const list = await readAll();
  return list.sort((a, b) => b.at - a.at);
}

export async function getUnreadCount(): Promise<number> {
  const list = await readAll();
  return list.filter((n) => !n.read).length;
}

export function markRead(ids: string[]): Promise<void> {
  return enqueue(async () => {
    const list = await readAll();
    await writeAll(list.map((n) => (ids.includes(n.id) ? { ...n, read: true } : n)));
    emit();
  }).catch((e) => {
    console.log('Updating notifications failed:', e);
  });
}

export function markAllRead(): Promise<void> {
  return enqueue(async () => {
    const list = await readAll();
    await writeAll(list.map((n) => ({ ...n, read: true })));
    emit();
  }).catch((e) => {
    console.log('Updating notifications failed:', e);
  });
}

export function removeNotification(id: string): Promise<void> {
  return enqueue(async () => {
    const list = await readAll();
    await writeAll(list.filter((n) => n.id !== id));
    emit();
  }).catch((e) => {
    console.log('Deleting notification failed:', e);
  });
}

export function clearNotifications(): Promise<void> {
  return enqueue(async () => {
    await writeAll([]);
    emit();
  }).catch((e) => {
    console.log('Clearing notifications failed:', e);
  });
}

// The first time on this phone, the old sample cards are added as starting notifications.
export function seedNotifications(name: string): Promise<void> {
  return enqueue(async () => {
    const flag = await seedKey();
    if (await AsyncStorage.getItem(flag)) return;
    const now = Date.now();
    const samples: AppNotification[] = [
      {
        id: 'seed1', at: now - 4 * HOUR, read: false, target: { type: 'rewards' },
        title: '🎁 Your scratch cards are here',
        body: 'Open My Rewards and scratch to see what is inside.',
      },
      {
        id: 'seed2', at: now - 22 * HOUR, read: false, target: { type: 'book' },
        title: (name ? name + ', ' : '') + 'where to today? 🛵',
        body: 'Tap to book your ride.',
      },
      {
        id: 'seed3', at: now - 26 * HOUR, read: false, target: { type: 'refer' },
        title: '👋 Bring a friend along',
        body: 'Share your referral code with your friends.',
      },
      {
        id: 'seed4', at: now - 30 * HOUR, read: false, target: { type: 'book' },
        title: '🏠 ఇంటికి వెళ్తున్నారా?',
        body: 'YellaRide బుక్ చేసుకోండి!',
      },
      {
        id: 'seed5', at: now - 50 * HOUR, read: false, target: { type: 'contacts' },
        title: '🛡️ Ride with peace of mind',
        body: 'Add emergency contacts and share your trip details with them.',
      },
    ];
    const list = await readAll();
    await writeAll([...list, ...samples].sort((a, b) => b.at - a.at));
    await AsyncStorage.setItem(flag, '1');
    emit();
  }).catch((e) => {
    console.log('Adding starting notifications failed:', e);
  });
}

// Adds the starting notifications (once), then the welcome message (first run only)
// or a "Finish your profile" reminder (when the percent changed since the last one).
async function runEnsure(): Promise<void> {
  try {
    const profile = await getProfile().catch(() => null);
    const firstRun = !(await AsyncStorage.getItem(await seedKey()));
    await seedNotifications(profile?.name ?? '');
    if (!profile || !profile.name) return; // not set up yet

    if (firstRun) {
      await notify({
        key: 'welcome',
        title: '👋 Welcome to YellaRide, ' + profile.name,
        body: 'Safe rides. Fair fares. Tap to book your first ride.',
        target: { type: 'book' },
      });
      return;
    }

    const status = getProfileStatus(profile);
    if (status.percent >= 100) return;
    const flag = await profileNoteKey();
    if ((await AsyncStorage.getItem(flag)) === String(status.percent)) return;
    await notify({
      title: '🪪 Finish your profile',
      body: 'Your profile is ' + status.percent + '% complete. Add: ' + status.missing.join(', ') + '.',
      target: { type: 'profile' },
    });
    await AsyncStorage.setItem(flag, String(status.percent));
  } catch (e) {
    console.log('Preparing notifications failed:', e);
  }
}

// Home and the Notifications screen can both call this at the same time, so only one run goes at once.
let ensuring: Promise<void> | null = null;
export function ensureSeeded(): Promise<void> {
  if (!ensuring) {
    ensuring = runEnsure().finally(() => {
      ensuring = null;
    });
  }
  return ensuring;
}

// Unread count for the bell on Home. It updates by itself when notifications change.
export function useUnreadCount(): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let alive = true;
    const refresh = () => {
      void getUnreadCount().then((c) => {
        if (alive) setCount(c);
      });
    };
    void ensureSeeded().then(refresh);
    const off = subscribeNotifications(() => refresh());
    return () => {
      alive = false;
      off();
    };
  }, []);
  return count;
}
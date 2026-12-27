import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications/build/NotificationChannelManager.types';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { notify } from './notifications';

const CHANNEL = 'reminders';
const MINUTE = 60 * 1000;
const OFFSETS = [60, 15]; // minutes before pickup
const MAX_SCHEDULED = 60; // stay well under the phone's limit
const MAX_LATE_MS = 12 * 60 * MINUTE; // a reminder that fired while the app was closed is still added to the list for 12 hours

// One pickup that needs reminders. A round trip gives two of these.
export type ReminderPickup = { key: string; label: string; body: string; at: number };

type Entry = { id: string; fireAt: number; title: string; body: string };

function offsetText(minutes: number) {
  return minutes === 60 ? '1 hour' : minutes + ' minutes';
}

let channelReady: Promise<void> | null = null;
function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return Promise.resolve();
  if (!channelReady) {
    channelReady = Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Ride reminders',
      importance: AndroidImportance.HIGH,
    })
      .then(() => undefined)
      .catch((e) => {
        channelReady = null;
        console.log('Creating reminder channel failed:', e);
      });
  }
  return channelReady;
}

// Call once when the app starts.
// While the app is open, a reminder is shown by our own pop-up banner, so the system banner is hidden.
export function setupReminders(): void {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async (n) => {
        const kind = n.request.content.data?.kind;
        const isReminder = kind === 'reminder' || kind === 'stop-wait';
        return {
          shouldPlaySound: true,
          shouldSetBadge: false,
          shouldShowBanner: !isReminder,
          shouldShowList: !isReminder,
        };
      },
    });
  } catch (e) {
    console.log('Setting up notifications failed:', e);
  }
  void ensureChannel();
}

// Asks for permission if it was never asked. Returns true if reminders are allowed.
export async function askNotificationPermission(): Promise<boolean> {
  try {
    await ensureChannel();
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    const next = await Notifications.requestPermissionsAsync();
    return next.granted;
  } catch (e) {
    console.log('Notification permission failed:', e);
    return false;
  }
}

async function listKey() {
  const phone = (await AsyncStorage.getItem('userPhone')) ?? 'guest';
  return 'reminders:' + phone;
}

async function readEntries(): Promise<Entry[]> {
  try {
    const raw = await AsyncStorage.getItem(await listKey());
    return raw ? (JSON.parse(raw) as Entry[]) : [];
  } catch {
    return [];
  }
}

// Sets every reminder again from the current list of pickups. This is how edits, cancels and
// daily or weekly rides stay correct: old reminders are removed and the right ones are set.
let chain: Promise<unknown> = Promise.resolve();
export function syncReminders(pickups: ReminderPickup[], askPermission = false): Promise<void> {
  const run = chain.then(() => doSync(pickups, askPermission));
  chain = run.catch(() => undefined);
  return run.catch((e) => {
    console.log('Setting reminders failed:', e);
  });
}

async function doSync(pickups: ReminderPickup[], askPermission: boolean) {
  const now = Date.now();

  const entries: Entry[] = [];
  for (const p of pickups) {
    for (const minutes of OFFSETS) {
      const fireAt = p.at - minutes * MINUTE;
      if (fireAt <= now + 5000) continue;
      entries.push({
        id: p.key + ':' + minutes,
        fireAt,
        title: '\u23F0 ' + p.label + ' in ' + offsetText(minutes),
        body: p.body,
      });
    }
  }
  entries.sort((a, b) => a.fireAt - b.fireAt);
  const upcoming = entries.slice(0, MAX_SCHEDULED);

  // Keep reminders that already fired but were not added to the Notifications list yet.
  const old = await readEntries();
  const fired = old.filter((e) => e.fireAt <= now && e.fireAt > now - MAX_LATE_MS);
  await AsyncStorage.setItem(await listKey(), JSON.stringify([...fired, ...upcoming]));

  // Remove the reminders set earlier, then set the new ones.
  const existing = await Notifications.getAllScheduledNotificationsAsync();
  for (const n of existing) {
    if (n.content.data?.kind === 'reminder') {
      await Notifications.cancelScheduledNotificationAsync(n.identifier);
    }
  }
  if (upcoming.length === 0) return;

  await ensureChannel();
  const allowed = askPermission
    ? await askNotificationPermission()
    : (await Notifications.getPermissionsAsync()).granted;
  if (!allowed) return; // the in-app list still gets them when the app opens

  for (const e of upcoming) {
    await Notifications.scheduleNotificationAsync({
      content: { title: e.title, body: e.body, data: { kind: 'reminder', id: e.id } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(e.fireAt),
        channelId: CHANNEL,
      },
    });
  }
}

// Adds reminders whose time has passed to the Notifications list (and the pop-up).
// Each one is saved once, because notify() ignores a key it has already saved.
export async function flushDueReminders(): Promise<void> {
  try {
    const now = Date.now();
    const due = (await readEntries())
      .filter((e) => e.fireAt <= now && e.fireAt > now - MAX_LATE_MS)
      .sort((a, b) => a.fireAt - b.fireAt);
    for (const e of due) {
      await notify({
        key: 'reminder:' + e.id,
        title: e.title,
        body: e.body,
        target: { type: 'upcoming' },
      });
    }
  } catch (e) {
    console.log('Adding reminders to the list failed:', e);
  }
}
// The in-app banner handles foreground alerts. Never prompt for access mid-trip.
export async function setStopReminder(note: { key: string; title: string; body: string }, at?: number) {
  try {
    if (at === undefined) {
      await Notifications.cancelScheduledNotificationAsync(note.key);
      return;
    }
    if (at <= Date.now() || !(await Notifications.getPermissionsAsync()).granted) return;
    await ensureChannel();
    await Notifications.scheduleNotificationAsync({
      identifier: note.key,
      content: { title: note.title, body: note.body, data: { kind: 'stop-wait' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(at), channelId: CHANNEL },
    });
  } catch (error) {
    console.warn('Could not update stop reminder', error);
  }
}

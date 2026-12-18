import AsyncStorage from '@react-native-async-storage/async-storage';

export type ChatMessage = { id: string; from: 'me' | 'driver'; text: string; at: number };

export const QUICK_REPLIES = ['Where are you?', 'I am at the pickup point', 'Please wait 2 minutes', 'Okay'];

// Saved on this phone, per phone number and ride. Later: WebSocket /chat/{rideId}
async function storageKey(rideId: string) {
  const phone = (await AsyncStorage.getItem('userPhone')) ?? 'guest';
  return 'chat:' + phone + ':' + rideId;
}

export async function getMessages(rideId: string): Promise<ChatMessage[]> {
  try {
    const raw = await AsyncStorage.getItem(await storageKey(rideId));
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.log('Loading chat failed:', e);
    return [];
  }
}

// Messages are saved one at a time, so two quick messages never overwrite each other.
let queue: Promise<unknown> = Promise.resolve();

export function addMessage(rideId: string, from: ChatMessage['from'], text: string): Promise<ChatMessage[]> {
  const job = queue.then(async () => {
    const list = await getMessages(rideId);
    list.push({ id: from + Date.now() + '-' + list.length, from, text, at: Date.now() });
    await AsyncStorage.setItem(await storageKey(rideId), JSON.stringify(list));
    return list;
  });
  queue = job.catch(() => {});
  return job;
}

// Demo only: a sample answer from the driver.
function replyFor(text: string): string {
  const t = text.toLowerCase();
  if (/\bwhere\b/.test(t)) return 'I am on the way. I will reach in a few minutes.';
  if (/\b(wait|late|minutes?)\b/.test(t)) return 'Okay, I will wait.';
  if (/\b(pickup|here|reached)\b/.test(t)) return 'Okay, I am coming to you.';
  if (/\bthank/.test(t)) return 'You are welcome.';
  return 'Okay.';
}

export async function getDriverReply(rideId: string, text: string): Promise<ChatMessage[]> {
  await new Promise((resolve) => setTimeout(resolve, 1500));
  return addMessage(rideId, 'driver', replyFor(text));
}
import { addIndiaDays, toIndiaDay } from './streak';

const IST_OFFSET_MS = 330 * 60 * 1000;

/**
 * Returns the YYYY-MM-DD calendar date in Asia/Kolkata (+05:30).
 */
export function getIndiaDayKey(input: Date | string | number = new Date()): string {
  if (typeof input === 'number') {
    return toIndiaDay(new Date(input));
  }
  return toIndiaDay(input);
}

/**
 * Returns the IST YYYY-MM-DD key N days prior to nowMs (0 = today in IST).
 */
export function getRelativeIndiaDayKey(daysAgo: number, nowMs = Date.now()): string {
  const todayKey = toIndiaDay(new Date(nowMs));
  return addIndiaDays(todayKey, -daysAgo);
}

/**
 * Returns UTC millisecond epoch for the start of the IST calendar day (00:00:00.000 +05:30).
 */
export function getIndiaDayStartMs(dayKey: string): number {
  const [y, m, d] = dayKey.split('-').map(Number);
  return Date.UTC(y, m - 1, d) - IST_OFFSET_MS;
}

/**
 * Returns year, month (1-12), day (1-31) in IST for the given Date.
 */
export function getIndiaDateParts(date: Date = new Date()): {
  year: number;
  month: number;
  day: number;
} {
  const [year, month, day] = toIndiaDay(date).split('-').map(Number);
  return { year, month, day };
}

/** Returns IST hour (0-23) for a Date or ISO timestamp. */
export function getIndiaHour(input: Date | string | number): number {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return 0;
  const ist = new Date(d.getTime() + IST_OFFSET_MS);
  return ist.getUTCHours();
}

/** Formats time in Asia/Kolkata (e.g. 09:42 pm). */
export function formatIstTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Formats date in Asia/Kolkata (e.g. 01 Dec 2026). */
export function formatIstDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/** Formats date + time in Asia/Kolkata. */
export function formatIstDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${formatIstDate(iso)}, ${formatIstTime(iso)}`;
}

/** Formats time strictly in IST (Asia/Kolkata, +05:30) as e.g. "6:30 PM". */
export function formatIstTime12h(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--';
  const ist = new Date(d.getTime() + IST_OFFSET_MS);
  const hours24 = ist.getUTCHours();
  const minutes = String(ist.getUTCMinutes()).padStart(2, '0');
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${minutes} ${period}`;
}

/**
 * Returns IST calendar day grouping label for upcoming/past timestamps:
 * 'Today', 'Tomorrow', or formatted IST date (e.g. '01 Jan 2027').
 */
export function getIstScheduleDayGroup(
  iso: string,
  nowMs: number = Date.now(),
): { key: string; kind: 'today' | 'tomorrow' | 'date'; formattedDate: string } {
  const target = new Date(iso);
  if (Number.isNaN(target.getTime())) {
    return { key: 'invalid', kind: 'date', formattedDate: iso };
  }
  const todayKey = toIndiaDay(new Date(nowMs));
  const tomorrowKey = addIndiaDays(todayKey, 1);
  const targetKey = toIndiaDay(target);
  const formattedDate = formatIstDate(iso);

  if (targetKey === todayKey) {
    return { key: targetKey, kind: 'today', formattedDate };
  }
  if (targetKey === tomorrowKey) {
    return { key: targetKey, kind: 'tomorrow', formattedDate };
  }
  return { key: targetKey, kind: 'date', formattedDate };
}

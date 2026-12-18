export const MIN_ADVANCE_HOURS = 2;
export const RESERVATION_WINDOW_DAYS = 30;
export const MIN_RETURN_GAP_MINUTES = 60;
export const SLOT_STEP_MINUTES = 1; // every minute can be chosen

const pad = (value: number) => value.toString().padStart(2, '0');

export function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseLocalDateKey(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return localDateKey(date) === value ? date : null;
}

export function localDateTime(dateKey: string, timeKey: string): Date | null {
  const date = parseLocalDateKey(dateKey);
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeKey);
  if (!date || !match) return null;
  date.setHours(Number(match[1]), Number(match[2]), 0, 0);
  return date;
}

export function dateKeyOffset(date: Date, offset: number): string {
  const shifted = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  shifted.setDate(shifted.getDate() + offset);
  return localDateKey(shifted);
}

export function getAvailableTimeSlots(dateKey: string, now = new Date()): string[] {
  const date = parseLocalDateKey(dateKey);
  if (!date) return [];

  const todayKey = localDateKey(now);
  const earliest = now.getTime() + MIN_ADVANCE_HOURS * 60 * 60 * 1000;
  const slots: string[] = [];
  for (let minutes = 0; minutes < 24 * 60; minutes += SLOT_STEP_MINUTES) {
    const candidate = new Date(date.getFullYear(), date.getMonth(), date.getDate(), Math.floor(minutes / 60), minutes % 60);
    if (dateKey === todayKey && candidate.getTime() < earliest) continue;
    slots.push(`${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`);
  }
  return slots;
}

export function formatReservationDateTime(dateKey: string, timeKey: string): string {
  const date = localDateTime(dateKey, timeKey);
  if (!date) return '';
  const dateLabel = date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  const timeLabel = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: true })
    .replace(/\s?(am|pm)$/i, (_, suffix: string) => ` ${suffix.toUpperCase()}`);
  return `${dateLabel} · ${timeLabel}`;
}

export function formatTimeSlot(timeKey: string): string {
  const [hours, minutes] = timeKey.split(':').map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: true })
    .replace(/\s?(am|pm)$/i, (_, suffix: string) => ` ${suffix.toUpperCase()}`);
}

// Return pick-up times. On the same day as departure, the return must be at least
// MIN_RETURN_GAP_MINUTES after the departure time.
export function getReturnTimeSlots(returnDateKey: string, departureDateKey: string, departureTimeKey: string): string[] {
  const slots = getAvailableTimeSlots(returnDateKey);
  if (returnDateKey !== departureDateKey) return slots;
  const departure = localDateTime(departureDateKey, departureTimeKey);
  if (!departure) return [];
  const earliest = departure.getTime() + MIN_RETURN_GAP_MINUTES * 60 * 1000;
  return slots.filter((slot) => {
    const candidate = localDateTime(returnDateKey, slot);
    return !!candidate && candidate.getTime() >= earliest;
  });
}

// ---- Checks for a time picked on the wheel (milliseconds) ----

const MINUTE_MS = 60 * 1000;

// The last moment that can be reserved: the end of the day RESERVATION_WINDOW_DAYS from now.
function lastReservableMs(now: number): number {
  const d = new Date(now);
  d.setDate(d.getDate() + RESERVATION_WINDOW_DAYS);
  d.setHours(23, 59, 59, 999);
  return d.getTime();
}

// The earliest departure that can be reserved, to the minute. Used as the starting point of the wheel.
export function earliestDeparture(now = Date.now()): number {
  return Math.ceil((now + MIN_ADVANCE_HOURS * 60 * MINUTE_MS) / MINUTE_MS) * MINUTE_MS;
}

// Why a departure time cannot be reserved, or an empty string when it can.
export function departureTimeProblem(at: number, now = Date.now()): string {
  if (at < now + MIN_ADVANCE_HOURS * 60 * MINUTE_MS) {
    return 'Pick-up must be at least ' + MIN_ADVANCE_HOURS + ' hours from now.';
  }
  if (at > lastReservableMs(now)) return 'Reservations can be made up to ' + RESERVATION_WINDOW_DAYS + ' days ahead.';
  return '';
}

// Why a return pick-up time cannot be reserved, or an empty string when it can.
export function returnTimeProblem(at: number, departureAt: number, now = Date.now()): string {
  if (at < departureAt + MIN_RETURN_GAP_MINUTES * MINUTE_MS) {
    return 'Return pick-up must be at least ' + MIN_RETURN_GAP_MINUTES + ' minutes after your departure.';
  }
  if (at > lastReservableMs(now)) return 'Reservations can be made up to ' + RESERVATION_WINDOW_DAYS + ' days ahead.';
  return '';
}
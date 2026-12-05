export function formatIndianInteger(absWholeRupees: number): string {
  const str = String(Math.max(0, Math.floor(absWholeRupees)));
  if (str.length <= 3) return str;
  const lastThree = str.slice(-3);
  const rest = str.slice(0, -3);
  return `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${lastThree}`;
}

/** Shared formatter displaying integer paise with rupee sign and 2 decimals (e.g. ₹1,240.50). */
export function formatPaise(
  paise: number,
  options?: { signed?: boolean; currency?: '₹' | 'Rs' },
): string {
  const rounded = Math.round(Number.isFinite(paise) ? paise : 0);
  const abs = Math.abs(rounded);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  const symbol = options?.currency ?? '₹';
  const prefix = symbol === 'Rs' ? 'Rs ' : '₹';
  const sign = rounded < 0 ? '-' : options?.signed && rounded > 0 ? '+' : '';
  return `${sign}${prefix}${formatIndianInteger(whole)}.${frac}`;
}

export function formatINR(amount: number): string {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? '-' : '';
  const abs = Math.abs(rounded);
  return `${sign}₹${formatIndianInteger(abs)}`;
}

export function formatDistance(km: number): string {
  if (km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  return `${km.toFixed(1)} km`;
}

export function formatMinutes(minutes: number): string {
  if (minutes < 60) {
    return `${Math.max(1, Math.round(minutes))} min`;
  }
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

export function formatDurationSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function maskAccountNumber(value: string): string {
  if (value.includes('@')) {
    return value;
  }
  const clean = value.replace(/\s+/g, '');
  if (clean.length <= 4) {
    return clean;
  }
  return `•••• ${clean.slice(-4)}`;
}

export function formatShortDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return isoDate;
  }
  return date.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTimeOnly(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
  });
}

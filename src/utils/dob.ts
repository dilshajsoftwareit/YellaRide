// Adds the slashes while the person types: 25122000 becomes 25/12/2000.
export const MIN_AGE = 16;

export function getLatestSelectableDobDate(today = new Date()): Date {
  const year = today.getFullYear() - MIN_AGE;
  const month = today.getMonth();
  const day = Math.min(today.getDate(), new Date(year, month + 1, 0).getDate());
  return new Date(year, month, day);
}

export function formatDobInput(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return d.slice(0, 2) + '/' + d.slice(2);
  return d.slice(0, 2) + '/' + d.slice(2, 4) + '/' + d.slice(4);
}

// Supported display values become YYYY-MM-DD. Invalid and under-age dates return null.
export function parseDob(text: string, today = new Date()): string | null {
  const value = text.trim();
  const slashDate = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  const isoDate = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const namedDate = /^(\d{2}) ([A-Za-z]{3}) (\d{4})$/.exec(value);

  let day: number;
  let month: number;
  let year: number;
  if (slashDate) {
    day = Number(slashDate[1]);
    month = Number(slashDate[2]);
    year = Number(slashDate[3]);
  } else if (isoDate) {
    year = Number(isoDate[1]);
    month = Number(isoDate[2]);
    day = Number(isoDate[3]);
  } else if (namedDate) {
    const monthIndex = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
      .indexOf(namedDate[2].toLowerCase());
    if (monthIndex < 0) return null;
    day = Number(namedDate[1]);
    month = monthIndex + 1;
    year = Number(namedDate[3]);
  } else {
    return null;
  }

  if (year < 1900) return null;
  const d = new Date(year, month - 1, day);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return null;
  if (d > getLatestSelectableDobDate(today)) return null;
  return year + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
}

// "2000-12-25" becomes "25/12/2000". Gives an empty string if there is no date.
export function displayDob(iso?: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  return m ? m[3] + '/' + m[2] + '/' + m[1] : '';
}
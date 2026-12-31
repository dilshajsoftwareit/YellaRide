type Selection = { start: number; end: number };

// Keep the entire edit until we can distinguish a single insertion from a
// prefixed paste. A native maxLength of 10 would truncate the pasted number.
export function editMobile(previous: string, raw: string, selection: Selection) {
  const digits = raw.replace(/\D/g, '');
  const reject = (overflow: boolean) => ({ phone: previous, selection, overflow });
  const accept = (phone: string) => ({ phone, selection: undefined, overflow: false });

  if (previous.length === 10 && raw.length === 11 && selection.start === selection.end) {
    const at = selection.start;
    if (raw.slice(0, at) + raw.slice(at + 1) === previous) return reject(false);
  }

  // Replacing a selection with just separators or letters isn't a deletion.
  const before = previous.slice(0, selection.start);
  const after = previous.slice(selection.end);
  if (raw && !digits) return reject(false);
  if (raw !== digits && digits === before + after) return reject(false);
  if (digits.length <= 10) return accept(digits);
  const prefixed = /^(?:91|0)(\d{10})$/.exec(digits);
  return prefixed ? accept(prefixed[1]) : reject(true);
}

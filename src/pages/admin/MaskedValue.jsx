// src/pages/admin/MaskedValue.jsx
// Shows a phone number or email hidden by default. "Show" reveals it for 15 seconds and
// tells the parent (so the reveal can be written to the activity log).
import { useEffect, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export function maskValue(value, type) {
  const text = String(value ?? '');
  if (!text || text === 'N/A') return text || '-';

  if (type === 'email') {
    const [name, domain] = text.split('@');
    return domain ? `${name.charAt(0)}•••@${domain}` : '•••';
  }

  const digits = text.replace(/\D/g, '');
  return digits.length > 4 ? `••••••${digits.slice(-4)}` : '••••';
}

export default function MaskedValue({ value, type = 'phone', label, onReveal }) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!shown) return undefined;
    const t = setTimeout(() => setShown(false), 15000);
    return () => clearTimeout(t);
  }, [shown]);

  function toggle() {
    if (!shown) onReveal?.();
    setShown((s) => !s);
  }

  return (
    <span className="masked">
      <span>{shown ? value : maskValue(value, type)}</span>
      <button
        type="button"
        className="masked-btn"
        aria-label={shown ? `Hide ${label || type}` : `Show ${label || type}`}
        onClick={toggle}
      >
        {shown ? <EyeOff size={14} /> : <Eye size={14} />}
      </button>
    </span>
  );
}
// src/pages/admin/adminKit.jsx
// Small shared helpers for the Admin pages: masking, reason dialog, activity log, saved status.
import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export const maskPhone = (value = '') => {
  const text = String(value);
  if (text.length < 6) return text;
  return text.slice(0, 3) + '•'.repeat(text.length - 5) + text.slice(-2);
};

export const maskEmail = (value = '') => {
  const [name = '', domain = ''] = String(value).split('@');
  if (!domain) return value;
  return `${name.charAt(0)}•••@${domain}`;
};

// Shows a masked value with a Show/Hide button
export function MaskedValue({ value, type = 'phone' }) {
  const [shown, setShown] = useState(false);
  const masked = type === 'email' ? maskEmail(value) : maskPhone(value);

  return (
    <span className="mask-wrap">
      <span>{shown ? value : masked}</span>
      <button
        type="button"
        className="mask-btn"
        aria-label={shown ? 'Hide value' : 'Show value'}
        onClick={() => setShown((s) => !s)}
      >
        {shown ? <EyeOff size={14} /> : <Eye size={14} />}
      </button>
    </span>
  );
}

// Popup that asks for a written reason
export function ReasonDialog({ title, message, confirmLabel = 'Confirm', onConfirm, onCancel }) {
  const [reason, setReason] = useState('');
  const valid = reason.trim().length >= 5;

  return (
    <div className="driver-profile-overlay" role="dialog" aria-modal="true" aria-label={title}>
      <div className="driver-profile-modal pm-modal">
        <div className="driver-profile-header">
          <div>
            <h2>{title}</h2>
            <p>{message}</p>
          </div>
          <button className="driver-profile-close" onClick={onCancel} aria-label="Close">×</button>
        </div>

        <div className="pm-field" style={{ marginBottom: 18 }}>
          <label htmlFor="reason-text">Reason (required, at least 5 characters)</label>
          <textarea
            id="reason-text"
            className="pm-input"
            style={{ height: 96, padding: 12, resize: 'vertical' }}
            value={reason}
            autoFocus
            onChange={(e) => setReason(e.target.value)}
          />
        </div>

        <div className="driver-profile-footer">
          <button className="driver-action" onClick={onCancel}>Cancel</button>
          <button className="pm-primary" disabled={!valid} onClick={() => onConfirm(reason.trim())}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// Activity log kept in this browser. BACKEND: POST /api/audit
const LOG_KEY = 'yellaride_admin_activity';

export function readActivity() {
  try {
    return JSON.parse(localStorage.getItem(LOG_KEY)) || [];
  } catch {
    return [];
  }
}

export function logAction(by, action, target, reason = '') {
  try {
    const entry = { id: Date.now() + Math.random(), at: new Date().toISOString(), by, action, target, reason };
    localStorage.setItem(LOG_KEY, JSON.stringify([entry, ...readActivity()].slice(0, 200)));
  } catch {
    // the log is a convenience in the demo
  }
}

// Keeps each item's status in the browser so it survives a refresh
export function usePersistedStatus(items, setItems, storageKey) {
  const [ready, setReady] = useState(false);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved) {
        setItems((previous) =>
          previous.map((item) => (saved[item.id] ? { ...item, status: saved[item.id] } : item))
        );
      }
    } catch {
      // ignore unreadable saved data
    }
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      const map = Object.fromEntries(itemsRef.current.map((item) => [item.id, item.status]));
      localStorage.setItem(storageKey, JSON.stringify(map));
    } catch {
      // ignore
    }
  }, [items, ready, storageKey]);
}
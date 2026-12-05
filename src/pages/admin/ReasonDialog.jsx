// src/pages/admin/ReasonDialog.jsx
// Asks for a written reason before a sensitive action (block, suspend, reject...).
import { useEffect, useState } from 'react';

export default function ReasonDialog({
  title,
  description,
  confirmLabel = 'Confirm',
  danger = false,
  suggestions = [],
  onConfirm,
  onCancel
}) {
  const [reason, setReason] = useState('');
  const valid = reason.trim().length >= 5;

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <div className="driver-profile-overlay" onClick={onCancel}>
      <div
        className="driver-profile-modal pm-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="reason-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="driver-profile-header">
          <div>
            <h2 id="reason-title">{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <button className="driver-profile-close" onClick={onCancel} aria-label="Close">×</button>
        </div>

        {suggestions.length > 0 && (
          <div className="pm-chips" style={{ marginBottom: 12 }}>
            {suggestions.map((s) => (
              <button type="button" key={s} className="pm-chip pm-chip-btn" onClick={() => setReason(s)}>
                {s}
              </button>
            ))}
          </div>
        )}

        <div className="pm-field">
          <label htmlFor="reason-text">Reason (at least 5 characters)</label>
          <textarea
            id="reason-text"
            className="pm-input pm-textarea"
            rows={3}
            value={reason}
            autoFocus
            onChange={(e) => setReason(e.target.value)}
          />
        </div>

        <div className="driver-profile-footer" style={{ gap: 10, marginTop: 18 }}>
          <button type="button" className="driver-action" onClick={onCancel}>Cancel</button>
          <button
            type="button"
            className={danger ? 'pm-danger' : 'pm-primary'}
            disabled={!valid}
            onClick={() => onConfirm(reason.trim())}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
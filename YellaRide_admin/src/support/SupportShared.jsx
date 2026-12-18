import { X, CheckCircle2, AlertCircle, Eye } from 'lucide-react';
import './SupportShared.css';

export function SupportBadge({ value }) {
  const v = String(value || '');
  const tone = /resolved|approved|answered|published|reviewed|completed|active|on track/i.test(v)
    ? 'green'
    : /critical|rejected|breached|missed|urgent|needs review|escalated/i.test(v)
      ? 'red'
      : /pending|open|draft|callback|high|at risk/i.test(v)
        ? 'orange'
        : 'blue';
  return <span className={`yr-sp-badge yr-sp-badge-${tone}`}>{v}</span>;
}

export function SupportNotice({ children, type = 'info' }) {
  return (
    <div className={`yr-sp-notice yr-sp-notice-${type}`} role={type === 'success' ? 'status' : undefined}>
      {type === 'success' ? <CheckCircle2 size={17} /> : type === 'readonly' ? <Eye size={17} /> : <AlertCircle size={17} />}
      <span>{children}</span>
    </div>
  );
}

export function SupportDrawer({ title, subtitle, onClose, children, footer }) {
  return (
    <div
      className="yr-sp-drawer-overlay"
      onMouseDown={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="yr-sp-drawer" role="dialog" aria-modal="true" aria-label={title}>
        <div className="yr-sp-drawer-header">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="yr-sp-icon-close" onClick={onClose} aria-label="Close">
            <X size={19} />
          </button>
        </div>
        <div className="yr-sp-drawer-body">{children}</div>
        {footer && <div className="yr-sp-drawer-footer">{footer}</div>}
      </aside>
    </div>
  );
}

export function SupportModal({ title, subtitle, onClose, children }) {
  return (
    <div
      className="yr-sp-modal-overlay"
      onMouseDown={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="yr-sp-modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="yr-sp-drawer-header">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="yr-sp-icon-close" onClick={onClose} aria-label="Close">
            <X size={19} />
          </button>
        </div>
        <div className="yr-sp-modal-body">{children}</div>
      </div>
    </div>
  );
}

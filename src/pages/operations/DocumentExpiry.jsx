// src/pages/operations/DocumentExpiry.jsx
import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { driverDocuments } from '../../data/opsModules';

const DAY = 24 * 60 * 60 * 1000;
const daysLeft = (ts) => Math.ceil((ts - Date.now()) / DAY);
const tone = (d) => (d < 0 ? 'bad' : d <= 7 ? 'bad' : d <= 30 ? 'warn' : 'good');

export default function DocumentExpiry() {
  const [window_, setWindow] = useState('30');
  const [query, setQuery] = useState('');
  const [notified, setNotified] = useState({});

  const rows = useMemo(
    () =>
      driverDocuments
        .map((d) => ({ ...d, days: daysLeft(d.expiresAt) }))
        .filter((d) => (window_ === 'all' ? true : d.days <= Number(window_)))
        .filter((d) => `${d.driver} ${d.type}`.toLowerCase().includes(query.toLowerCase()))
        .sort((a, b) => a.days - b.days),
    [window_, query]
  );

  const all = driverDocuments.map((d) => daysLeft(d.expiresAt));
  const expired = all.filter((d) => d < 0).length;
  const soon = all.filter((d) => d >= 0 && d <= 7).length;
  const month = all.filter((d) => d > 7 && d <= 30).length;

  const exportCsv = () => {
    const head = 'Driver,Document,Expires,Days left\n';
    const body = rows
      .map((r) => `${r.driver},${r.type},${new Date(r.expiresAt).toISOString().slice(0, 10)},${r.days}`)
      .join('\n');
    const url = URL.createObjectURL(new Blob([head + body], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'document-expiry.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="ox-page">
      <div className="ox-stats">
        <div className="ox-stat bad"><strong>{expired}</strong><span>Already expired</span></div>
        <div className="ox-stat bad"><strong>{soon}</strong><span>Expire within 7 days</span></div>
        <div className="ox-stat warn"><strong>{month}</strong><span>Expire in 8 to 30 days</span></div>
      </div>

      <div className="ox-toolbar">
        <div className="ox-toolbar-group">
          <input className="ox-input" placeholder="Search driver or document" aria-label="Search" value={query} onChange={(e) => setQuery(e.target.value)} />
          <select className="ox-select" aria-label="Time window" value={window_} onChange={(e) => setWindow(e.target.value)}>
            <option value="7">Within 7 days</option>
            <option value="15">Within 15 days</option>
            <option value="30">Within 30 days</option>
            <option value="all">All documents</option>
          </select>
        </div>
        <button className="ox-btn" onClick={exportCsv}><Download size={15} /> Export CSV</button>
      </div>

      <div className="ox-card ox-table-wrap">
        {rows.length === 0 ? (
          <div className="ox-empty">No documents match. Try a longer time window.</div>
        ) : (
          <table className="ox-table">
            <thead>
              <tr><th>Driver</th><th>Document</th><th>Expiry date</th><th>Status</th><th /></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><strong>{r.driver}</strong></td>
                  <td>{r.type}</td>
                  <td>{new Date(r.expiresAt).toLocaleDateString()}</td>
                  <td>
                    <span className={`ox-badge ${tone(r.days)}`}>
                      {r.days < 0 ? `Expired ${Math.abs(r.days)} days ago` : r.days === 0 ? 'Expires today' : `${r.days} days left`}
                    </span>
                  </td>
                  <td>
                    <button className="ox-btn" disabled={notified[r.id]} onClick={() => setNotified((n) => ({ ...n, [r.id]: true }))}>
                      {notified[r.id] ? 'Reminder sent' : 'Send reminder'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <p className="ox-note">Expired documents should block the driver from going online. That rule must be enforced by your backend.</p>
    </div>
  );
}
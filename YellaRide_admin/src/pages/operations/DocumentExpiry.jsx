import './DocumentExpiry.css';
import { exportTablePdf } from '../../utils/exportPdf';
// src/pages/operations/DocumentExpiry.jsx
import { useMemo, useState } from 'react';
import { Download, ChevronLeft, ChevronRight } from 'lucide-react';
import { driverDocuments } from '../../data/opsModules';
import { PersonCell } from './OpsShared';

const DAY = 24 * 60 * 60 * 1000;
const daysLeft = (ts) => Math.ceil((ts - Date.now()) / DAY);
const tone = (d) => (d < 0 ? 'bad' : d <= 7 ? 'bad' : d <= 30 ? 'warn' : 'good');

export default function DocumentExpiry() {
  const [window_, setWindow] = useState('30');
  const [query, setQuery] = useState('');
  const [notified, setNotified] = useState({});
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 8;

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

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pagedRows = rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const exportCsv = () => {
    exportTablePdf({
      filename: 'YellaRide_Document_Expiry.pdf',
      title: 'Driver Document Expiry Report',
      subtitle: 'Compliance tracker for expired and soon-expiring driver documents',
      summary: [
        { label: 'Already Expired', value: expired },
        { label: 'Within 7 Days', value: soon },
        { label: '8 to 30 Days', value: month },
        { label: 'Total Listed', value: rows.length }
      ],
      headers: ['Driver', 'Document Type', 'Expiry Date', 'Days Remaining'],
      rows: rows.map(r => [
        r.driver,
        r.type,
        new Date(r.expiresAt).toISOString().slice(0, 10),
        r.days < 0 ? `Expired (${Math.abs(r.days)}d ago)` : `${r.days} days`
      ]),
      landscape: false
    });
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
          <input className="ox-input" placeholder="Search driver or document" aria-label="Search" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} />
          <select className="ox-select" aria-label="Time window" value={window_} onChange={(e) => { setWindow(e.target.value); setPage(1); }}>
            <option value="7">Within 7 days</option>
            <option value="15">Within 15 days</option>
            <option value="30">Within 30 days</option>
            <option value="all">All documents</option>
          </select>
        </div>
        <button className="ox-btn" onClick={exportCsv}><Download size={15} /> Export PDF</button>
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
              {pagedRows.map((r) => (
                <tr key={r.id}>
                  <td><PersonCell name={r.driver} role="driver" /></td>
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
        {rows.length > 0 && (
          <div className="ops-pagination">
            <span>
              Showing <strong>{(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, rows.length)}</strong> of <strong>{rows.length}</strong> documents
            </span>
            {pageCount > 1 && (
              <nav className="ops-pagination-nav" aria-label="Document pages">
                <button type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)} aria-label="Previous">
                  <ChevronLeft size={16} />
                </button>
                {Array.from({ length: pageCount }, (_, i) => i + 1).map(n => (
                  <button key={n} type="button" className={n === currentPage ? 'selected' : ''} onClick={() => setPage(n)}>
                    {n}
                  </button>
                ))}
                <button type="button" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)} aria-label="Next">
                  <ChevronRight size={16} />
                </button>
              </nav>
            )}
          </div>
        )}
      </div>
      <p className="ox-note">Expired documents should block the driver from going online. That rule must be enforced by your backend.</p>
    </div>
  );
}
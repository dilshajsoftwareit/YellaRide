// src/pages/admin/ActivityLog.jsx
import { useState } from 'react';
import { Search, Download } from 'lucide-react';
import { readAudit, clearAudit } from '../../config/audit';
import { ROLE_LABELS } from '../../config/auth';

export default function ActivityLog() {
  const [entries, setEntries] = useState(readAudit);
  const [search, setSearch] = useState('');
  const [area, setArea] = useState('All');

  const areas = ['All', ...new Set(entries.map((e) => e.area))];

  const visible = entries.filter((e) => {
    const q = search.trim().toLowerCase();
    return (
      (area === 'All' || e.area === area) &&
      (!q || e.text.toLowerCase().includes(q) || e.by.toLowerCase().includes(q))
    );
  });

  function exportCsv() {
    const head = 'Time,Who,Role,Area,What\n';
    const body = visible
      .map((e) =>
        [new Date(e.at).toLocaleString(), e.by, ROLE_LABELS[e.role] || e.role, e.area, e.text]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(',')
      )
      .join('\n');
    const url = URL.createObjectURL(new Blob([head + body], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'activity-log.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleClear() {
    if (!window.confirm('Clear the whole activity log? This is for demos only.')) return;
    clearAudit();
    setEntries([]);
  }

  return (
    <div className="drivers-page">

      <div className="welcome-row">
        <div>
          <h2>Activity Log</h2>
          <p>Who did what, and when. Admin, Operations and Support actions in one place.</p>
        </div>
        <div className="date-chip">{entries.length} entries</div>
      </div>

      <section className="panel drivers-panel">
        <div className="driver-toolbar">
          <div className="search-box driver-search">
            <Search size={18} />
            <input type="text" placeholder="Search by person or action..." value={search}
              onChange={(e) => setSearch(e.target.value)} />
          </div>

          <div className="pm-filters">
            <select className="chart-select" value={area} aria-label="Filter by area"
              onChange={(e) => setArea(e.target.value)}>
              {areas.map((a) => <option key={a}>{a}</option>)}
            </select>
            <button className="driver-action" onClick={exportCsv}>
              <Download size={13} style={{ verticalAlign: '-2px', marginRight: 6 }} />Export CSV
            </button>
            <button className="driver-action" onClick={handleClear}>Clear log</button>
          </div>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr><th>Time</th><th>Who</th><th>Area</th><th>What happened</th></tr>
            </thead>
            <tbody>
              {visible.map((e) => (
                <tr key={e.id}>
                  <td>{new Date(e.at).toLocaleString()}</td>
                  <td>
                    <strong>{e.by}</strong>
                    <small className="pm-sub">{ROLE_LABELS[e.role] || e.role}</small>
                  </td>
                  <td>{e.area}</td>
                  <td className="pm-wrap">{e.text}</td>
                </tr>
              ))}

              {visible.length === 0 && (
                <tr><td colSpan="4" className="empty-drivers">Nothing recorded yet. Actions from Admin, Operations and Support will show here.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="driver-table-footer">Showing {visible.length} of {entries.length} entries</div>
      </section>
    </div>
  );
}

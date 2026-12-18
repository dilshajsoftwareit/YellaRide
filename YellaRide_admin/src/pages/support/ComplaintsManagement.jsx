import { useEffect, useMemo, useState } from 'react';
import {
  MessageSquareWarning, Users, CarFront, ShieldAlert, CheckCircle2,
  Search, Download, LayoutGrid, List, ArrowRight, ChevronLeft, ChevronRight
} from 'lucide-react';
import { readSupport } from '../../support/supportStore';
import { SupportBadge, SupportNotice } from '../../support/SupportShared';
import { initialsOf, exportCsvFile } from '../../support/supportHelpers';
import './ComplaintsManagement.css';

const PAGE_SIZE = 9;

export default function ComplaintsManagement({ readOnly = false, navigate = () => {} }) {
  const [data, setData] = useState(readSupport);
  const [roleFilter, setRoleFilter] = useState('All');
  const [categoryChip, setCategoryChip] = useState('All');
  const [severityFilter, setSeverityFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState('cards');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const sync = () => setData(readSupport());
    window.addEventListener('yellaride-support-change', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('yellaride-support-change', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const allComplaints = useMemo(
    () =>
      (data.tickets || []).map(t => ({
        ...t,
        complaintId: t.id.replace('TKT', 'CMP')
      })),
    [data.tickets]
  );

  const passengerComplaints = allComplaints.filter(c => c.requesterType === 'Passenger');
  const driverComplaints = allComplaints.filter(c => c.requesterType === 'Driver');
  const severeCount = allComplaints.filter(c => ['High', 'Critical'].includes(c.priority) && c.status !== 'Resolved').length;
  const resolvedCount = allComplaints.filter(c => c.status === 'Resolved').length;
  const resolutionPct = Math.round((resolvedCount / Math.max(1, allComplaints.length)) * 100);
  const passengerPct = Math.round((passengerComplaints.length / Math.max(1, allComplaints.length)) * 100);
  const driverPct = 100 - passengerPct;

  const categories = useMemo(
    () => ['All', ...new Set(allComplaints.map(c => c.category).filter(Boolean))],
    [allComplaints]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allComplaints.filter(c => {
      if (roleFilter !== 'All' && c.requesterType !== roleFilter) return false;
      if (categoryChip !== 'All' && c.category !== categoryChip) return false;
      if (severityFilter !== 'All' && c.priority !== severityFilter) return false;
      if (!q) return true;
      return [c.complaintId, c.id, c.requester, c.subject, c.category, c.rideId]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [allComplaints, roleFilter, categoryChip, severityFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const launchInvestigation = ticketId => {
    sessionStorage.setItem('yellaride_support_investigate_ticket', ticketId);
    navigate('investigation');
  };

  return (
    <div className="yr-sp-page sp-complaints-page">
      <div className="yr-sp-header">
        <div>
          <h1><MessageSquareWarning size={24} /> Complaints Management</h1>
          <p>Segment passenger and driver grievances by category and severity, then route to case investigators.</p>
        </div>
        <div className="yr-sp-header-actions">
          <div className="sp-cmp-view-toggle" role="group" aria-label="View mode">
            <button type="button" className={viewMode === 'cards' ? 'active' : ''} onClick={() => setViewMode('cards')}>
              <LayoutGrid size={15} /> Cards
            </button>
            <button type="button" className={viewMode === 'table' ? 'active' : ''} onClick={() => setViewMode('table')}>
              <List size={15} /> Table
            </button>
          </div>
          <button
            type="button"
            className="yr-sp-btn yr-sp-btn-secondary"
            onClick={() =>
              exportCsvFile(
                'yellaride-complaints.csv',
                ['Complaint ID', 'Ticket ID', 'Complainant', 'Role', 'Category', 'Severity', 'Issue', 'Status'],
                filtered.map(c => [c.complaintId, c.id, c.requester, c.requesterType, c.category, c.priority, c.subject, c.status])
              )
            }
          >
            <Download size={15} /> Export
          </button>
        </div>
      </div>

      {readOnly && <SupportNotice type="readonly">Admin Read-Only Mode — inspect passenger and driver complaint patterns.</SupportNotice>}

      <div className="yr-sp-kpi-grid">
        <article className="yr-sp-kpi yr-sp-kpi-blue">
          <div className="yr-sp-kpi-top"><Users size={21} /><span>Passenger Grievances</span></div>
          <strong className="yr-sp-kpi-value">{passengerComplaints.length}</strong>
          <span className="yr-sp-kpi-sub">{passengerPct}% of total complaints</span>
        </article>
        <article className="yr-sp-kpi yr-sp-kpi-teal">
          <div className="yr-sp-kpi-top"><CarFront size={21} /><span>Driver Grievances</span></div>
          <strong className="yr-sp-kpi-value">{driverComplaints.length}</strong>
          <span className="yr-sp-kpi-sub">{driverPct}% of total complaints</span>
        </article>
        <article className="yr-sp-kpi yr-sp-kpi-red">
          <div className="yr-sp-kpi-top"><ShieldAlert size={21} /><span>High / Critical Active</span></div>
          <strong className="yr-sp-kpi-value">{severeCount}</strong>
          <span className="yr-sp-kpi-sub">Require priority investigation</span>
        </article>
        <article className="yr-sp-kpi yr-sp-kpi-green">
          <div className="yr-sp-kpi-top"><CheckCircle2 size={21} /><span>Resolution Rate</span></div>
          <strong className="yr-sp-kpi-value">{resolutionPct}%</strong>
          <span className="yr-sp-kpi-sub">{resolvedCount} of {allComplaints.length} closed</span>
        </article>
      </div>

      {/* Passenger vs Driver visual breakdown bar */}
      <section className="yr-sp-panel sp-cmp-split-card">
        <div className="sp-cmp-split-top">
          <div>
            <h3>Passenger vs. Driver Complaint Ratio</h3>
            <p>Click a segment below to isolate either side of the marketplace.</p>
          </div>
          <div className="yr-sp-pill-tabs">
            {['All', 'Passenger', 'Driver'].map(role => (
              <button
                key={role}
                type="button"
                className={roleFilter === role ? 'active' : ''}
                onClick={() => { setRoleFilter(role); setPage(1); }}
              >
                {role === 'All' ? 'All Grievances' : `${role}s`}
                <span className="yr-sp-pill-count">
                  {role === 'All' ? allComplaints.length : role === 'Passenger' ? passengerComplaints.length : driverComplaints.length}
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="sp-cmp-ratio-bar" aria-label="Passenger vs driver complaint share">
          <div className="sp-cmp-ratio-passenger" style={{ width: `${passengerPct}%` }}>
            Passenger {passengerPct}%
          </div>
          <div className="sp-cmp-ratio-driver" style={{ width: `${driverPct}%` }}>
            Driver {driverPct}%
          </div>
        </div>
      </section>

      {/* Category chips + search */}
      <div className="yr-sp-filter-bar">
        <label className="yr-sp-search">
          <Search size={16} />
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search complaint ID, complainant, ride ID, or issue..."
          />
        </label>
        <select className="yr-sp-select" aria-label="Severity" value={severityFilter} onChange={e => { setSeverityFilter(e.target.value); setPage(1); }}>
          {['All', 'Critical', 'High', 'Medium', 'Low'].map(s => (
            <option key={s} value={s}>{s === 'All' ? 'All Severities' : s}</option>
          ))}
        </select>
        <div className="sp-cmp-chips">
          {categories.map(cat => (
            <button
              key={cat}
              type="button"
              className={categoryChip === cat ? 'active' : ''}
              onClick={() => { setCategoryChip(cat); setPage(1); }}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {viewMode === 'cards' ? (
        <div className="sp-cmp-grid">
          {visible.map(c => (
            <article key={c.complaintId} className={`sp-cmp-card severity-${String(c.priority).toLowerCase()}`}>
              <div className="sp-cmp-card-top">
                <span className="yr-sp-id-chip">{c.complaintId}</span>
                <span className={`sp-cmp-role-tag ${c.requesterType === 'Driver' ? 'driver' : 'passenger'}`}>
                  {c.requesterType}
                </span>
                <SupportBadge value={c.priority} />
              </div>

              <h3>{c.subject}</h3>

              <div className="sp-cmp-card-person">
                <span className="yr-sp-avatar">{initialsOf(c.requester)}</span>
                <div>
                  <strong>{c.requester}</strong>
                  <small>Ride {c.rideId} · {c.category}</small>
                </div>
              </div>

              <div className="sp-cmp-card-footer">
                <div>
                  <SupportBadge value={c.status} />
                  <small>Agent: {c.agent}</small>
                </div>
                <button
                  type="button"
                  className="yr-sp-btn yr-sp-btn-soft yr-sp-btn-sm"
                  onClick={() => launchInvestigation(c.id)}
                >
                  Investigate <ArrowRight size={14} />
                </button>
              </div>
            </article>
          ))}
          {!visible.length && <div className="yr-sp-panel yr-sp-empty">No complaints match your filters.</div>}
        </div>
      ) : (
        <div className="yr-sp-table-card">
          <div className="yr-sp-table-scroll">
            <table className="yr-sp-table">
              <thead>
                <tr>
                  <th>Complaint ID</th>
                  <th>Complainant</th>
                  <th>Role</th>
                  <th>Category</th>
                  <th>Issue Summary</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>Investigate</th>
                </tr>
              </thead>
              <tbody>
                {visible.map(c => (
                  <tr key={c.complaintId}>
                    <td><span className="yr-sp-id-chip">{c.complaintId}</span></td>
                    <td><strong>{c.requester}</strong></td>
                    <td>
                      <span className={`sp-cmp-role-tag ${c.requesterType === 'Driver' ? 'driver' : 'passenger'}`}>
                        {c.requesterType}
                      </span>
                    </td>
                    <td>{c.category}</td>
                    <td>{c.subject}</td>
                    <td><SupportBadge value={c.priority} /></td>
                    <td><SupportBadge value={c.status} /></td>
                    <td>
                      <button type="button" className="yr-sp-btn yr-sp-btn-soft yr-sp-btn-sm" onClick={() => launchInvestigation(c.id)}>
                        Investigate <ArrowRight size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
                {!visible.length && (
                  <tr>
                    <td colSpan={8} className="yr-sp-empty">No complaints match your filters.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="yr-sp-panel sp-cmp-pager">
        <span>
          Showing {filtered.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0}–{Math.min(currentPage * PAGE_SIZE, filtered.length)} of {filtered.length} complaints
        </span>
        <div className="yr-sp-pagination-btns">
          <button type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)} aria-label="Previous">
            <ChevronLeft size={16} />
          </button>
          {Array.from({ length: Math.min(totalPages, 6) }, (_, i) => {
            const start = Math.max(1, Math.min(totalPages - 5, currentPage - 2));
            return start + i;
          })
            .filter(n => n <= totalPages)
            .map(n => (
              <button key={n} type="button" className={n === currentPage ? 'active' : ''} onClick={() => setPage(n)}>
                {n}
              </button>
            ))}
          <button type="button" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)} aria-label="Next">
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

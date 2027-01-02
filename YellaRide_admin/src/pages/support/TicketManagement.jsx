import { useEffect, useMemo, useState } from 'react';
import {
  Ticket, Plus, Download, Search, Eye, Send, CheckCircle2,
  AlertTriangle, Clock3, Layers, ChevronLeft, ChevronRight, Paperclip,
  LayoutGrid, List, ArrowRight, ShieldAlert
} from 'lucide-react';
import { readSupport, mutate, sendToAdmin, agentNames } from '../../support/supportStore';
import {
  SupportBadge, SupportNotice, SupportDrawer, SupportModal
} from '../../support/SupportShared';
import { initialsOf, exportCsvFile } from '../../support/supportHelpers';
import { HELP_CATEGORIES, HELP_CHANNELS } from '../../config/passengerServices';
import './TicketManagement.css';

const PAGE_SIZE = 8;

const isSeriousComplaint = t =>
  ['Critical', 'High'].includes(t.priority) ||
  ['Captain & Vehicle Issues', 'Safety', 'Behavior'].includes(t.category) ||
  String(t.subject || '').toLowerCase().includes('unsafe');

export default function TicketManagement({ readOnly = false, actor = 'Support Agent', navigate = () => {} }) {
  const [data, setData] = useState(readSupport);
  const [statusTab, setStatusTab] = useState('All');
  const [caseType, setCaseType] = useState('All'); // All | Routine | Complaint
  const [roleFilter, setRoleFilter] = useState('All'); // All | Passenger | Driver
  const [viewMode, setViewMode] = useState('table'); // table | cards
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [priority, setPriority] = useState('All');
  const [agentFilter, setAgentFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [toast, setToast] = useState('');

  // Create ticket modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newForm, setNewForm] = useState({
    requester: '',
    requesterType: 'Passenger',
    rideId: '',
    category: HELP_CATEGORIES[0],
    channel: HELP_CHANNELS[0],
    priority: 'Medium',
    subject: ''
  });

  // Active ticket drawer (lazily picks up deep-linked ticket from sessionStorage)
  const initialDeepTicket = (() => {
    const targetId = sessionStorage.getItem('yellaride_support_open_ticket');
    if (!targetId) return null;
    sessionStorage.removeItem('yellaride_support_open_ticket');
    return readSupport().tickets.find(t => t.id === targetId) || null;
  })();

  const [selectedId, setSelectedId] = useState(() => initialDeepTicket?.id || null);
  const [drawerTab, setDrawerTab] = useState('manage');
  const [editStatus, setEditStatus] = useState(() => initialDeepTicket?.status || '');
  const [editPriority, setEditPriority] = useState(() => initialDeepTicket?.priority || '');
  const [editAgent, setEditAgent] = useState(() => initialDeepTicket?.agent || '');
  const [replyText, setReplyText] = useState('');
  const [noteText, setNoteText] = useState('');
  const [actionReason, setActionReason] = useState('');

  useEffect(() => {
    const sync = () => setData(readSupport());
    window.addEventListener('yellaride-support-change', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('yellaride-support-change', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const tickets = useMemo(() => data.tickets || [], [data.tickets]);
  const selected = useMemo(
    () => tickets.find(t => t.id === selectedId) || null,
    [tickets, selectedId]
  );

  const openDrawer = ticket => {
    setSelectedId(ticket.id);
    setDrawerTab('manage');
    setEditStatus(ticket.status);
    setEditPriority(ticket.priority);
    setEditAgent(ticket.agent);
    setReplyText('');
    setNoteText('');
    setActionReason('');
  };

  const categories = useMemo(
    () => ['All', ...new Set(tickets.map(t => t.category).filter(Boolean))],
    [tickets]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter(t => {
      if (statusTab !== 'All' && t.status !== statusTab) return false;
      if (roleFilter !== 'All' && t.requesterType !== roleFilter) return false;
      if (caseType === 'Complaint' && !isSeriousComplaint(t)) return false;
      if (caseType === 'Routine' && isSeriousComplaint(t)) return false;
      if (category !== 'All' && t.category !== category) return false;
      if (priority !== 'All' && t.priority !== priority) return false;
      if (agentFilter !== 'All' && t.agent !== agentFilter) return false;
      if (!q) return true;
      return [t.id, t.rideId, t.requester, t.subject, t.category, t.agent]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [tickets, statusTab, roleFilter, caseType, category, priority, agentFilter, search]);

  const launchInvestigation = ticketId => {
    sessionStorage.setItem('yellaride_support_investigate_ticket', ticketId);
    navigate('investigation');
  };

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const saveAction = (label, ref, fn, before = '', after = '') => {
    if (readOnly) return;
    mutate(actor, label, ref, fn, before, after);
    setToast(`${label} saved for ${ref}.`);
  };

  const handleCreateTicket = e => {
    e.preventDefault();
    if (readOnly || !newForm.requester.trim() || !newForm.subject.trim()) return;
    const id = `TKT-${Date.now().toString().slice(-5)}`;
    const timestamp = new Date().toLocaleString('en-IN');
    saveAction('Created support ticket', id, store => {
      store.tickets.unshift({
        id,
        rideId: newForm.rideId.trim() || 'Not linked',
        requester: newForm.requester.trim(),
        requesterType: newForm.requesterType,
        channel: newForm.channel || 'Raise a Ticket',
        subject: newForm.subject.trim(),
        category: newForm.category,
        priority: newForm.priority,
        status: 'Open',
        agent: actor,
        created: timestamp,
        notes: [],
        replies: [],
        history: [{ action: 'Ticket created', at: timestamp, by: actor }],
        resolution: '',
        evidence: 'No attachments',
        slaHours: newForm.priority === 'Critical' ? 1 : 24
      });
    });
    setCreateOpen(false);
    setNewForm({ requester: '', requesterType: 'Passenger', rideId: '', category: 'Ride', priority: 'Medium', subject: '' });
  };

  const handleUploadEvidence = async e => {
    const file = e.target.files?.[0];
    if (!file || !selected || readOnly) return;
    if (file.size > 900000) {
      setToast('Please choose a file smaller than 900 KB for local demo storage.');
      return;
    }
    const dataUrl = await new Promise(resolve => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(file);
    });
    saveAction('Attached ticket evidence', selected.id, store => {
      const item = store.tickets.find(t => t.id === selected.id);
      if (item) {
        item.evidenceFiles = [...(item.evidenceFiles || []), { name: file.name, dataUrl }];
        item.evidence = `${item.evidenceFiles.length} file(s) attached`;
      }
    });
  };

  const openCount = tickets.filter(t => t.status === 'Open').length;
  const inProgressCount = tickets.filter(t => t.status === 'In Progress').length;
  const highRiskCount = tickets.filter(t => isSeriousComplaint(t) && t.status !== 'Resolved').length;
  const resolvedCount = tickets.filter(t => t.status === 'Resolved').length;
  const passengerCount = tickets.filter(t => t.requesterType === 'Passenger').length;
  const driverCount = tickets.filter(t => t.requesterType === 'Driver').length;
  const passengerPct = Math.round((passengerCount / Math.max(1, tickets.length)) * 100);
  const driverPct = 100 - passengerPct;

  return (
    <div className="yr-sp-page sp-tickets-page">
      <div className="yr-sp-header">
        <div>
          <h1><Ticket size={24} /> Tickets &amp; Complaints</h1>
          <p>Unified queue for routine passenger/driver help tickets and serious complaints routed to investigation.</p>
        </div>
        <div className="yr-sp-header-actions">
          <div className="sp-tk-view-toggle" role="group" aria-label="View mode">
            <button type="button" className={viewMode === 'table' ? 'active' : ''} onClick={() => setViewMode('table')}>
              <List size={15} /> Table
            </button>
            <button type="button" className={viewMode === 'cards' ? 'active' : ''} onClick={() => setViewMode('cards')}>
              <LayoutGrid size={15} /> Cards
            </button>
          </div>
          {!readOnly && (
            <button type="button" className="yr-sp-btn" onClick={() => setCreateOpen(true)}>
              <Plus size={16} /> Create Ticket
            </button>
          )}
          <button
            type="button"
            className="yr-sp-btn yr-sp-btn-secondary"
            onClick={() =>
              exportCsvFile(
                'yellaride-tickets-complaints.csv',
                ['Ticket ID', 'Type', 'Ride ID', 'Customer', 'Role', 'Issue', 'Category', 'Priority', 'Agent', 'Status', 'Created'],
                filtered.map(t => [
                  t.id, isSeriousComplaint(t) ? 'Serious Complaint' : 'Routine Ticket',
                  t.rideId, t.requester, t.requesterType, t.subject, t.category, t.priority, t.agent, t.status, t.created
                ])
              )
            }
          >
            <Download size={15} /> Export PDF
          </button>
        </div>
      </div>

      {readOnly && <SupportNotice type="readonly">Admin Read-Only Mode — ticket creation, edits, and replies are disabled.</SupportNotice>}
      {toast && <SupportNotice type="success">{toast}</SupportNotice>}

      <div className="yr-sp-kpi-grid">
        <article className="yr-sp-kpi yr-sp-kpi-blue">
          <div className="yr-sp-kpi-top"><Layers size={21} /><span>Active Queue</span></div>
          <strong className="yr-sp-kpi-value">{tickets.length - resolvedCount}</strong>
          <span className="yr-sp-kpi-sub">{tickets.length} total tickets logged</span>
        </article>
        <article className="yr-sp-kpi yr-sp-kpi-orange">
          <div className="yr-sp-kpi-top"><Clock3 size={21} /><span>Open / Waiting</span></div>
          <strong className="yr-sp-kpi-value">{openCount}</strong>
          <span className="yr-sp-kpi-sub">Needs first agent response</span>
        </article>
        <article className="yr-sp-kpi yr-sp-kpi-purple">
          <div className="yr-sp-kpi-top"><AlertTriangle size={21} /><span>Priority SLA Risk</span></div>
          <strong className="yr-sp-kpi-value">{highRiskCount}</strong>
          <span className="yr-sp-kpi-sub">High &amp; Critical unresolved</span>
        </article>
        <article className="yr-sp-kpi yr-sp-kpi-green">
          <div className="yr-sp-kpi-top"><CheckCircle2 size={21} /><span>Resolved Tickets</span></div>
          <strong className="yr-sp-kpi-value">{resolvedCount}</strong>
          <span className="yr-sp-kpi-sub">{inProgressCount} currently in progress</span>
        </article>
      </div>

      {/* Unified Marketplace Ratio + Case Type Switch */}
      <section className="yr-sp-panel sp-tk-split-card">
        <div className="sp-tk-split-top">
          <div className="yr-sp-pill-tabs" role="tablist" aria-label="Case type filter">
            {[
              ['All', 'All Cases', tickets.length],
              ['Routine', 'Routine Tickets', tickets.filter(t => !isSeriousComplaint(t)).length],
              ['Complaint', 'Serious Complaints', tickets.filter(t => isSeriousComplaint(t)).length]
            ].map(([val, label, cnt]) => (
              <button
                key={val}
                type="button"
                className={caseType === val ? 'active' : ''}
                onClick={() => { setCaseType(val); setPage(1); }}
              >
                {label} <span className="yr-sp-pill-count">{cnt}</span>
              </button>
            ))}
          </div>

          <div className="yr-sp-pill-tabs" role="tablist" aria-label="Requester role filter">
            {[
              ['All', 'All Users', tickets.length],
              ['Passenger', 'Passengers', passengerCount],
              ['Driver', 'Drivers', driverCount]
            ].map(([val, label, cnt]) => (
              <button
                key={val}
                type="button"
                className={roleFilter === val ? 'active' : ''}
                onClick={() => { setRoleFilter(val); setPage(1); }}
              >
                {label} <span className="yr-sp-pill-count">{cnt}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="sp-tk-ratio-bar" aria-label="Passenger vs driver ticket share">
          <div className="sp-tk-ratio-passenger" style={{ width: `${passengerPct}%` }}>
            Passengers {passengerPct}% ({passengerCount})
          </div>
          <div className="sp-tk-ratio-driver" style={{ width: `${driverPct}%` }}>
            Drivers {driverPct}% ({driverCount})
          </div>
        </div>
      </section>

      <div className="yr-sp-pill-tabs" role="tablist" aria-label="Ticket status filter">
        {['All', 'Open', 'In Progress', 'Pending', 'Escalated', 'Resolved'].map(st => {
          const count = st === 'All' ? tickets.length : tickets.filter(t => t.status === st).length;
          return (
            <button
              key={st}
              type="button"
              role="tab"
              aria-selected={statusTab === st}
              className={statusTab === st ? 'active' : ''}
              onClick={() => { setStatusTab(st); setPage(1); }}
            >
              {st === 'All' ? 'All Tickets' : st}
              <span className="yr-sp-pill-count">{count}</span>
            </button>
          );
        })}
      </div>

      <div className="yr-sp-filter-bar">
        <label className="yr-sp-search">
          <Search size={16} />
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search by ticket ID, ride ID, customer name or issue..."
          />
        </label>
        <select className="yr-sp-select" aria-label="Category" value={category} onChange={e => { setCategory(e.target.value); setPage(1); }}>
          {categories.map(c => <option key={c} value={c}>{c === 'All' ? 'All Categories' : c}</option>)}
        </select>
        <select className="yr-sp-select" aria-label="Priority" value={priority} onChange={e => { setPriority(e.target.value); setPage(1); }}>
          {['All', 'Critical', 'High', 'Medium', 'Low'].map(p => <option key={p} value={p}>{p === 'All' ? 'All Priorities' : p}</option>)}
        </select>
        <select className="yr-sp-select" aria-label="Agent" value={agentFilter} onChange={e => { setAgentFilter(e.target.value); setPage(1); }}>
          {['All', ...agentNames].map(a => <option key={a} value={a}>{a === 'All' ? 'All Agents' : a}</option>)}
        </select>
      </div>

      {viewMode === 'table' ? (
      <div className="yr-sp-table-card">
        <div className="yr-sp-table-scroll">
          <table className="yr-sp-table">
            <thead>
              <tr>
                <th>Ticket ID</th>
                <th>Requester</th>
                <th>Issue &amp; Ride</th>
                <th>Category</th>
                <th>Priority</th>
                <th>Assigned Agent</th>
                <th>SLA</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map(t => (
                <tr key={t.id}>
                  <td>
                    <span className="yr-sp-id-chip">{t.id}</span>
                    {isSeriousComplaint(t) && (
                      <span className="sp-tk-complaint-tag"><ShieldAlert size={11} /> Complaint</span>
                    )}
                  </td>
                  <td>
                    <div className="yr-sp-person">
                      <span className="yr-sp-avatar">{initialsOf(t.requester)}</span>
                      <div className="yr-sp-person-meta">
                        <strong>{t.requester}</strong>
                        <small>{t.requesterType}</small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="sp-tk-issue">
                      <strong>{t.subject}</strong>
                      <small>{t.rideId} · {t.created}</small>
                    </div>
                  </td>
                  <td>{t.category}</td>
                  <td><SupportBadge value={t.priority} /></td>
                  <td>{t.agent}</td>
                  <td><span className="sp-tk-sla">{t.slaHours || 24}h target</span></td>
                  <td><SupportBadge value={t.status} /></td>
                  <td>
                    <div className="sp-tk-row-actions">
                      <button type="button" className="yr-sp-btn yr-sp-btn-soft yr-sp-btn-sm" onClick={() => openDrawer(t)}>
                        <Eye size={14} /> Manage
                      </button>
                      {isSeriousComplaint(t) && (
                        <button type="button" className="yr-sp-btn yr-sp-btn-secondary yr-sp-btn-sm" onClick={() => launchInvestigation(t.id)} title="Open in Complaint Investigation">
                          Investigate <ArrowRight size={13} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!visible.length && (
                <tr>
                  <td colSpan={9} className="yr-sp-empty">No tickets match the current search or filters.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="yr-sp-pagination">
          <span>
            Showing {filtered.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0}–{Math.min(currentPage * PAGE_SIZE, filtered.length)} of {filtered.length} tickets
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
      ) : (
      <div className="sp-tk-cards-wrap">
        <div className="sp-tk-card-grid">
          {visible.map(t => (
            <article key={t.id} className={`sp-tk-card severity-${String(t.priority || 'medium').toLowerCase()}`}>
              <div className="sp-tk-card-top">
                <span className="yr-sp-id-chip">{t.id}</span>
                <span className={`sp-tk-role-chip ${String(t.requesterType || '').toLowerCase()}`}>{t.requesterType}</span>
                {isSeriousComplaint(t) && <span className="sp-tk-complaint-tag"><ShieldAlert size={11} /> Complaint</span>}
                <SupportBadge value={t.priority} />
              </div>
              <h4>{t.subject}</h4>
              <div className="sp-tk-card-person">
                <span className="yr-sp-avatar">{initialsOf(t.requester)}</span>
                <div>
                  <strong>{t.requester}</strong>
                  <small>{t.rideId} · {t.category}</small>
                </div>
              </div>
              <div className="sp-tk-card-foot">
                <div>
                  <SupportBadge value={t.status} />
                  <small>Agent: {t.agent}</small>
                </div>
                <div className="sp-tk-row-actions">
                  <button type="button" className="yr-sp-btn yr-sp-btn-soft yr-sp-btn-sm" onClick={() => openDrawer(t)}>
                    <Eye size={14} /> Manage
                  </button>
                  {isSeriousComplaint(t) && (
                    <button type="button" className="yr-sp-btn yr-sp-btn-secondary yr-sp-btn-sm" onClick={() => launchInvestigation(t.id)}>
                      Investigate <ArrowRight size={13} />
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
          {!visible.length && (
            <div className="yr-sp-panel yr-sp-empty">No tickets match the current search or filters.</div>
          )}
        </div>

        <div className="yr-sp-table-card">
          <div className="yr-sp-pagination">
            <span>
              Showing {filtered.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0}–{Math.min(currentPage * PAGE_SIZE, filtered.length)} of {filtered.length} tickets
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
      </div>
      )}

      {createOpen && (
        <SupportModal
          title="Create Support Ticket"
          subtitle="Log a new passenger or driver request into the live support queue."
          onClose={() => setCreateOpen(false)}
        >
          <form className="sp-tk-create-form" onSubmit={handleCreateTicket}>
            <div className="yr-sp-fact-grid">
              <label className="yr-sp-field">
                <span>Customer Name</span>
                <input required value={newForm.requester} onChange={e => setNewForm(f => ({ ...f, requester: e.target.value }))} placeholder="e.g. Priya Sharma" />
              </label>
              <label className="yr-sp-field">
                <span>Account Type</span>
                <select value={newForm.requesterType} onChange={e => setNewForm(f => ({ ...f, requesterType: e.target.value }))}>
                  <option value="Passenger">Passenger</option>
                  <option value="Driver">Driver</option>
                </select>
              </label>
              <label className="yr-sp-field">
                <span>Ride / Parcel ID (optional)</span>
                <input value={newForm.rideId} onChange={e => setNewForm(f => ({ ...f, rideId: e.target.value }))} placeholder="e.g. YR-2009 or PCL-4001" />
              </label>
              <label className="yr-sp-field">
                <span>Help Category</span>
                <select value={newForm.category} onChange={e => setNewForm(f => ({ ...f, category: e.target.value }))}>
                  {HELP_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label className="yr-sp-field">
                <span>Support Channel</span>
                <select value={newForm.channel} onChange={e => setNewForm(f => ({ ...f, channel: e.target.value }))}>
                  {HELP_CHANNELS.map(ch => <option key={ch} value={ch}>{ch}</option>)}
                </select>
              </label>
              <label className="yr-sp-field">
                <span>Priority</span>
                <select value={newForm.priority} onChange={e => setNewForm(f => ({ ...f, priority: e.target.value }))}>
                  {['Low', 'Medium', 'High', 'Critical'].map(p => <option key={p}>{p}</option>)}
                </select>
              </label>
            </div>
            <label className="yr-sp-field">
              <span>Issue Description</span>
              <textarea required value={newForm.subject} onChange={e => setNewForm(f => ({ ...f, subject: e.target.value }))} placeholder="Describe what happened..." />
            </label>
            <div className="sp-tk-form-actions">
              <button type="button" className="yr-sp-btn yr-sp-btn-secondary" onClick={() => setCreateOpen(false)}>Cancel</button>
              <button type="submit" className="yr-sp-btn"><Plus size={15} /> Create Ticket</button>
            </div>
          </form>
        </SupportModal>
      )}

      {selected && (
        <SupportDrawer
          title={`Ticket ${selected.id}`}
          subtitle={`${selected.requester} (${selected.requesterType}) · Ride ${selected.rideId}`}
          onClose={() => setSelectedId(null)}
        >
          <div className="yr-sp-fact-grid">
            <div className="yr-sp-fact"><small>Issue</small><strong>{selected.subject}</strong></div>
            <div className="yr-sp-fact"><small>Help Category</small><strong>{selected.category}</strong></div>
            <div className="yr-sp-fact"><small>Support Channel</small><strong>{selected.channel || 'Raise a Ticket'}</strong></div>
            <div className="yr-sp-fact"><small>Status</small><div><SupportBadge value={selected.status} /></div></div>
            <div className="yr-sp-fact"><small>Priority</small><div><SupportBadge value={selected.priority} /></div></div>
            <div className="yr-sp-fact"><small>Reference ID</small><strong>{selected.rideId}</strong></div>
          </div>

          <div className="yr-sp-pill-tabs">
            {[
              ['manage', 'Queue & Actions'],
              ['conversation', `Replies (${(selected.replies || []).length})`],
              ['evidence', `Evidence (${(selected.evidenceFiles || []).length})`],
              ['history', 'History']
            ].map(([id, label]) => (
              <button key={id} type="button" className={drawerTab === id ? 'active' : ''} onClick={() => setDrawerTab(id)}>
                {label}
              </button>
            ))}
          </div>

          {drawerTab === 'manage' && (
            <div className="sp-tk-drawer-section">
              {!readOnly ? (
                <>
                  <div className="yr-sp-fact-grid">
                    <label className="yr-sp-field">
                      <span>Status</span>
                      <select value={editStatus} onChange={e => setEditStatus(e.target.value)}>
                        {['Open', 'In Progress', 'Pending', 'Escalated', 'Resolved'].map(s => <option key={s}>{s}</option>)}
                      </select>
                    </label>
                    <label className="yr-sp-field">
                      <span>Priority</span>
                      <select value={editPriority} onChange={e => setEditPriority(e.target.value)}>
                        {['Low', 'Medium', 'High', 'Critical'].map(p => <option key={p}>{p}</option>)}
                      </select>
                    </label>
                  </div>
                  <label className="yr-sp-field">
                    <span>Assigned Agent</span>
                    <select value={editAgent} onChange={e => setEditAgent(e.target.value)}>
                      {agentNames.map(a => <option key={a}>{a}</option>)}
                    </select>
                  </label>
                  <button
                    type="button"
                    className="yr-sp-btn"
                    onClick={() => {
                      saveAction(
                        'Updated ticket properties',
                        selected.id,
                        store => {
                          const t = store.tickets.find(x => x.id === selected.id);
                          if (t) {
                            t.status = editStatus;
                            t.priority = editPriority;
                            t.agent = editAgent;
                            t.history.push({
                              action: `Updated to ${editStatus} / ${editPriority} (${editAgent})`,
                              at: new Date().toLocaleString('en-IN'),
                              by: actor
                            });
                          }
                        },
                        `${selected.status} / ${selected.priority}`,
                        `${editStatus} / ${editPriority}`
                      );
                    }}
                  >
                    Save Queue Changes
                  </button>

                  <div className="sp-tk-divider" />

                  <label className="yr-sp-field">
                    <span>Resolution or Escalation Reason</span>
                    <textarea
                      value={actionReason}
                      onChange={e => setActionReason(e.target.value)}
                      placeholder="Summarize findings before resolving or escalating to Admin..."
                    />
                  </label>
                  <div className="sp-tk-drawer-actions">
                    <button
                      type="button"
                      className="yr-sp-btn yr-sp-btn-success"
                      disabled={!actionReason.trim()}
                      onClick={() => {
                        saveAction('Resolved ticket', selected.id, store => {
                          const t = store.tickets.find(x => x.id === selected.id);
                          if (t) {
                            t.status = 'Resolved';
                            t.resolution = actionReason.trim();
                            t.history.push({ action: `Resolved: ${actionReason.trim()}`, at: new Date().toLocaleString('en-IN'), by: actor });
                          }
                        });
                        setEditStatus('Resolved');
                        setActionReason('');
                      }}
                    >
                      <CheckCircle2 size={15} /> Resolve Ticket
                    </button>
                    <button
                      type="button"
                      className="yr-sp-btn yr-sp-btn-danger"
                      disabled={!actionReason.trim()}
                      onClick={() => {
                        saveAction('Escalated ticket to Admin', selected.id, store => {
                          const t = store.tickets.find(x => x.id === selected.id);
                          if (t) {
                            t.status = 'Escalated';
                            t.notes.push({ by: actor, text: actionReason.trim(), at: new Date().toLocaleString('en-IN') });
                            t.history.push({ action: `Escalated: ${actionReason.trim()}`, at: new Date().toLocaleString('en-IN'), by: actor });
                          }
                        });
                        sendToAdmin(actor, `Ticket escalation · ${selected.id}`, `${selected.subject} — ${actionReason.trim()}`, selected.id);
                        setEditStatus('Escalated');
                        setActionReason('');
                      }}
                    >
                      <AlertTriangle size={15} /> Escalate to Admin
                    </button>
                  </div>
                </>
              ) : (
                <SupportNotice type="readonly">Editing is locked in Admin Read-Only mode.</SupportNotice>
              )}
            </div>
          )}

          {drawerTab === 'conversation' && (
            <div className="sp-tk-drawer-section">
              <div className="sp-tk-thread">
                {(selected.replies || []).length ? (
                  selected.replies.map((r, i) => (
                    <div key={i} className="sp-tk-bubble">
                      <strong>{r.by}</strong>
                      <p>{r.text}</p>
                      <small>{r.at}</small>
                    </div>
                  ))
                ) : (
                  <p className="sp-tk-muted">No customer replies sent yet.</p>
                )}
              </div>
              {!readOnly && (
                <>
                  <label className="yr-sp-field">
                    <span>Reply to {selected.requester}</span>
                    <textarea value={replyText} onChange={e => setReplyText(e.target.value)} placeholder="Type customer-facing update..." />
                  </label>
                  <button
                    type="button"
                    className="yr-sp-btn"
                    disabled={!replyText.trim()}
                    onClick={() => {
                      const ts = new Date().toLocaleString('en-IN');
                      saveAction('Sent customer reply', selected.id, store => {
                        const t = store.tickets.find(x => x.id === selected.id);
                        t?.replies.push({ by: actor, text: replyText.trim(), at: ts });
                        store.outbox = store.outbox || [];
                        store.outbox.unshift({
                          id: `MSG-${Date.now()}`,
                          ticketId: selected.id,
                          recipientType: selected.requesterType,
                          recipient: selected.requester,
                          body: replyText.trim(),
                          createdAt: ts,
                          deliveryStatus: 'Queued for mobile app'
                        });
                      });
                      setReplyText('');
                    }}
                  >
                    <Send size={15} /> Send Reply to App Outbox
                  </button>
                </>
              )}
            </div>
          )}

          {drawerTab === 'evidence' && (
            <div className="sp-tk-drawer-section">
              <p className="sp-tk-muted">Summary: <strong>{selected.evidence || 'No attachments'}</strong></p>
              <div className="sp-tk-evidence-list">
                {(selected.evidenceFiles || []).map((f, i) => (
                  <div key={i} className="sp-tk-evidence-item">
                    <strong>{f.name}</strong>
                    {f.dataUrl?.startsWith('data:image/') && <img src={f.dataUrl} alt={f.name} />}
                  </div>
                ))}
              </div>
              {!readOnly && (
                <label className="sp-tk-upload">
                  <Paperclip size={16} />
                  <span>Attach supporting image or PDF (max 900 KB)</span>
                  <input type="file" accept="image/*,application/pdf" onChange={handleUploadEvidence} />
                </label>
              )}
            </div>
          )}

          {drawerTab === 'history' && (
            <div className="sp-tk-drawer-section">
              {(selected.notes || []).length > 0 && (
                <div className="sp-tk-notes-box">
                  <h4>Internal Agent Notes</h4>
                  {selected.notes.map((n, i) => (
                    <p key={i}><strong>{n.by}:</strong> {n.text} <small>({n.at})</small></p>
                  ))}
                </div>
              )}
              {!readOnly && (
                <>
                  <label className="yr-sp-field">
                    <span>Add Internal Note</span>
                    <textarea value={noteText} onChange={e => setNoteText(e.target.value)} placeholder="Internal investigation note..." />
                  </label>
                  <button
                    type="button"
                    className="yr-sp-btn yr-sp-btn-soft"
                    disabled={!noteText.trim()}
                    onClick={() => {
                      saveAction('Added internal note', selected.id, store => {
                        const t = store.tickets.find(x => x.id === selected.id);
                        t?.notes.push({ by: actor, text: noteText.trim(), at: new Date().toLocaleString('en-IN') });
                      });
                      setNoteText('');
                    }}
                  >
                    Save Internal Note
                  </button>
                </>
              )}
              <div className="sp-tk-timeline">
                {(selected.history || []).map((h, i) => (
                  <div key={i}>
                    <strong>{h.action}</strong>
                    <small>{h.at} · {h.by}</small>
                  </div>
                ))}
              </div>
            </div>
          )}
        </SupportDrawer>
      )}
    </div>
  );
}

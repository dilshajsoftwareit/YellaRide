import { useEffect, useMemo, useState } from 'react';
import {
  SearchCheck, FileCheck2, Paperclip, MessageSquare, History,
  Search, CheckCircle2, AlertTriangle, Send, CheckSquare, Square, ExternalLink
} from 'lucide-react';
import { readSupport, mutate, sendToAdmin } from '../../support/supportStore';
import { SupportBadge, SupportNotice } from '../../support/SupportShared';
import './ComplaintInvestigation.css';

const CHECKLIST_STEPS = [
  'Verify ride ID, route timeline, and fare breakdown',
  'Inspect passenger/driver evidence and trip telemetry',
  'Record statement or response from involved party',
  'Document root cause and investigator recommendation'
];

export default function ComplaintInvestigation({ readOnly = false, actor = 'Support Agent', navigate = () => {} }) {
  const [data, setData] = useState(readSupport);
  const [search, setSearch] = useState('');
  const [severity, setSeverity] = useState('All');
  const [selectedId, setSelectedId] = useState(() => {
    const deep = sessionStorage.getItem('yellaride_support_investigate_ticket');
    if (deep) {
      sessionStorage.removeItem('yellaride_support_investigate_ticket');
      return deep;
    }
    return null;
  });
  const [tab, setTab] = useState('dossier');
  const [finding, setFinding] = useState('');
  const [replyText, setReplyText] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    const sync = () => setData(readSupport());
    window.addEventListener('yellaride-support-change', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('yellaride-support-change', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const cases = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data.tickets || []).filter(t => {
      if (t.status === 'Resolved') return false;
      if (severity !== 'All' && t.priority !== severity) return false;
      if (!q) return true;
      return [t.id, t.requester, t.subject, t.rideId, t.category].join(' ').toLowerCase().includes(q);
    });
  }, [data.tickets, search, severity]);

  const activeCase = useMemo(
    () => (data.tickets || []).find(t => t.id === selectedId) || cases[0] || null,
    [data.tickets, selectedId, cases]
  );

  const runMutation = (label, fn) => {
    if (readOnly || !activeCase) return;
    mutate(actor, label, activeCase.id, fn);
    setToast(`${label} saved for ${activeCase.id}.`);
  };

  const toggleChecklist = idx => {
    if (readOnly || !activeCase) return;
    runMutation('Updated investigation checklist', store => {
      const t = store.tickets.find(x => x.id === activeCase.id);
      if (!t) return;
      const done = Array.isArray(t.checklist) ? [...t.checklist] : [];
      if (done.includes(idx)) {
        t.checklist = done.filter(v => v !== idx);
      } else {
        done.push(idx);
        t.checklist = done;
      }
      if (t.status === 'Open') t.status = 'In Progress';
    });
  };

  const handleUpload = async e => {
    const file = e.target.files?.[0];
    if (!file || !activeCase || readOnly) return;
    if (file.size > 900000) {
      setToast('Please choose a file under 900 KB for local demo storage.');
      return;
    }
    const dataUrl = await new Promise(resolve => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(file);
    });
    runMutation('Uploaded investigation evidence', store => {
      const t = store.tickets.find(x => x.id === activeCase.id);
      if (t) {
        t.evidenceFiles = [...(t.evidenceFiles || []), { name: file.name, dataUrl }];
        t.evidence = `${t.evidenceFiles.length} evidence file(s) attached`;
        t.history.push({ action: `Evidence uploaded: ${file.name}`, at: new Date().toLocaleString('en-IN'), by: actor });
      }
    });
  };

  const allTickets = data.tickets || [];
  const activeCount = allTickets.filter(t => t.status !== 'Resolved').length;
  const inProgressCount = allTickets.filter(t => t.status === 'In Progress').length;
  const withEvidenceCount = allTickets.filter(t => (t.evidenceFiles?.length || 0) > 0 || (t.evidence && t.evidence !== 'No attachments')).length;
  const escalatedCount = allTickets.filter(t => t.status === 'Escalated').length;

  const doneSteps = Array.isArray(activeCase?.checklist) ? activeCase.checklist : [];

  return (
    <div className="yr-sp-page sp-inv-page">
      <div className="yr-sp-header">
        <div>
          <h1><SearchCheck size={24} /> Complaint Investigation Workbench</h1>
          <p>Review evidence, verify ride facts, complete the investigation checklist, and document findings.</p>
        </div>
        {activeCase && (
          <div className="yr-sp-header-actions">
            <button
              type="button"
              className="yr-sp-btn yr-sp-btn-secondary"
              onClick={() => {
                sessionStorage.setItem('yellaride_support_open_ticket', activeCase.id);
                navigate('tickets');
              }}
            >
              <ExternalLink size={15} /> Open in Ticket Queue
            </button>
          </div>
        )}
      </div>

      {readOnly && <SupportNotice type="readonly">Admin Read-Only Mode — inspect active investigation dossiers and evidence.</SupportNotice>}
      {toast && <SupportNotice type="success">{toast}</SupportNotice>}

      <div className="yr-sp-kpi-grid">
        <article className="yr-sp-kpi yr-sp-kpi-blue">
          <div className="yr-sp-kpi-top"><SearchCheck size={21} /><span>Open Investigations</span></div>
          <strong className="yr-sp-kpi-value">{activeCount}</strong>
          <span className="yr-sp-kpi-sub">Cases pending closure</span>
        </article>
        <article className="yr-sp-kpi yr-sp-kpi-teal">
          <div className="yr-sp-kpi-top"><FileCheck2 size={21} /><span>In Active Review</span></div>
          <strong className="yr-sp-kpi-value">{inProgressCount}</strong>
          <span className="yr-sp-kpi-sub">Assigned &amp; being checked</span>
        </article>
        <article className="yr-sp-kpi yr-sp-kpi-purple">
          <div className="yr-sp-kpi-top"><Paperclip size={21} /><span>Evidence Attached</span></div>
          <strong className="yr-sp-kpi-value">{withEvidenceCount}</strong>
          <span className="yr-sp-kpi-sub">With screenshots or docs</span>
        </article>
        <article className="yr-sp-kpi yr-sp-kpi-red">
          <div className="yr-sp-kpi-top"><AlertTriangle size={21} /><span>Escalated Cases</span></div>
          <strong className="yr-sp-kpi-value">{escalatedCount}</strong>
          <span className="yr-sp-kpi-sub">Routed for supervisor sign-off</span>
        </article>
      </div>

      <div className="sp-inv-workbench">
        {/* Left Case Queue */}
        <aside className="yr-sp-panel sp-inv-sidebar">
          <div className="sp-inv-sidebar-head">
            <h3>Active Cases ({cases.length})</h3>
            <label className="yr-sp-search">
              <Search size={15} />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Filter case ID or subject..." />
            </label>
            <select className="yr-sp-select" value={severity} onChange={e => setSeverity(e.target.value)} aria-label="Filter severity">
              {['All', 'Critical', 'High', 'Medium', 'Low'].map(s => <option key={s} value={s}>{s === 'All' ? 'All Severities' : s}</option>)}
            </select>
          </div>

          <div className="sp-inv-queue">
            {cases.slice(0, 30).map(c => (
              <button
                key={c.id}
                type="button"
                className={`sp-inv-item priority-${String(c.priority).toLowerCase()} ${activeCase?.id === c.id ? 'active' : ''}`}
                onClick={() => {
                  setSelectedId(c.id);
                  setTab('dossier');
                }}
              >
                <div className="sp-inv-item-top">
                  <span className="yr-sp-id-chip">{c.id}</span>
                  <SupportBadge value={c.priority} />
                </div>
                <strong>{c.subject}</strong>
                <small>{c.requester} ({c.requesterType}) · {c.rideId}</small>
              </button>
            ))}
            {!cases.length && <div className="yr-sp-empty">No open cases match your filters.</div>}
          </div>
        </aside>

        {/* Right Dossier Workspace */}
        <section className="yr-sp-panel sp-inv-dossier">
          {!activeCase ? (
            <div className="yr-sp-empty">Select a complaint case from the queue to begin investigating.</div>
          ) : (
            <>
              <div className="sp-inv-dossier-head">
                <div>
                  <div className="sp-inv-dossier-badges">
                    <span className="yr-sp-id-chip">{activeCase.id}</span>
                    <SupportBadge value={activeCase.status} />
                    <SupportBadge value={activeCase.priority} />
                  </div>
                  <h2>{activeCase.subject}</h2>
                  <p>
                    Reported by <strong>{activeCase.requester}</strong> ({activeCase.requesterType}) · Linked Ride <strong>{activeCase.rideId}</strong> · {activeCase.created}
                  </p>
                </div>
                {!readOnly && (
                  <div className="sp-inv-head-btns">
                    <button
                      type="button"
                      className="yr-sp-btn yr-sp-btn-success yr-sp-btn-sm"
                      onClick={() => {
                        runMutation('Closed investigation as resolved', store => {
                          const t = store.tickets.find(x => x.id === activeCase.id);
                          if (t) {
                            t.status = 'Resolved';
                            t.resolution = finding.trim() || 'Investigation completed and case resolved.';
                            t.history.push({ action: 'Investigation closed & resolved', at: new Date().toLocaleString('en-IN'), by: actor });
                          }
                        });
                        setFinding('');
                      }}
                    >
                      <CheckCircle2 size={14} /> Close &amp; Resolve
                    </button>
                    <button
                      type="button"
                      className="yr-sp-btn yr-sp-btn-danger yr-sp-btn-sm"
                      onClick={() => {
                        runMutation('Escalated investigation to Admin', store => {
                          const t = store.tickets.find(x => x.id === activeCase.id);
                          if (t) {
                            t.status = 'Escalated';
                            t.history.push({ action: 'Escalated during investigation', at: new Date().toLocaleString('en-IN'), by: actor });
                          }
                        });
                        sendToAdmin(actor, `Investigation escalation · ${activeCase.id}`, `${activeCase.subject} (${activeCase.rideId})`, activeCase.id);
                      }}
                    >
                      <AlertTriangle size={14} /> Escalate
                    </button>
                  </div>
                )}
              </div>

              <div className="yr-sp-pill-tabs">
                {[
                  ['dossier', 'Case Dossier & Checklist', FileCheck2],
                  ['evidence', `Evidence Locker (${(activeCase.evidenceFiles || []).length})`, Paperclip],
                  ['thread', `Customer Thread (${(activeCase.replies || []).length})`, MessageSquare],
                  ['audit', 'Audit Timeline', History]
                ].map(([id, label, Icon]) => (
                  <button key={id} type="button" className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>
                    <Icon size={14} /> {label}
                  </button>
                ))}
              </div>

              {tab === 'dossier' && (
                <div className="sp-inv-tab-body">
                  <div className="sp-inv-facts-4">
                    <div className="yr-sp-fact"><small>Complainant</small><strong>{activeCase.requester}</strong></div>
                    <div className="yr-sp-fact"><small>Role</small><strong>{activeCase.requesterType}</strong></div>
                    <div className="yr-sp-fact"><small>Category</small><strong>{activeCase.category}</strong></div>
                    <div className="yr-sp-fact"><small>Assigned Investigator</small><strong>{activeCase.agent}</strong></div>
                  </div>

                  <div className="sp-inv-checklist-box">
                    <div className="sp-inv-checklist-head">
                      <h4>Investigation Verification Checklist</h4>
                      <span>{doneSteps.length} / {CHECKLIST_STEPS.length} completed</span>
                    </div>
                    <div className="sp-inv-progress">
                      <i style={{ width: `${(doneSteps.length / CHECKLIST_STEPS.length) * 100}%` }} />
                    </div>
                    <div className="sp-inv-steps">
                      {CHECKLIST_STEPS.map((label, idx) => {
                        const checked = doneSteps.includes(idx);
                        return (
                          <button
                            key={label}
                            type="button"
                            disabled={readOnly}
                            className={`sp-inv-step ${checked ? 'checked' : ''}`}
                            onClick={() => toggleChecklist(idx)}
                          >
                            {checked ? <CheckSquare size={17} /> : <Square size={17} />}
                            <span>{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {!readOnly && (
                    <div className="sp-inv-finding-form">
                      <label className="yr-sp-field">
                        <span>Log Investigator Finding / Internal Note</span>
                        <textarea
                          value={finding}
                          onChange={e => setFinding(e.target.value)}
                          placeholder="Record route check, payment verification, or call summary..."
                        />
                      </label>
                      <button
                        type="button"
                        className="yr-sp-btn"
                        disabled={!finding.trim()}
                        onClick={() => {
                          const ts = new Date().toLocaleString('en-IN');
                          runMutation('Recorded investigation finding', store => {
                            const t = store.tickets.find(x => x.id === activeCase.id);
                            if (t) {
                              if (t.status === 'Open') t.status = 'In Progress';
                              t.notes.push({ by: actor, text: finding.trim(), at: ts });
                              t.history.push({ action: `Finding logged: ${finding.trim()}`, at: ts, by: actor });
                            }
                          });
                          setFinding('');
                        }}
                      >
                        Save Finding to Dossier
                      </button>
                    </div>
                  )}
                </div>
              )}

              {tab === 'evidence' && (
                <div className="sp-inv-tab-body">
                  <div className="yr-sp-fact">
                    <small>Recorded Evidence Summary</small>
                    <strong>{activeCase.evidence || 'No attachments received yet'}</strong>
                  </div>
                  <div className="sp-inv-evidence-grid">
                    {(activeCase.evidenceFiles || []).map((f, i) => (
                      <div key={i} className="sp-inv-evidence-card">
                        <strong>{f.name}</strong>
                        {f.dataUrl?.startsWith('data:image/') && <img src={f.dataUrl} alt={f.name} />}
                      </div>
                    ))}
                  </div>
                  {!readOnly && (
                    <label className="sp-inv-upload">
                      <Paperclip size={18} />
                      <span>Upload screenshot, fare receipt, or PDF evidence (max 900 KB)</span>
                      <input type="file" accept="image/*,application/pdf" onChange={handleUpload} />
                    </label>
                  )}
                </div>
              )}

              {tab === 'thread' && (
                <div className="sp-inv-tab-body">
                  <div className="sp-inv-chat-list">
                    {(activeCase.replies || []).length ? (
                      activeCase.replies.map((r, i) => (
                        <div key={i} className="sp-inv-chat-msg">
                          <strong>{r.by}</strong>
                          <p>{r.text}</p>
                          <small>{r.at}</small>
                        </div>
                      ))
                    ) : (
                      <p className="sp-inv-empty-note">No customer replies recorded for this investigation yet.</p>
                    )}
                  </div>
                  {!readOnly && (
                    <div className="sp-inv-finding-form">
                      <label className="yr-sp-field">
                        <span>Send Update to {activeCase.requester}</span>
                        <textarea value={replyText} onChange={e => setReplyText(e.target.value)} placeholder="Ask for clarification or share investigation progress..." />
                      </label>
                      <button
                        type="button"
                        className="yr-sp-btn"
                        disabled={!replyText.trim()}
                        onClick={() => {
                          const ts = new Date().toLocaleString('en-IN');
                          runMutation('Sent investigation reply', store => {
                            const t = store.tickets.find(x => x.id === activeCase.id);
                            t?.replies.push({ by: actor, text: replyText.trim(), at: ts });
                            t?.history.push({ action: 'Customer reply queued', at: ts, by: actor });
                          });
                          setReplyText('');
                        }}
                      >
                        <Send size={15} /> Send Reply
                      </button>
                    </div>
                  )}
                </div>
              )}

              {tab === 'audit' && (
                <div className="sp-inv-tab-body">
                  {(activeCase.notes || []).length > 0 && (
                    <div className="sp-inv-notes-list">
                      <h4>Logged Investigator Findings</h4>
                      {activeCase.notes.map((n, i) => (
                        <div key={i} className="sp-inv-note-item">
                          <strong>{n.by}</strong> · <small>{n.at}</small>
                          <p>{n.text}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="sp-inv-timeline">
                    {(activeCase.history || []).map((h, i) => (
                      <div key={i}>
                        <strong>{h.action}</strong>
                        <small>{h.at} · {h.by}</small>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

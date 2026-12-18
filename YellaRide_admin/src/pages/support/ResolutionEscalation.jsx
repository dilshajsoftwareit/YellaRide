import { useEffect, useMemo, useState } from 'react';
import {
  ClipboardCheck, ShieldCheck, AlertTriangle, Flame, CheckCircle2,
  RotateCcw, ArrowUpRight, Search, Clock3
} from 'lucide-react';
import { readSupport, mutate, sendToAdmin } from '../../support/supportStore';
import { SupportBadge, SupportNotice } from '../../support/SupportShared';
import './ResolutionEscalation.css';

const STAGES = ['Logged', 'Investigating', 'Escalated', 'Resolved'];

function stageIndexOf(status) {
  if (status === 'Resolved') return 3;
  if (status === 'Escalated') return 2;
  if (status === 'In Progress' || status === 'Pending') return 1;
  return 0;
}

function slaPercentOf(ticket) {
  if (ticket.status === 'Resolved') return 100;
  if (ticket.priority === 'Critical') return 92;
  if (ticket.priority === 'High') return 74;
  if (ticket.status === 'Escalated') return 88;
  return 45;
}

export default function ResolutionEscalation({ readOnly = false, actor = 'Support Agent', navigate = () => {} }) {
  const [data, setData] = useState(readSupport);
  const [pipeline, setPipeline] = useState('escalated');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [outcome, setOutcome] = useState('');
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

  const tickets = useMemo(() => data.tickets || [], [data.tickets]);
  const escalated = tickets.filter(t => t.status === 'Escalated');
  const atRisk = tickets.filter(t => t.status !== 'Resolved' && ['Critical', 'High'].includes(t.priority));
  const resolved = tickets.filter(t => t.status === 'Resolved');
  const onTrack = tickets.filter(t => t.status !== 'Resolved' && !['Critical', 'High'].includes(t.priority));
  const compliancePct = Math.round(((resolved.length + onTrack.length) / Math.max(1, tickets.length)) * 100);

  const list = useMemo(() => {
    const source =
      pipeline === 'escalated' ? escalated : pipeline === 'atrisk' ? atRisk : resolved;
    const q = search.trim().toLowerCase();
    if (!q) return source;
    return source.filter(t =>
      [t.id, t.requester, t.subject, t.rideId, t.agent].join(' ').toLowerCase().includes(q)
    );
  }, [pipeline, escalated, atRisk, resolved, search]);

  const active = useMemo(
    () => tickets.find(t => t.id === selectedId) || list[0] || null,
    [tickets, selectedId, list]
  );

  const updateCase = (label, fn) => {
    if (readOnly || !active) return;
    mutate(actor, label, active.id, fn);
    setToast(`${label} saved for ${active.id}.`);
  };

  const handleResolve = () => {
    if (!outcome.trim() || !active) return;
    const ts = new Date().toLocaleString('en-IN');
    updateCase('Resolved escalated case', store => {
      const t = store.tickets.find(x => x.id === active.id);
      if (t) {
        t.status = 'Resolved';
        t.resolution = outcome.trim();
        t.history.push({ action: `Final resolution: ${outcome.trim()}`, at: ts, by: actor });
      }
    });
    setOutcome('');
  };

  const handleEscalateAdmin = () => {
    if (!outcome.trim() || !active) return;
    const ts = new Date().toLocaleString('en-IN');
    updateCase('Escalated to Admin', store => {
      const t = store.tickets.find(x => x.id === active.id);
      if (t) {
        t.status = 'Escalated';
        t.notes.push({ by: actor, text: outcome.trim(), at: ts });
        t.history.push({ action: `Escalated to Admin: ${outcome.trim()}`, at: ts, by: actor });
      }
    });
    sendToAdmin(actor, `Escalation alert · ${active.id}`, `${active.subject} — ${outcome.trim()}`, active.id);
    setOutcome('');
  };

  const handleReopen = () => {
    if (!active) return;
    const ts = new Date().toLocaleString('en-IN');
    updateCase('Reopened case for review', store => {
      const t = store.tickets.find(x => x.id === active.id);
      if (t) {
        t.status = 'In Progress';
        t.history.push({ action: 'Reopened from Resolution Board', at: ts, by: actor });
      }
    });
  };

  const currentStage = active ? stageIndexOf(active.status) : 0;

  return (
    <div className="yr-sp-page sp-res-page">
      <div className="yr-sp-header">
        <div>
          <h1><ClipboardCheck size={24} /> Resolution &amp; Escalation Board</h1>
          <p>Monitor SLA deadlines, coordinate Admin escalations, and approve final complaint closures.</p>
        </div>
      </div>

      {readOnly && <SupportNotice type="readonly">Admin Read-Only Mode — inspect SLA health and escalation outcomes.</SupportNotice>}
      {toast && <SupportNotice type="success">{toast}</SupportNotice>}

      <div className="yr-sp-kpi-grid">
        <article className="yr-sp-kpi yr-sp-kpi-teal">
          <div className="yr-sp-kpi-top"><ShieldCheck size={21} /><span>SLA Compliance</span></div>
          <strong className="yr-sp-kpi-value">{compliancePct}%</strong>
          <span className="yr-sp-kpi-sub">{onTrack.length} open cases on track</span>
        </article>
        <article className="yr-sp-kpi yr-sp-kpi-orange">
          <div className="yr-sp-kpi-top"><Flame size={21} /><span>SLA At-Risk</span></div>
          <strong className="yr-sp-kpi-value">{atRisk.length}</strong>
          <span className="yr-sp-kpi-sub">High &amp; Critical priority</span>
        </article>
        <article className="yr-sp-kpi yr-sp-kpi-red">
          <div className="yr-sp-kpi-top"><AlertTriangle size={21} /><span>Escalated to Admin</span></div>
          <strong className="yr-sp-kpi-value">{escalated.length}</strong>
          <span className="yr-sp-kpi-sub">Awaiting supervisor action</span>
        </article>
        <article className="yr-sp-kpi yr-sp-kpi-green">
          <div className="yr-sp-kpi-top"><CheckCircle2 size={21} /><span>Closed &amp; Resolved</span></div>
          <strong className="yr-sp-kpi-value">{resolved.length}</strong>
          <span className="yr-sp-kpi-sub">Completed with outcome</span>
        </article>
      </div>

      <div className="sp-res-controls">
        <div className="yr-sp-pill-tabs">
          <button type="button" className={pipeline === 'escalated' ? 'active' : ''} onClick={() => setPipeline('escalated')}>
            Escalated Queue <span className="yr-sp-pill-count">{escalated.length}</span>
          </button>
          <button type="button" className={pipeline === 'atrisk' ? 'active' : ''} onClick={() => setPipeline('atrisk')}>
            SLA At-Risk <span className="yr-sp-pill-count">{atRisk.length}</span>
          </button>
          <button type="button" className={pipeline === 'resolved' ? 'active' : ''} onClick={() => setPipeline('resolved')}>
            Resolved Archive <span className="yr-sp-pill-count">{resolved.length}</span>
          </button>
        </div>

        <label className="yr-sp-search sp-res-search">
          <Search size={15} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search case ID, customer, or agent..." />
        </label>
      </div>

      <div className="sp-res-layout">
        {/* Left SLA Queue */}
        <section className="yr-sp-panel sp-res-list-card">
          <div className="yr-sp-panel-header">
            <div className="yr-sp-panel-title">
              <Clock3 size={18} />
              <h3>
                {pipeline === 'escalated' ? 'Escalated Cases' : pipeline === 'atrisk' ? 'SLA At-Risk Queue' : 'Resolved Archive'} ({list.length})
              </h3>
            </div>
          </div>

          <div className="sp-res-cards">
            {list.slice(0, 20).map(item => {
              const pct = slaPercentOf(item);
              const tone = item.status === 'Resolved' ? 'green' : pct >= 85 ? 'red' : pct >= 65 ? 'orange' : 'blue';
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`sp-res-row ${active?.id === item.id ? 'active' : ''}`}
                  onClick={() => setSelectedId(item.id)}
                >
                  <div className="sp-res-row-head">
                    <span className="yr-sp-id-chip">{item.id}</span>
                    <SupportBadge value={item.priority} />
                    <SupportBadge value={item.status} />
                  </div>
                  <strong>{item.subject}</strong>
                  <small>{item.requester} · Ride {item.rideId} · Agent: {item.agent}</small>
                  <div className="sp-res-sla-meter">
                    <div>
                      <span>SLA Window ({item.slaHours || 24}h)</span>
                      <b>{item.status === 'Resolved' ? 'Met' : `${pct}% elapsed`}</b>
                    </div>
                    <div className="sp-res-bar">
                      <i className={`tone-${tone}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </button>
              );
            })}
            {!list.length && <div className="yr-sp-empty">No cases in this pipeline queue.</div>}
          </div>
        </section>

        {/* Right Resolution & Escalation Command Panel */}
        <section className="yr-sp-panel sp-res-detail">
          {!active ? (
            <div className="yr-sp-empty">Select a case to view its escalation stage and record an outcome.</div>
          ) : (
            <>
              <div className="sp-res-detail-head">
                <div>
                  <span className="yr-sp-id-chip">{active.id}</span>
                  <h2>{active.subject}</h2>
                  <p>{active.requester} ({active.requesterType}) · Ride {active.rideId}</p>
                </div>
                <SupportBadge value={active.status} />
              </div>

              {/* Visual 4-Stage Escalation Stepper */}
              <div className="sp-res-stepper" aria-label="Escalation stage">
                {STAGES.map((stage, i) => (
                  <div key={stage} className={`sp-res-step ${i <= currentStage ? 'done' : ''} ${i === currentStage ? 'current' : ''}`}>
                    <span>{i + 1}</span>
                    <b>{stage}</b>
                  </div>
                ))}
              </div>

              <div className="yr-sp-fact-grid">
                <div className="yr-sp-fact"><small>Assigned Agent</small><strong>{active.agent}</strong></div>
                <div className="yr-sp-fact"><small>Priority</small><strong>{active.priority}</strong></div>
                <div className="yr-sp-fact"><small>Category</small><strong>{active.category}</strong></div>
                <div className="yr-sp-fact"><small>SLA Target</small><strong>{active.slaHours || 24} hours</strong></div>
              </div>

              {active.resolution && (
                <div className="sp-res-outcome-box">
                  <small>Recorded Final Resolution</small>
                  <p>{active.resolution}</p>
                </div>
              )}

              {!readOnly && (
                <div className="sp-res-action-box">
                  {active.status !== 'Resolved' ? (
                    <>
                      <label className="yr-sp-field">
                        <span>Resolution Summary / Escalation Reason</span>
                        <textarea
                          value={outcome}
                          onChange={e => setOutcome(e.target.value)}
                          placeholder="Enter final resolution details or explain why Admin intervention is needed..."
                        />
                      </label>
                      <div className="sp-res-btn-row">
                        <button type="button" className="yr-sp-btn yr-sp-btn-success" disabled={!outcome.trim()} onClick={handleResolve}>
                          <CheckCircle2 size={15} /> Approve Resolution
                        </button>
                        <button type="button" className="yr-sp-btn yr-sp-btn-danger" disabled={!outcome.trim()} onClick={handleEscalateAdmin}>
                          <ArrowUpRight size={15} /> Escalate to Admin
                        </button>
                      </div>
                    </>
                  ) : (
                    <button type="button" className="yr-sp-btn yr-sp-btn-secondary" onClick={handleReopen}>
                      <RotateCcw size={15} /> Reopen Case
                    </button>
                  )}
                </div>
              )}

              <div className="sp-res-history">
                <h4>Escalation &amp; Activity Log</h4>
                <div className="sp-res-timeline">
                  {(active.history || []).map((h, i) => (
                    <div key={i}>
                      <strong>{h.action}</strong>
                      <small>{h.at} · {h.by}</small>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                className="yr-sp-link"
                onClick={() => {
                  sessionStorage.setItem('yellaride_support_investigate_ticket', active.id);
                  navigate('investigation');
                }}
              >
                Open full dossier in Complaint Investigation →
              </button>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

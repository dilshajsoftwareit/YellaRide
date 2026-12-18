import { useEffect, useMemo, useState } from 'react';
import {
  Wallet, Clock3, CheckCircle2, XCircle, Search, Eye,
  Send, FileText, Upload, ChevronLeft, ChevronRight
} from 'lucide-react';
import { readSupport, mutate, sendToAdmin } from '../../support/supportStore';
import { refundDemoEvidence } from '../../support/refundDemoEvidence';
import { SupportBadge, SupportNotice, SupportDrawer } from '../../support/SupportShared';
import { money } from '../../support/supportHelpers';
import './RefundsPayments.css';

const PAGE_SIZE = 8;

function RefundEvidenceGallery({ refund, ticket, readOnly, onAdd, onMessage }) {
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);

  const own = refund.evidenceFiles || [];
  const fromTicket = ticket?.evidenceFiles || [];
  const uploaded = [...(refund.customerEvidenceFiles || []), ...fromTicket].filter(Boolean);
  const original = uploaded.length ? uploaded : refundDemoEvidence(refund);
  const items = [
    ...original.map((f, i) => ({ ...f, origin: f.origin || 'Passenger / driver', _key: `orig-${i}` })),
    ...own.map((f, i) => ({ ...f, origin: f.origin || 'Support attachment', _key: `sup-${i}` }))
  ];

  const handleFiles = async e => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    if (files.some(f => f.size > 900000)) {
      onMessage('Each file must be under 900 KB for local browser storage.');
      return;
    }
    setBusy(true);
    try {
      const loaded = await Promise.all(
        files.map(
          f =>
            new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () =>
                resolve({
                  name: f.name,
                  dataUrl: reader.result,
                  origin: 'Support attachment',
                  uploadedAt: new Date().toLocaleString('en-IN')
                });
              reader.onerror = reject;
              reader.readAsDataURL(f);
            })
        )
      );
      await onAdd(loaded);
    } catch {
      onMessage('Could not read the selected files.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="sp-ref-evidence">
      <div className="sp-ref-ev-head">
        <div>
          <h4>Payment Evidence &amp; Verification</h4>
          <p>Verify receipts before requesting Admin approval.</p>
        </div>
        <span className="yr-sp-id-chip">{items.length} file{items.length === 1 ? '' : 's'}</span>
      </div>

      {!uploaded.length && (
        <div className="sp-ref-demo-warn">
          Sample receipts shown for demo review. Actual customer uploads will replace these automatically after backend integration.
        </div>
      )}

      <div className="sp-ref-ev-grid">
        {items.map(f => {
          const url = f.dataUrl || f.url || '';
          const isImage = url.startsWith('data:image/') || /\.(png|jpe?g|webp|gif)(\?|$)/i.test(url);
          return (
            <article className="sp-ref-ev-card" key={f._key}>
              <button type="button" className="sp-ref-ev-thumb" onClick={() => setPreview(f)}>
                {isImage ? <img src={url} alt={f.name || 'Receipt'} /> : <div className="sp-ref-ev-pdf"><FileText size={28} /><span>PDF / Doc</span></div>}
              </button>
              <div className="sp-ref-ev-meta">
                <strong title={f.name}>{f.name || 'Uploaded evidence'}</strong>
                <small>{f.origin}</small>
              </div>
            </article>
          );
        })}
      </div>

      {!readOnly && (
        <label className="sp-ref-upload">
          <Upload size={16} />
          <span>{busy ? 'Reading files...' : 'Attach additional support proof (images / PDF)'}</span>
          <input type="file" accept="image/*,application/pdf" multiple disabled={busy} onChange={handleFiles} />
        </label>
      )}

      {preview && (
        <div className="sp-ref-lightbox" role="dialog" aria-modal="true" onMouseDown={e => e.target === e.currentTarget && setPreview(null)}>
          <div className="sp-ref-lightbox-card">
            <header>
              <strong>{preview.name || 'Evidence preview'}</strong>
              <button type="button" onClick={() => setPreview(null)}>×</button>
            </header>
            {(preview.dataUrl || preview.url || '').startsWith('data:image/') ? (
              <img src={preview.dataUrl || preview.url} alt={preview.name} />
            ) : (
              <iframe src={preview.dataUrl || preview.url} title={preview.name} />
            )}
            <footer>
              <a className="yr-sp-btn yr-sp-btn-soft yr-sp-btn-sm" href={preview.dataUrl || preview.url} download={preview.name || 'evidence'}>
                Download
              </a>
              <button type="button" className="yr-sp-btn yr-sp-btn-sm" onClick={() => setPreview(null)}>Close</button>
            </footer>
          </div>
        </div>
      )}
    </section>
  );
}

export default function RefundsPayments({ readOnly = false, actor = 'Support Agent' }) {
  const [data, setData] = useState(readSupport);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState(null);
  const [reason, setReason] = useState('');
  const [reply, setReply] = useState('');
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

  const refunds = useMemo(() => data.refunds || [], [data.refunds]);
  const selected = useMemo(() => refunds.find(r => r.id === selectedId) || null, [refunds, selectedId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return refunds.filter(r => {
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (!q) return true;
      return [r.id, r.ticketId, r.requester, r.reason, r.method].join(' ').toLowerCase().includes(q);
    });
  }, [refunds, statusFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const pendingAdmin = refunds.filter(r => r.status === 'Pending Admin').length;
  const approved = refunds.filter(r => r.status === 'Approved').length;
  const rejected = refunds.filter(r => r.status === 'Rejected').length;
  const totalAmount = refunds.reduce((sum, r) => sum + Number(r.amount || 0), 0);

  return (
    <div className="yr-sp-page sp-refunds-page">
      <div className="yr-sp-header">
        <div>
          <h1><Wallet size={24} /> Refunds &amp; Payment Adjustments</h1>
          <p>Verify payment proof and submit refund approvals to Admin for authorization.</p>
        </div>
      </div>

      {readOnly && <SupportNotice type="readonly">Admin Read-Only Mode — inspect refund requests and attached payment evidence.</SupportNotice>}
      {toast && <SupportNotice type="success">{toast}</SupportNotice>}

      <div className="yr-sp-kpi-grid">
        <article className="yr-sp-kpi yr-sp-kpi-blue">
          <div className="yr-sp-kpi-top"><Wallet size={21} /><span>Total Requests</span></div>
          <strong className="yr-sp-kpi-value">{refunds.length}</strong>
          <span className="yr-sp-kpi-sub">Total value: {money(totalAmount)}</span>
        </article>
        <article className="yr-sp-kpi yr-sp-kpi-orange">
          <div className="yr-sp-kpi-top"><Clock3 size={21} /><span>Awaiting Admin</span></div>
          <strong className="yr-sp-kpi-value">{pendingAdmin}</strong>
          <span className="yr-sp-kpi-sub">Submitted for sign-off</span>
        </article>
        <article className="yr-sp-kpi yr-sp-kpi-green">
          <div className="yr-sp-kpi-top"><CheckCircle2 size={21} /><span>Approved</span></div>
          <strong className="yr-sp-kpi-value">{approved}</strong>
          <span className="yr-sp-kpi-sub">Authorized by Admin</span>
        </article>
        <article className="yr-sp-kpi yr-sp-kpi-red">
          <div className="yr-sp-kpi-top"><XCircle size={21} /><span>Rejected</span></div>
          <strong className="yr-sp-kpi-value">{rejected}</strong>
          <span className="yr-sp-kpi-sub">Declined with reason</span>
        </article>
      </div>

      <SupportNotice type="info">
        Support verifies payment evidence and requests approval. Only Admin can approve or reject refunds; real payouts require payment gateway integration.
      </SupportNotice>

      <div className="yr-sp-filter-bar">
        <label className="yr-sp-search">
          <Search size={16} />
          <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Search refund ID, ticket ID, customer, or reason..." />
        </label>
        <div className="yr-sp-pill-tabs">
          {['All', 'Draft', 'Pending Admin', 'Approved', 'Rejected'].map(st => (
            <button key={st} type="button" className={statusFilter === st ? 'active' : ''} onClick={() => { setStatusFilter(st); setPage(1); }}>
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="yr-sp-table-card">
        <div className="yr-sp-table-scroll">
          <table className="yr-sp-table">
            <thead>
              <tr>
                <th>Refund ID</th>
                <th>Linked Ticket</th>
                <th>Customer</th>
                <th>Amount</th>
                <th>Reason</th>
                <th>Method</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {visible.map(r => (
                <tr key={r.id}>
                  <td><span className="yr-sp-id-chip">{r.id}</span></td>
                  <td>{r.ticketId}</td>
                  <td><strong>{r.requester}</strong></td>
                  <td><strong>{money(r.amount)}</strong></td>
                  <td>{r.reason}</td>
                  <td>{r.method}</td>
                  <td><SupportBadge value={r.status} /></td>
                  <td>
                    <button
                      type="button"
                      className="yr-sp-btn yr-sp-btn-soft yr-sp-btn-sm"
                      onClick={() => {
                        setSelectedId(r.id);
                        setReason('');
                        setReply('');
                      }}
                    >
                      <Eye size={14} /> Review
                    </button>
                  </td>
                </tr>
              ))}
              {!visible.length && (
                <tr>
                  <td colSpan={8} className="yr-sp-empty">No refund records match your filter.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="yr-sp-pagination">
          <span>
            Showing {filtered.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0}–{Math.min(currentPage * PAGE_SIZE, filtered.length)} of {filtered.length} refunds
          </span>
          <div className="yr-sp-pagination-btns">
            <button type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)} aria-label="Previous">
              <ChevronLeft size={16} />
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map(n => (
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

      {selected && (
        <SupportDrawer
          title={`Refund ${selected.id}`}
          subtitle={`${selected.requester} · ${money(selected.amount)} via ${selected.method}`}
          onClose={() => setSelectedId(null)}
        >
          <div className="yr-sp-fact-grid">
            <div className="yr-sp-fact"><small>Linked Ticket</small><strong>{selected.ticketId}</strong></div>
            <div className="yr-sp-fact"><small>Status</small><div><SupportBadge value={selected.status} /></div></div>
            <div className="yr-sp-fact"><small>Amount</small><strong>{money(selected.amount)}</strong></div>
            <div className="yr-sp-fact"><small>Reason</small><strong>{selected.reason}</strong></div>
          </div>

          <RefundEvidenceGallery
            refund={selected}
            ticket={data.tickets.find(t => t.id === selected.ticketId)}
            readOnly={readOnly}
            onMessage={setToast}
            onAdd={async files => {
              const merged = [...(selected.evidenceFiles || []), ...files];
              mutate(actor, 'Added support refund evidence', selected.id, s => {
                const item = s.refunds.find(x => x.id === selected.id);
                if (item) item.evidenceFiles = merged;
              });
              setToast(`${files.length} file(s) attached to ${selected.id}.`);
            }}
          />

          {!readOnly && selected.status !== 'Approved' && selected.status !== 'Pending Admin' && (
            <div className="sp-ref-form">
              <label className="yr-sp-field">
                <span>Reason for Admin Approval</span>
                <textarea
                  value={reason}
                  onChange={e => setReason(e.target.value)}
                  placeholder="Summarize evidence checked and recommended refund amount..."
                />
              </label>
              <button
                type="button"
                className="yr-sp-btn"
                disabled={!reason.trim()}
                onClick={() => {
                  mutate(actor, 'Requested Admin refund approval', selected.id, s => {
                    const r = s.refunds.find(x => x.id === selected.id);
                    if (r) {
                      r.status = 'Pending Admin';
                      r.reviewReason = reason.trim();
                      r.supportNote = reason.trim();
                    }
                  });
                  sendToAdmin(actor, 'Refund approval required', `${selected.id} · ${selected.requester} · ${money(selected.amount)} · ${reason.trim()}`, selected.id);
                  setToast(`Approval request sent to Admin for ${selected.id}.`);
                  setSelectedId(null);
                }}
              >
                <Send size={15} /> Submit to Admin for Approval
              </button>
            </div>
          )}

          {!readOnly && ['Approved', 'Rejected', 'More Evidence Required'].includes(selected.status) && (
            <div className="sp-ref-followup">
              <h4>Admin Decision &amp; Customer Follow-up</h4>
              <p><strong>Decision:</strong> {selected.status} {selected.adminReason ? `— ${selected.adminReason}` : ''}</p>
              <label className="yr-sp-field">
                <span>Message to {selected.requester}</span>
                <textarea value={reply} onChange={e => setReply(e.target.value)} placeholder="Write update for the customer..." />
              </label>
              <button
                type="button"
                className="yr-sp-btn yr-sp-btn-soft"
                disabled={!reply.trim()}
                onClick={() => {
                  mutate(actor, 'Recorded refund customer update', selected.id, s => {
                    const r = s.refunds.find(x => x.id === selected.id);
                    if (r) r.customerUpdate = reply.trim();
                  });
                  setToast(`Customer update queued for ${selected.requester}.`);
                  setReply('');
                  setSelectedId(null);
                }}
              >
                <Send size={14} /> Queue Message for Customer App
              </button>
            </div>
          )}
        </SupportDrawer>
      )}
    </div>
  );
}

import {refundDemoEvidence} from '../../support/refundDemoEvidence';
import React, { useEffect, useMemo, useState } from 'react';
import { readSupport, mutate } from '../../support/supportStore';
import './RefundApprovals.css';

const PAGE_SIZE = 8;
const fmt = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const escapeXML = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;' }[c]));

// Visual-only receipts for seeded records. They are NOT real uploaded evidence.
function sampleReceipt(refund, kind) {
  const payment = kind === 'payment';
  const heading = payment ? 'SAMPLE UPI PAYMENT' : 'SAMPLE RIDE FARE';
  const detail = payment ? 'Payment successful (illustration)' : 'Ride fare breakdown (illustration)';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="620" viewBox="0 0 480 620">
    <rect width="480" height="620" fill="#eaf1fb"/><rect x="35" y="35" width="410" height="550" rx="22" fill="white"/>
    <rect x="35" y="35" width="410" height="94" rx="22" fill="#123467"/>
    <text x="62" y="91" fill="white" font-family="Arial" font-size="23" font-weight="bold">${heading}</text>
    <circle cx="240" cy="194" r="34" fill="#d6f7e4"/><text x="225" y="207" font-family="Arial" font-size="35" fill="#087744">✓</text>
    <text x="240" y="268" text-anchor="middle" font-family="Arial" font-size="42" font-weight="bold" fill="#102747">${escapeXML(fmt(refund.amount))}</text>
    <text x="240" y="310" text-anchor="middle" font-family="Arial" font-size="17" fill="#46617e">${detail}</text>
    <line x1="65" y1="343" x2="415" y2="343" stroke="#dce6f2" stroke-width="2"/>
    <text x="65" y="387" font-family="Arial" font-size="17" fill="#637b96">Reference</text><text x="415" y="387" text-anchor="end" font-family="Arial" font-size="18" font-weight="bold" fill="#102747">${escapeXML(refund.id)}</text>
    <text x="65" y="428" font-family="Arial" font-size="17" fill="#637b96">Ticket</text><text x="415" y="428" text-anchor="end" font-family="Arial" font-size="18" font-weight="bold" fill="#102747">${escapeXML(refund.ticketId)}</text>
    <text x="65" y="469" font-family="Arial" font-size="17" fill="#637b96">Payment method</text><text x="415" y="469" text-anchor="end" font-family="Arial" font-size="18" font-weight="bold" fill="#102747">${escapeXML(refund.method)}</text>
    <rect x="65" y="502" width="350" height="50" rx="8" fill="#fff0d9"/>
    <text x="240" y="533" text-anchor="middle" font-family="Arial" font-size="17" font-weight="bold" fill="#9b4d00">DEMO ONLY · NOT VERIFIED PROOF</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function normalizeFiles(files) {
  return (Array.isArray(files) ? files : []).filter((f) => f && (f.dataUrl || f.url)).map((f, i) => ({
    name: f.name || `Attachment ${i + 1}`,
    src: f.dataUrl || f.url,
    image: /^data:image\//.test(f.dataUrl || '') || /\.(png|jpe?g|webp|gif)(\?|$)/i.test(f.url || ''),
  }));
}

export default function RefundApprovals() {
  const [data, setData] = useState(() => readSupport());
  const [selectedId, setSelectedId] = useState(null);
  const [reason, setReason] = useState('');
  const [filter, setFilter] = useState('Pending Admin');
  const [query, setQuery] = useState('');
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const refresh = () => setData(readSupport());

  useEffect(() => {
    window.addEventListener('yellaride-support-change', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('yellaride-support-change', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const refunds = data.refunds || [];
  // Extra records are DISPLAY-ONLY examples, never saved or actionable.
  // This gives the UI five pages while preserving real refund data.
  const demoCount = Math.max(0, 40 - refunds.length);
  const demoRefunds = Array.from({ length: demoCount }, (_, i) => ({
    id: `DEMO-RF-${String(i + 1).padStart(4, '0')}`,
    ticketId: `DEMO-TKT-${String(i + 1).padStart(4, '0')}`,
    requester: ['Sample Passenger', 'Sample Driver'][i % 2],
    amount: [120, 180, 250, 320, 450][i % 5],
    reason: ['Fare dispute', 'Duplicate payment', 'Cancelled ride', 'Payment adjustment'][i % 4],
    method: i % 2 ? 'UPI' : 'Wallet',
    status: 'Demo', isDemo: true,
  }));
  const displayRefunds = [...refunds, ...demoRefunds];
  const selected = refunds.find((r) => r.id === selectedId) || null;
  const actualCustomerFiles = selected ? normalizeFiles(selected.customerEvidenceFiles) : [];
  const customerFiles = selected ? (actualCustomerFiles.length ? actualCustomerFiles : normalizeFiles(refundDemoEvidence(selected))) : [];
  const supportFiles = selected ? normalizeFiles(selected.evidenceFiles) : [];
  const verifiedFilesPresent = actualCustomerFiles.length + supportFiles.length > 0;
  const pendingCount = refunds.filter((r) => r.status === 'Pending Admin').length;
  const approvedCount = refunds.filter((r) => r.status === 'Approved').length;
  const rejectedCount = refunds.filter((r) => r.status === 'Rejected').length;

  const rows = useMemo(() => displayRefunds.filter((r) => {
    const matchesStatus = filter === 'All' || r.status === filter || (r.isDemo && filter === 'Pending Admin');
    const text = [r.id, r.ticketId, r.requester, r.reason, r.method].join(' ').toLowerCase();
    return matchesStatus && text.includes(query.trim().toLowerCase());
  }), [displayRefunds, filter, query]);
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pagedRows = rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  useEffect(() => setPage(1), [filter, query]);

  const decide = (status) => {
    if (!selected || selected.status !== 'Pending Admin') return;
    if (!reason.trim()) { setError('Enter a reason for the decision.'); return; }
    // In this frontend-only prototype, decisions on sample receipts are DEMO decisions only.
    // A real backend must enforce verified evidence and payment authorization.
    mutate('ADMIN', `Admin ${status.toLowerCase()} refund`, selected.id, (store) => {
      const refund = store.refunds.find((r) => r.id === selected.id);
      if (!refund) return;
      refund.status = status;
      refund.isDemoReview = !verifiedFilesPresent;
      refund.adminReason = reason.trim();
      refund.reviewedBy = 'ADMIN';
      refund.reviewedAt = new Date().toLocaleString('en-IN');
      store.notifications.unshift({
        id: `SN-${Date.now()}`, from: 'ADMIN', to: 'SUPPORT',
        title: `Refund ${status.toLowerCase()}`, ref: refund.id, read: false,
        body: `${refund.id}: ${status}. Reason: ${reason.trim()}`,
        at: new Date().toLocaleString('en-IN'),
      });
    }, selected.status, status);
    setSelectedId(null); setReason(''); setError(''); refresh();
  };

  const requestMoreEvidence = () => {
    if (!selected || selected.status !== 'Pending Admin' || !reason.trim()) {setError('Enter the evidence required.');return;}
    mutate('ADMIN','Requested more refund evidence',selected.id,store=>{const r=store.refunds.find(x=>x.id===selected.id);if(!r)return;r.status='More Evidence Required';r.adminReason=reason.trim();r.reviewedAt=new Date().toLocaleString('en-IN');store.notifications=store.notifications||[];store.notifications.unshift({id:'SN-'+Date.now(),from:'ADMIN',to:'SUPPORT',title:'More refund evidence required',ref:r.id,body:reason.trim(),read:false,at:r.reviewedAt});});
    setSelectedId(null);setReason('');refresh();
  };
  const open = (r) => { setSelectedId(r.id); setReason(''); setError(''); };
  const renderFiles = (files, sampleKind) => files.length ? (
    <div className="ra-gallery">{files.map((file, i) => (
      <button type="button" className="ra-proof" key={`${file.name}-${i}`} onClick={() => setPreview(file)}>
        {file.image ? <img src={file.src} alt={file.name} /> : <div className="ra-file-icon">PDF / FILE</div>}
        <strong>{file.name}</strong><span>View attachment</span>
      </button>
    ))}</div>
  ) : (
    <div className="ra-gallery">
      <button type="button" className="ra-proof" onClick={() => setPreview({ name:'Sample payment receipt', src:sampleReceipt(selected, 'payment'), image:true })}>
        <img src={sampleReceipt(selected, 'payment')} alt="Illustrative sample payment receipt" />
        <strong>Sample payment receipt</strong><span>Demo only · not uploaded</span>
      </button>
      <button type="button" className="ra-proof" onClick={() => setPreview({ name:'Sample ride receipt', src:sampleReceipt(selected, 'ride'), image:true })}>
        <img src={sampleReceipt(selected, 'ride')} alt="Illustrative sample ride fare receipt" />
        <strong>Sample ride receipt</strong><span>Demo only · not uploaded</span>
      </button>
    </div>
  );

  return <div className="ra-page">
    <header className="ra-heading"><div><h1>Refund Approvals</h1><p>Review payment evidence and Support findings before authorizing a refund.</p></div></header>
    <div className="ra-stats">
      <div className="ra-stat ra-blue"><span>Total Requests</span><strong>{refunds.length}</strong></div>
      <div className="ra-stat ra-orange"><span>Pending Review</span><strong>{pendingCount}</strong></div>
      <div className="ra-stat ra-green"><span>Approved</span><strong>{approvedCount}</strong></div>
      <div className="ra-stat ra-red"><span>Rejected</span><strong>{rejectedCount}</strong></div>
    </div>
    <section className="ra-list"><div className="ra-toolbar">
      <input aria-label="Search refund requests" placeholder="Search refund, ticket, customer..." value={query} onChange={(e) => setQuery(e.target.value)} />
      <select aria-label="Filter refund status" value={filter} onChange={(e) => setFilter(e.target.value)}>
        {['Pending Admin', 'All', 'Approved', 'Rejected', 'More Evidence Required', 'Draft'].map((s) => <option key={s}>{s}</option>)}
      </select>
    </div>
    <div className="ra-table-scroll"><table><thead><tr><th>Refund ID</th><th>Ticket</th><th>Customer / Driver</th><th>Amount</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>{pagedRows.map((r) => <tr key={r.id}><td>{r.id}</td><td>{r.ticketId}</td><td>{r.requester}</td><td>{fmt(r.amount)}</td><td>{r.reason}</td><td><span className={`ra-status ${r.status === 'Approved' ? 'ok' : r.status === 'Rejected' ? 'bad' : 'wait'}`}>{r.status}</span></td><td><button type="button" className="ra-outline" disabled={r.isDemo} title={r.isDemo ? 'Illustrative record only' : 'Review refund'} onClick={() => open(r)}>{r.isDemo ? 'Sample' : 'Review'}</button></td></tr>)}
      {!rows.length && <tr><td colSpan="7">No refund requests match the selected filter.</td></tr>}</tbody></table></div>
      <div className="ra-pagination">
        <span>Showing {rows.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0}–{Math.min(currentPage * PAGE_SIZE, rows.length)} of {rows.length} records</span>
        <nav aria-label="Refund pages">
          <button disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>‹</button>
          {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
            <button key={n} className={n === currentPage ? 'active' : ''} aria-current={n === currentPage ? 'page' : undefined} onClick={() => setPage(n)}>{n}</button>
          ))}
          <button disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>›</button>
        </nav>
      </div>
      <p className="ra-demo-note">Additional sample rows are for pagination preview only and cannot be approved or rejected.</p>
    </section>
    {selected && <div className="ra-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelectedId(null); }}>
      <aside className="ra-drawer" role="dialog" aria-modal="true" aria-label={`Review refund ${selected.id}`}>
        <div className="ra-drawer-head"><div><h2>Review {selected.id}</h2><p>{selected.requester} · {fmt(selected.amount)}</p></div><button className="ra-close" onClick={() => setSelectedId(null)} aria-label="Close">×</button></div>
        <div className="ra-drawer-body">
          <div className="ra-fields">{[['Refund ID',selected.id],['Ticket ID',selected.ticketId],['Requester',selected.requester],['Amount',fmt(selected.amount)],['Reason',selected.reason],['Status',selected.status],['Payment Method',selected.method],['Created',selected.created]].map(([label,value]) => <div className="ra-field" key={label}><span>{label}</span><strong>{value || '—'}</strong></div>)}</div>
          <section className="ra-section"><h3>Evidence from Passenger / Driver</h3><p>Original attachments submitted with the complaint.</p>{renderFiles(customerFiles, 'customer')}{!actualCustomerFiles.length && <p className="ra-warning">SAMPLE GALLERY — these receipts are illustrative, not uploaded or verified payment proof. Any actual customer uploads will replace the samples.</p>}</section>
          <section className="ra-section"><h3>Additional Evidence from Support</h3><p>Files attached by the support employee during the investigation.</p>{supportFiles.length ? renderFiles(supportFiles, 'support') : <p className="ra-empty">No additional Support files attached.</p>}</section>
          <section className="ra-section"><h3>Support Investigation & Decision</h3><div className="ra-field"><span>Support notes</span><strong>{selected.supportNote || selected.investigationNote || selected.reviewReason || selected.approvalReason || 'No investigation notes submitted yet.'}</strong></div>
            {selected.adminReason && <div className="ra-field"><span>Previous Admin decision</span><strong>{selected.adminReason}</strong></div>}
            {selected.status === 'Pending Admin' ? <><label className="ra-label" htmlFor="ra-decision-reason">Approval / Rejection Reason</label><textarea id="ra-decision-reason" rows="3" value={reason} onChange={(e) => { setReason(e.target.value); setError(''); }} placeholder="Record the reason for your decision" />
              {error && <p className="ra-error" role="alert">{error}</p>}
              <div className="ra-buttons"><button className="ra-approve" disabled={!reason.trim()} onClick={() => decide('Approved')}>Approve Request</button><button className="ra-reject" disabled={!reason.trim()} onClick={() => decide('Rejected')}>Reject Request</button><button className="ra-outline" disabled={!reason.trim()} onClick={requestMoreEvidence}>Request More Evidence</button></div>
              {!verifiedFilesPresent && <p className="ra-warning">Sample receipts support demo-only approval/rejection. Actual refunds require verified evidence and backend authorization.</p>}</> : <p className="ra-empty">This request is {selected.status.toLowerCase()}. The decision is reflected in Support for customer follow-up. No actual payment is initiated.</p>}
          </section>
        </div>
      </aside>
    </div>}
    {preview && <div className="ra-preview-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setPreview(null); }} role="dialog" aria-modal="true" aria-label="Evidence preview">
      <div className="ra-preview"><div className="ra-preview-head"><strong>{preview.name}</strong><button onClick={() => setPreview(null)} aria-label="Close preview">×</button></div>{preview.image ? <img src={preview.src} alt={preview.name}/> : <a href={preview.src} target="_blank" rel="noreferrer">Open attached file</a>}</div>
    </div>}
  </div>;
}

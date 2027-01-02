import './PassengerManagement.css';
import { useState } from 'react';
import { PageTitle, Stats, Panel, Badge, SearchBox, Filter, Table, ViewButton, PersonCell } from './OpsShared';
import { Modal, Section, Facts, CallButton } from './OpsShared';
import { formatTime, OPEN, rupees } from './opsLogic';
import { INITIAL_PARCEL_ORDERS } from '../../config/passengerServices';

const FLAGS = ['Normal', 'Watchlist', 'Restricted'];

function readParcels() {
  try {
    const saved = JSON.parse(localStorage.getItem('yellaride_parcels_v2'));
    return Array.isArray(saved) && saved.length ? saved : INITIAL_PARCEL_ORDERS;
  } catch {
    return INITIAL_PARCEL_ORDERS;
  }
}

export default function PassengerManagement({ data, openRide }) {
  const { passengers, rideRecords, passengerOps, setPassengerOps, operator, log } = data;
  const [search, setSearch] = useState('');
  const [flag, setFlag] = useState('All');
  const [openKey, setOpenKey] = useState(null);
  const [newFlag, setNewFlag] = useState('Watchlist');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const term = search.trim().toLowerCase();
  const allParcels = readParcels();

  // Passengers from the Admin list, plus anyone who booked a ride but is not in that list yet.
  const people = new Map();
  passengers.forEach(p => people.set(p.name, { key: p.name, id: p.id, name: p.name, phone: p.phone, account: p.status, admin: p }));
  rideRecords.forEach(r => { if (!people.has(r.passenger)) people.set(r.passenger, { key: r.passenger, id: '—', name: r.passenger, phone: r.passengerPhone, account: 'Not in Admin list', admin: null }); });

  const list = [...people.values()].map(p => {
    const mine = rideRecords.filter(r => r.passenger === p.name);
    const total = p.admin ? p.admin.rides : mine.length;
    const cancelled = p.admin ? p.admin.cancelledRides : mine.filter(r => r.status === 'Cancelled').length;
    return {
      ...p, mine, total, cancelled,
      rate: total ? Math.round((cancelled / total) * 100) : 0,
      openRide: mine.find(OPEN) || null,
      ops: passengerOps[p.key] || { flag: 'Normal', reason: '', notes: [] }
    };
  });
  const shown = list.filter(p => (flag === 'All' || p.ops.flag === flag) && [p.name, p.id, p.phone].some(v => String(v || '').toLowerCase().includes(term)));
  const current = list.find(p => p.key === openKey);

  const save = (key, changes, text) => {
    setPassengerOps(previous => ({ ...previous, [key]: { flag: 'Normal', reason: '', notes: [], ...previous[key], ...changes } }));
    log(`${key}: ${text}`);
  };
  const applyFlag = p => {
    if (newFlag !== 'Normal' && !reason.trim()) { setError('Write the reason for this flag.'); return; }
    save(p.key, { flag: newFlag, reason: newFlag === 'Normal' ? '' : reason.trim() }, `flag set to ${newFlag}`);
    setReason(''); setError('');
  };
  const addNote = p => {
    if (!note.trim()) return;
    save(p.key, { notes: [{ at: Date.now(), by: operator, text: note.trim() }, ...p.ops.notes] }, 'note added');
    setNote('');
  };

  const history = p => {
    const ids = new Set(p.mine.map(r => r.id));
    return [
      ...p.mine.map(r => ({ id: r.id, date: `${r.date}, ${r.time}`, route: `${r.pickup} → ${r.drop}`, amount: r.fare, status: r.status, canOpen: true })),
      ...(p.admin?.rideHistory || []).filter(h => !ids.has(h.id)).map(h => ({ id: h.id, date: h.date, route: '—', amount: h.amount, status: h.status, canOpen: false }))
    ];
  };

  return (
    <>
      <PageTitle title="Passenger Management" text="Handle passenger issues that affect rides. Accounts, billing and suspension stay in Admin and Support." />
      <Stats items={[
        { label: 'Passengers', value: list.length, onClick: () => setFlag('All') },
        { label: 'On a Ride Now', value: list.filter(p => p.openRide).length },
        { label: 'Watchlist', value: list.filter(p => p.ops.flag === 'Watchlist').length, tone: 'warn', onClick: () => setFlag('Watchlist') },
        { label: 'Restricted', value: list.filter(p => p.ops.flag === 'Restricted').length, tone: 'bad', onClick: () => setFlag('Restricted') },
        { label: 'High Cancellation', value: list.filter(p => p.rate >= 20 && p.total >= 3).length, note: '20% or more', tone: 'warn' }
      ]} />

      <Panel title="Passengers">
        <div className="driver-toolbar">
          <SearchBox value={search} onChange={setSearch} placeholder="Search by name, ID or phone" />
          <Filter label="Flags" value={flag} onChange={setFlag} options={FLAGS} />
        </div>
        <Table
          headers={['Passenger', 'Phone', 'Rides', 'Cancelled', 'Cancel Rate', 'Current Ride', 'Account', 'Ops Flag', 'Action']}
          empty="No passengers match these filters."
          rows={shown.map(p => (
            <tr key={p.key}>
              <td><PersonCell name={p.name} subtitle={p.id} role="passenger" /></td><td>{p.phone}</td><td>{p.total}</td><td>{p.cancelled}</td>
              <td><span style={p.rate >= 20 && p.total >= 3 ? { color: '#b91c1c', fontWeight: 700 } : undefined}>{p.rate}%</span></td>
              <td>{p.openRide ? <ViewButton onClick={() => openRide(p.openRide.id)}>{p.openRide.id}</ViewButton> : '—'}</td>
              <td>{p.account}</td><td><Badge value={p.ops.flag} /></td>
              <td><ViewButton onClick={() => { setOpenKey(p.key); setNewFlag(p.ops.flag === 'Normal' ? 'Watchlist' : p.ops.flag); setReason(''); setError(''); }}>Open</ViewButton></td>
            </tr>
          ))}
        />
      </Panel>

      {current && (
        <Modal title={current.name} badge={current.ops.flag} onClose={() => setOpenKey(null)}>
          <Section>
            <Facts items={[['Passenger ID', current.id], ['Phone', current.phone], ['Account status', current.account], ['Total rides', current.total],
              ['Cancelled', `${current.cancelled} (${current.rate}%)`], ['Total spent', current.admin ? rupees(current.admin.totalSpent) : 'Not available'], ['Joined', current.admin?.joined], ['Flag reason', current.ops.reason]]} />
            <div className="om-actions" style={{ marginTop: 12 }}><CallButton phone={current.phone} label="Call passenger" /></div>
          </Section>

          <Section title="Ops flag">
            <p className="ops-muted">This flag is only for the operations team. Suspending the account is done in the Admin panel.</p>
            <div className="ops-row">
              <select className="chart-select" aria-label="Ops flag" value={newFlag} onChange={e => setNewFlag(e.target.value)}>{FLAGS.map(f => <option key={f}>{f}</option>)}</select>
              <input className="ops-input ops-grow" aria-label="Reason" placeholder="Reason" value={reason} onChange={e => setReason(e.target.value)} />
              <button type="button" className="driver-action approve-action" onClick={() => applyFlag(current)}>Save flag</button>
            </div>
            {error && <p className="om-error" role="alert">{error}</p>}
          </Section>

          <Section title="Ride history">
            <Table headers={['Ride', 'Date', 'Route', 'Fare', 'Status', '']} empty="No rides recorded."
              rows={history(current).map(h => (
                <tr key={h.id}><td className="ride-id">{h.id}</td><td>{h.date}</td><td>{h.route}</td><td>{rupees(h.amount)}</td><td><Badge value={h.status} /></td>
                  <td>{h.canOpen && <ViewButton onClick={() => { setOpenKey(null); openRide(h.id); }} />}</td></tr>
              ))} />
          </Section>

          <Section title="Parcel deliveries">
            <Table
              headers={['Parcel ID', 'Pickup → Drop', 'Type', 'Weight', 'Payment', 'Status']}
              empty="No parcel orders recorded for this passenger."
              rows={allParcels
                .filter(o => o.passengerName === current.name || o.passengerId === current.id)
                .map(o => (
                  <tr key={o.id}>
                    <td className="ride-id">{o.id}</td>
                    <td>{o.pickup} → {o.drop}</td>
                    <td>{o.parcelType}</td>
                    <td>{o.weightSlab}</td>
                    <td>{o.paymentMethod}</td>
                    <td><Badge value={o.status} /></td>
                  </tr>
                ))}
            />
          </Section>

          <Section title="Notes">
            <div className="ops-row">
              <input className="ops-input ops-grow" aria-label="Add a note" placeholder="Add an operations note" value={note} onChange={e => setNote(e.target.value)} />
              <button type="button" className="driver-action" disabled={!note.trim()} onClick={() => addNote(current)}>Add note</button>
            </div>
            {current.ops.notes.length
              ? <ul className="ops-list">{current.ops.notes.map((n, i) => <li key={`${n.at}-${i}`}><span className="ops-grow">{n.text}<small>{n.by}</small></span><small>{formatTime(n.at)}</small></li>)}</ul>
              : <p className="ops-muted">No notes yet.</p>}
          </Section>
        </Modal>
      )}
    </>
  );
}

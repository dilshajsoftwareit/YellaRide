import { useEffect, useMemo, useState } from 'react';
import {
  Package, Bike, CarFront, Clock3, Search, RotateCcw, Download,
  Eye, X, MapPin, Scale, Phone, ShieldCheck, UserCheck, ArrowRight, CheckCircle2
} from 'lucide-react';
import {
  PARCEL_TYPES,
  PARCEL_WEIGHT_SLABS,
  parcelVehicleRuleFor,
  PAYMENT_METHODS,
  INITIAL_PARCEL_ORDERS
} from '../../config/passengerServices';
import { exportTablePdf } from '../../utils/exportPdf';
import { readActivePricing, calculateLiveParcelFare } from '../../utils/pricingStore';
import './ParcelDelivery.css';

const PARCEL_STORAGE_KEY = 'yellaride_parcels_v2';
const STATUSES = ['Pending Pickup', 'Picked Up', 'In Transit', 'Delivered', 'Cancelled'];
const PAGE_SIZE = 7;

const BIKE_CAPTAINS = ['Ravi Kumar (Bike)', 'Rahul Sharma (Bike)', 'Naveen Babu (Bike)', 'Suresh Naidu (Bike)'];
const AUTO_CAPTAINS = ['Kiran Rao (Auto)', 'Manoj Varma (Auto)', 'Prakash Reddy (Auto)', 'Ramesh Yadav (Auto)'];

const slug = v => String(v || '').toLowerCase().replace(/\s+/g, '-');
const money = n => `₹${Number(n || 0).toLocaleString('en-IN')}`;

function enrichOrder(order, idx) {
  const isAuto = order.weightSlab === '10 to 30 kg';
  const defaultCaptain = order.status === 'Pending Pickup'
    ? 'Unassigned'
    : (isAuto ? AUTO_CAPTAINS[idx % AUTO_CAPTAINS.length] : BIKE_CAPTAINS[idx % BIKE_CAPTAINS.length]);
  return {
    ...order,
    captain: order.captain ?? defaultCaptain,
    pickupOtp: order.pickupOtp || String(4120 + idx * 137).slice(0, 4),
    dropOtp: order.dropOtp || String(7810 + idx * 149).slice(0, 4),
    receiverPhone: order.receiverPhone || `98765120${10 + idx}`
  };
}

function loadParcels() {
  try {
    const saved = JSON.parse(localStorage.getItem(PARCEL_STORAGE_KEY));
    if (Array.isArray(saved) && saved.length) {
      return saved.map((o, i) => enrichOrder(o, i));
    }
  } catch {
    // fallback to seed
  }
  return INITIAL_PARCEL_ORDERS.map((o, i) => enrichOrder(o, i));
}

export default function ParcelDelivery({ readOnly = false }) {
  const [parcels, setParcels] = useState(loadParcels);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All Parcel Types');
  const [weightFilter, setWeightFilter] = useState('All Weights');
  const [paymentFilter, setPaymentFilter] = useState('All Payments');
  const [statusFilter, setStatusFilter] = useState('All Status');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState(null);
  const [activePricing, setActivePricing] = useState(readActivePricing);
  const [pricingToast, setPricingToast] = useState('');

  useEffect(() => {
    const sync = () => setParcels(loadParcels());
    const syncPricing = () => setActivePricing(readActivePricing());
    window.addEventListener('storage', sync);
    window.addEventListener('yellaride-parcels-change', sync);
    window.addEventListener('yellaride-pricing-change', syncPricing);
    window.addEventListener('storage', syncPricing);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('yellaride-parcels-change', sync);
      window.removeEventListener('yellaride-pricing-change', syncPricing);
      window.removeEventListener('storage', syncPricing);
    };
  }, []);

  const simulateNewParcel = () => {
    if (readOnly) return;
    const idx = parcels.length;
    const slabList = ['Up to 2 kg', '2 to 5 kg', '5 to 10 kg', '10 to 30 kg'];
    const weightSlab = slabList[idx % slabList.length];
    const parcelType = PARCEL_TYPES[idx % PARCEL_TYPES.length];
    const paymentMethod = PAYMENT_METHODS[idx % PAYMENT_METHODS.length];
    const distanceKm = 4 + (idx % 6);
    const calc = calculateLiveParcelFare(weightSlab, distanceKm, parcelType === 'Electronics');
    const rule = parcelVehicleRuleFor(weightSlab);
    const isAuto = weightSlab === '10 to 30 kg';
    const newId = `PCL-${4100 + idx}`;
    const today = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    const newOrder = {
      id: newId,
      passengerName: ['Priya Sharma', 'Arun Kumar', 'Sneha Reddy', 'Meera Nair'][idx % 4],
      passengerPhone: `98765011${10 + (idx % 80)}`,
      receiver: ['Ramesh Babu', 'Kiran Studio', 'Ananya Home', 'Srinivas Mart'][idx % 4],
      receiverPhone: `98765120${10 + (idx % 80)}`,
      pickup: ['MVP Colony', 'Dwaraka Nagar', 'Madhurawada', 'Gajuwaka'][idx % 4],
      drop: ['Beach Road', 'Jagadamba', 'Seethammadhara', 'NAD Junction'][idx % 4],
      parcelType,
      weightSlab,
      service: rule.vehicle,
      captain: isAuto ? AUTO_CAPTAINS[idx % AUTO_CAPTAINS.length] : BIKE_CAPTAINS[idx % BIKE_CAPTAINS.length],
      paymentMethod,
      fare: calc.fare,
      status: 'Pending Pickup',
      date: today,
      pickupOtp: String(3100 + ((idx * 173) % 6000)),
      dropOtp: String(6100 + ((idx * 191) % 3500))
    };

    persist([newOrder, ...parcels]);
    setPage(1);
    setPricingToast(
      `Created ${newId} (${weightSlab} · ${distanceKm} km) using Active Parcel Pricing: ${money(calc.fare)} (incl. ${calc.gstPct}% GST).`
    );
  };

  const persist = next => {
    setParcels(next);
    try {
      localStorage.setItem(PARCEL_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event('yellaride-parcels-change'));
    } catch {
      // ignore storage quota errors
    }
  };

  const updateOrder = (id, patch) => {
    if (readOnly) return;
    persist(parcels.map(o => (o.id === id ? { ...o, ...patch } : o)));
  };

  const filtered = useMemo(() => parcels.filter(order => {
    const q = search.trim().toLowerCase();
    const matchesQ = [
      order.id, order.passengerName, order.receiver, order.pickup, order.drop,
      order.parcelType, order.weightSlab, order.captain, order.service
    ].some(v => String(v || '').toLowerCase().includes(q));
    return (
      matchesQ &&
      (typeFilter === 'All Parcel Types' || order.parcelType === typeFilter) &&
      (weightFilter === 'All Weights' || order.weightSlab === weightFilter) &&
      (paymentFilter === 'All Payments' || order.paymentMethod === paymentFilter) &&
      (statusFilter === 'All Status' || order.status === statusFilter)
    );
  }), [parcels, search, typeFilter, weightFilter, paymentFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const selected = parcels.find(p => p.id === selectedId) || null;

  const bikeParcelsCount = parcels.filter(p => p.weightSlab !== '10 to 30 kg').length;
  const autoParcelsCount = parcels.filter(p => p.weightSlab === '10 to 30 kg').length;
  const activeCount = parcels.filter(p => ['Pending Pickup', 'Picked Up', 'In Transit'].includes(p.status)).length;

  const resetFilters = () => {
    setSearch('');
    setTypeFilter('All Parcel Types');
    setWeightFilter('All Weights');
    setPaymentFilter('All Payments');
    setStatusFilter('All Status');
    setPage(1);
  };

  const handleExport = () => {
    exportTablePdf({
      filename: 'YellaRide_Parcel_Delivery_Report.pdf',
      title: 'Parcel Delivery Management Report',
      subtitle: 'Live parcel orders, Bike (< 10 kg) & Auto (10-30 kg) dispatch rules, OTP verification & payments',
      summary: [
        { label: 'Total Parcels', value: filtered.length },
        { label: 'Active Deliveries', value: activeCount },
        { label: 'Bike (< 10 kg)', value: bikeParcelsCount },
        { label: 'Auto (10-30 kg)', value: autoParcelsCount }
      ],
      headers: ['Parcel ID', 'Sender', 'Pickup', 'Drop', 'Type', 'Weight', 'Captain', 'Payment', 'Fare', 'Status'],
      rows: filtered.map(o => [
        o.id, o.passengerName, o.pickup, o.drop, o.parcelType,
        o.weightSlab, o.captain, o.paymentMethod, `Rs. ${o.fare}`, o.status
      ]),
      landscape: true
    });
  };

  return (
    <div className="pcl-page">
      <div className="pcl-heading">
        <div>
          <h1><Package size={27} /> Parcel Delivery</h1>
          <p>Track & dispatch passenger parcel bookings — Bike for below 10 kg and Auto for 10 to 30 kg.</p>
        </div>
        <div className="pcl-heading-actions">
          {!readOnly && (
            <button type="button" className="pcl-primary-btn" onClick={simulateNewParcel}>
              + Simulate New Parcel
            </button>
          )}
          <button type="button" className="pcl-secondary-btn" onClick={handleExport}>
            <Download size={16} /> Export
          </button>
        </div>
      </div>

      {pricingToast && (
        <div className="pcl-toast-banner" role="status">
          <CheckCircle2 size={16} />
          <span>{pricingToast}</span>
          <button type="button" onClick={() => setPricingToast('')} aria-label="Dismiss"><X size={14} /></button>
        </div>
      )}

      <div className="pcl-kpis">
        <article className="pcl-kpi blue">
          <div><Package size={21} /><span>Total Parcels</span></div>
          <strong>{parcels.length}</strong>
          <small>All parcel bookings</small>
        </article>
        <article className="pcl-kpi orange">
          <div><Clock3 size={21} /><span>Active Deliveries</span></div>
          <strong>{activeCount}</strong>
          <small>Pending pickup or in transit</small>
        </article>
        <article className="pcl-kpi green">
          <div><Bike size={21} /><span>Bike (&lt; 10 kg)</span></div>
          <strong>{bikeParcelsCount}</strong>
          <small>Up to 2, 2–5 & 5–10 kg</small>
        </article>
        <article className="pcl-kpi purple">
          <div><CarFront size={21} /><span>Auto (10–30 kg)</span></div>
          <strong>{autoParcelsCount}</strong>
          <small>Heavy parcel dispatch</small>
        </article>
      </div>

      <div className="pcl-rule-banner">
        <div className="pcl-rule-item">
          <Bike size={16} />
          <span>
            <strong>Active Bike Parcel Rates (&lt; 10 kg):</strong>{' '}
            Up to 2 kg ₹{activePricing.parcels?.slabs?.u2?.base ?? 35}+ · 2–5 kg ₹{activePricing.parcels?.slabs?.['2to5']?.base ?? 45}+ · 5–10 kg ₹{activePricing.parcels?.slabs?.['5to10']?.base ?? 55}+
          </span>
        </div>
        <div className="pcl-rule-item">
          <CarFront size={16} />
          <span>
            <strong>Active Auto Parcel Rate (10–30 kg):</strong>{' '}
            ₹{activePricing.parcels?.slabs?.['10to30']?.base ?? 80} base + ₹{activePricing.parcels?.slabs?.['10to30']?.km ?? 14}/km · GST {activePricing.other?.gst ?? 18}%
          </span>
        </div>
      </div>

      <div className="pcl-filters">
        <label className="pcl-search">
          <Search size={17} />
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search parcel ID, sender, receiver, pickup or drop..."
          />
        </label>

        <select value={typeFilter} onChange={e => { setTypeFilter(e.target.value); setPage(1); }}>
          <option>All Parcel Types</option>
          {PARCEL_TYPES.map(t => <option key={t}>{t}</option>)}
        </select>

        <select value={weightFilter} onChange={e => { setWeightFilter(e.target.value); setPage(1); }}>
          <option>All Weights</option>
          {PARCEL_WEIGHT_SLABS.map(w => <option key={w.label} value={w.label}>{w.label}</option>)}
        </select>

        <select value={paymentFilter} onChange={e => { setPaymentFilter(e.target.value); setPage(1); }}>
          <option>All Payments</option>
          {PAYMENT_METHODS.map(pm => <option key={pm}>{pm}</option>)}
        </select>

        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}>
          <option>All Status</option>
          {STATUSES.map(st => <option key={st}>{st}</option>)}
        </select>

        <button type="button" className="pcl-secondary-btn" onClick={resetFilters}>
          <RotateCcw size={16} /> Reset
        </button>
      </div>

      <div className="pcl-table-card">
        <div className="pcl-table-scroll">
          <table className="pcl-table">
            <thead>
              <tr>
                <th>Parcel ID</th>
                <th>Sender &amp; Receiver</th>
                <th>Pickup &amp; Drop Location</th>
                <th>Parcel Type</th>
                <th>Weight &amp; Vehicle</th>
                <th>Assigned Captain</th>
                <th>Payment</th>
                <th>Fare</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map(order => (
                <tr key={order.id}>
                  <td><span className="pcl-id">{order.id}</span></td>
                  <td>
                    <div className="pcl-cell-stack">
                      <strong>{order.passengerName}</strong>
                      <small>To: {order.receiver}</small>
                    </div>
                  </td>
                  <td>
                    <div className="pcl-cell-stack">
                      <strong>{order.pickup}</strong>
                      <small>→ {order.drop}</small>
                    </div>
                  </td>
                  <td>
                    <span className={`pcl-type type-${slug(order.parcelType)}`}>{order.parcelType}</span>
                  </td>
                  <td>
                    <div className="pcl-cell-stack">
                      <span className="pcl-weight"><Scale size={12} /> {order.weightSlab}</span>
                      <small>{parcelVehicleRuleFor(order.weightSlab)}</small>
                    </div>
                  </td>
                  <td>
                    <span className={order.captain === 'Unassigned' ? 'pcl-unassigned' : ''}>
                      {order.captain}
                    </span>
                  </td>
                  <td>
                    <span className={`pcl-pay pay-${slug(order.paymentMethod)}`}>{order.paymentMethod}</span>
                  </td>
                  <td><strong>{money(order.fare)}</strong></td>
                  <td>
                    <span className={`pcl-status status-${slug(order.status)}`}>{order.status}</span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="pcl-view-btn"
                      onClick={() => setSelectedId(order.id)}
                      title="Inspect & dispatch parcel"
                    >
                      <Eye size={15} /> Manage
                    </button>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr>
                  <td colSpan={10} className="pcl-empty">No parcel orders match your filters.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="pcl-pagination">
          <span>
            Showing {filtered.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0}–{Math.min(currentPage * PAGE_SIZE, filtered.length)} of {filtered.length} records
          </span>
          <div>
            <button type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>‹</button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map(n => (
              <button key={n} type="button" className={currentPage === n ? 'active' : ''} onClick={() => setPage(n)}>{n}</button>
            ))}
            <button type="button" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}>›</button>
          </div>
        </div>
      </div>

      {selected && (
        <div className="pcl-drawer-overlay" onMouseDown={e => { if (e.target === e.currentTarget) setSelectedId(null); }}>
          <aside className="pcl-drawer" role="dialog" aria-modal="true" aria-label={`Parcel ${selected.id}`}>
            <div className="pcl-drawer-head">
              <div>
                <h2>Parcel Order · {selected.id}</h2>
                <small>{selected.parcelType} · {selected.weightSlab} · {parcelVehicleRuleFor(selected.weightSlab)}</small>
              </div>
              <button type="button" onClick={() => setSelectedId(null)} aria-label="Close"><X size={19} /></button>
            </div>

            <div className="pcl-drawer-body">
              <div className="pcl-otp-strip">
                <div>
                  <small><ShieldCheck size={13} /> Pickup OTP</small>
                  <strong>{selected.pickupOtp}</strong>
                  <span>{['Picked Up', 'In Transit', 'Delivered'].includes(selected.status) ? 'Verified' : 'Awaiting Pickup'}</span>
                </div>
                <div>
                  <small><CheckCircle2 size={13} /> Drop OTP</small>
                  <strong>{selected.dropOtp}</strong>
                  <span>{selected.status === 'Delivered' ? 'Verified' : 'Pending Handover'}</span>
                </div>
              </div>

              <section className="pcl-section">
                <h4><MapPin size={16} /> Pickup &amp; Drop Details</h4>
                <div className="pcl-route-card">
                  <span>{selected.pickup}</span>
                  <ArrowRight size={15} />
                  <strong>{selected.drop}</strong>
                </div>
                <dl>
                  <div><dt>Sender (Passenger)</dt><dd>{selected.passengerName} ({selected.passengerId})</dd></div>
                  <div><dt>Sender Phone</dt><dd><Phone size={12} /> +91 {selected.phone}</dd></div>
                  <div><dt>Receiver</dt><dd>{selected.receiver}</dd></div>
                  <div><dt>Receiver Phone</dt><dd><Phone size={12} /> +91 {selected.receiverPhone}</dd></div>
                </dl>
              </section>

              <section className="pcl-section">
                <h4><Scale size={16} /> Parcel Specifications &amp; Payment</h4>
                <dl>
                  <div><dt>Parcel Type</dt><dd>{selected.parcelType}</dd></div>
                  <div><dt>Weight Slab</dt><dd>{selected.weightSlab}</dd></div>
                  <div><dt>Vehicle Rule</dt><dd>{parcelVehicleRuleFor(selected.weightSlab)}</dd></div>
                  <div><dt>Service Tier</dt><dd>{selected.service}</dd></div>
                  <div><dt>Payment Method</dt><dd>{selected.paymentMethod}</dd></div>
                  <div><dt>Delivery Fare</dt><dd>{money(selected.fare)}</dd></div>
                </dl>
              </section>

              <section className="pcl-section">
                <h4><UserCheck size={16} /> Captain Dispatch &amp; Status</h4>
                <label className="pcl-field">
                  <span>Assign Eligible Captain ({selected.weightSlab === '10 to 30 kg' ? 'Auto' : 'Bike'})</span>
                  <select
                    disabled={readOnly}
                    value={selected.captain}
                    onChange={e => updateOrder(selected.id, { captain: e.target.value })}
                  >
                    <option value="Unassigned">Unassigned</option>
                    {(selected.weightSlab === '10 to 30 kg' ? AUTO_CAPTAINS : BIKE_CAPTAINS).map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </label>

                <div className="pcl-status-pills">
                  {STATUSES.map(st => (
                    <button
                      key={st}
                      type="button"
                      disabled={readOnly}
                      className={selected.status === st ? 'active' : ''}
                      onClick={() => updateOrder(selected.id, { status: st })}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </section>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

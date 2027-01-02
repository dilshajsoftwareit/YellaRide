import { Fragment, useMemo, useState } from 'react';
import {
  Layers, CarFront, IndianRupee, Coins, TrendingUp, Bike, Zap, MapPin,
  SlidersHorizontal, Tag, Save, RotateCcw, Pencil, Trash2, Plus, Check,
  X, Clock3, ShieldCheck, History, Download, AlertCircle, Package, Trophy, Scale
} from 'lucide-react';
import './PricingConfiguration.css';
import { exportSectionsPdf } from '../../utils/exportPdf';

const KEY = 'yellaride_pricing_configuration_v3';

// All 6 Passenger Ride Services (+ Parcel in dedicated Parcel Pricing tab = all 7 Passenger App services)
const VEHICLES = ['Bike', 'Bike Lite', 'Auto', 'Auto Priority', 'Shared Autos', 'Cab Premium'];
const CITIES = ['Visakhapatnam', 'Hyderabad', 'Vijayawada'];

const baseVehicles = {
  'Bike': { base: 25, km: 8, minute: 1, min: 25, cancel: 10, commission: 15 },
  'Bike Lite': { base: 20, km: 7, minute: 0.8, min: 20, cancel: 10, commission: 14 },
  'Auto': { base: 40, km: 12, minute: 1.5, min: 40, cancel: 15, commission: 15 },
  'Auto Priority': { base: 55, km: 14, minute: 1.5, min: 55, cancel: 20, commission: 16 },
  'Shared Autos': { base: 20, km: 6, minute: 0.5, min: 20, cancel: 10, commission: 12 },
  'Cab Premium': { base: 95, km: 20, minute: 2.5, min: 100, cancel: 30, commission: 18 }
};

const PARCEL_SLABS = [
  { key: 'u2', label: 'Up to 2 kg', vehicle: 'Bike / Bike Lite', rule: 'Below 10 kg (Bike)' },
  { key: '2to5', label: '2 to 5 kg', vehicle: 'Bike / Bike Lite', rule: 'Below 10 kg (Bike)' },
  { key: '5to10', label: '5 to 10 kg', vehicle: 'Bike', rule: 'Below 10 kg (Bike)' },
  { key: '10to30', label: '10 to 30 kg', vehicle: 'Auto / Auto Priority', rule: '10 to 30 kg (Auto)' }
];

const defaultParcels = {
  enabled: true,
  extraWaitPerMin: 2,
  bikeCancelFee: 20,
  autoCancelFee: 30,
  fragileFee: 15,
  slabs: {
    u2: { base: 35, km: 8, weightFee: 0, min: 40, freeWait: 5, commission: 15 },
    '2to5': { base: 45, km: 9, weightFee: 10, min: 55, freeWait: 5, commission: 15 },
    '5to10': { base: 55, km: 10, weightFee: 20, min: 70, freeWait: 5, commission: 15 },
    '10to30': { base: 80, km: 14, weightFee: 30, min: 100, freeWait: 10, commission: 12 }
  }
};

const defaultTierDiscounts = {
  Platinum: 3,
  Gold: 1.5,
  Silver: 0,
  Bronze: 0
};

const defaultNight = {
  enabled: true,
  start: '22:00',
  end: '05:00',
  multipliers: {
    'Bike': 1.15,
    'Bike Lite': 1.12,
    'Auto': 1.2,
    'Auto Priority': 1.25,
    'Shared Autos': 1.1,
    'Cab Premium': 1.25
  },
  stackWithSurge: false
};

const makeDefault = () => ({
  night: defaultNight,
  vehicles: baseVehicles,
  parcels: defaultParcels,
  tierDiscounts: defaultTierDiscounts,
  city: 'Visakhapatnam',
  cityRates: { Visakhapatnam: {}, Hyderabad: {}, Vijayawada: {} },
  surge: { enabled: true, min: 1.1, max: 2.5, peak: true, demand: true, events: false },
  other: { dynamic: true, scheduled: true, shared: true, gst: 18 },
  servicesCommission: 12,
  rateCards: [],
  history: []
});

const load = () => {
  const def = makeDefault();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (!raw?.vehicles) return def;
    return {
      ...def,
      ...raw,
      vehicles: { ...def.vehicles, ...raw.vehicles },
      parcels: {
        ...def.parcels,
        ...(raw.parcels || {}),
        slabs: { ...def.parcels.slabs, ...(raw.parcels?.slabs || {}) }
      },
      tierDiscounts: { ...def.tierDiscounts, ...(raw.tierDiscounts || {}) },
      night: {
        ...def.night,
        ...(raw.night || {}),
        multipliers: { ...def.night.multipliers, ...(raw.night?.multipliers || {}) }
      }
    };
  } catch {
    return def;
  }
};

const money = n => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const iconFor = v => (v.startsWith('Bike') ? Bike : CarFront);
const toneFor = v => (v.startsWith('Bike') ? 'bike' : v.includes('Auto') ? 'auto' : 'cab');
const subtitleFor = v => ({
  'Bike': 'Quick solo rides · Standard',
  'Bike Lite': 'Budget everyday bike commute',
  'Auto': '2–6 km city auto ride',
  'Auto Priority': 'Faster pickup · Zero wait queue',
  'Shared Autos': 'Budget pooled auto seats',
  'Cab Premium': 'AC sedan · Top-rated captains'
}[v] || 'Passenger service');

const fields = [
  ['base', 'Base Fare (₹)'],
  ['km', 'Per km Rate (₹)'],
  ['minute', 'Per min Rate (₹)'],
  ['min', 'Min Fare (₹)'],
  ['cancel', 'Cancellation Fee (₹)']
];

const clone = o => JSON.parse(JSON.stringify(o));

export default function PricingConfiguration() {
  const [saved, setSaved] = useState(load);
  const [draft, setDraft] = useState(() => clone(load()));
  const [tab, setTab] = useState('Fare Settings');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [cardForm, setCardForm] = useState({ name: '', vehicle: 'Bike', discount: 5, validUntil: '' });

  // Live Parcel Fare Preview controls
  const [previewSlab, setPreviewSlab] = useState('2to5');
  const [previewKm, setPreviewKm] = useState(6);
  const [previewFragile, setPreviewFragile] = useState(false);

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

  const currentRates = useMemo(
    () => Object.fromEntries(VEHICLES.map(v => [v, { ...draft.vehicles[v], ...(draft.cityRates[draft.city]?.[v] || {}) }])),
    [draft]
  );

  const setVehicle = (vehicle, key, value) =>
    setDraft(p => ({ ...p, vehicles: { ...p.vehicles, [vehicle]: { ...p.vehicles[vehicle], [key]: value } } }));

  const setParcelMeta = (key, value) =>
    setDraft(p => ({ ...p, parcels: { ...p.parcels, [key]: value } }));

  const setParcelSlab = (slabKey, fieldKey, value) =>
    setDraft(p => ({
      ...p,
      parcels: {
        ...p.parcels,
        slabs: {
          ...p.parcels.slabs,
          [slabKey]: { ...p.parcels.slabs[slabKey], [fieldKey]: value }
        }
      }
    }));

  const setTierDiscount = (tier, value) =>
    setDraft(p => ({ ...p, tierDiscounts: { ...p.tierDiscounts, [tier]: value } }));

  const setCityVehicle = (vehicle, key, value) =>
    setDraft(p => ({
      ...p,
      cityRates: {
        ...p.cityRates,
        [p.city]: {
          ...p.cityRates[p.city],
          [vehicle]: { ...(p.cityRates[p.city]?.[vehicle] || {}), [key]: value }
        }
      }
    }));

  const setNight = (key, value) => setDraft(p => ({ ...p, night: { ...p.night, [key]: value } }));
  const setNightVehicle = (vehicle, value) =>
    setDraft(p => ({ ...p, night: { ...p.night, multipliers: { ...p.night.multipliers, [vehicle]: value } } }));
  const setSurge = (key, value) => setDraft(p => ({ ...p, surge: { ...p.surge, [key]: value } }));
  const setOther = (key, value) => setDraft(p => ({ ...p, other: { ...p.other, [key]: value } }));

  const validate = () => {
    for (const v of VEHICLES) {
      for (const [key] of fields) {
        const n = Number(draft.vehicles[v][key]);
        if (!Number.isFinite(n) || n < 0) return `${v}: ${key} must be a valid non-negative number.`;
      }
      if (Number(draft.vehicles[v].min) < Number(draft.vehicles[v].base)) {
        return `${v}: minimum fare must be at least base fare.`;
      }
      const c = Number(draft.vehicles[v].commission);
      if (!Number.isFinite(c) || c < 0 || c > 100) return `${v}: commission must be between 0 and 100%.`;
    }
    for (const slab of PARCEL_SLABS) {
      const s = draft.parcels.slabs[slab.key];
      if (Number(s.base) < 0 || Number(s.km) < 0 || Number(s.min) < Number(s.base)) {
        return `Parcel (${slab.label}): check base, per-km, and min fare.`;
      }
    }
    if (Number(draft.surge.min) < 1 || Number(draft.surge.max) < Number(draft.surge.min) || Number(draft.surge.max) > 10) {
      return 'Surge must be between 1× and 10×, and maximum cannot be below minimum.';
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.night.start) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.night.end) || draft.night.start === draft.night.end) {
      return 'Choose different, valid night start and end times.';
    }
    if (Number(draft.other.gst) < 0 || Number(draft.other.gst) > 100) return 'Tax rate must be between 0% and 100%.';
    return '';
  };

  const save = () => {
    const issue = validate();
    if (issue) { setError(issue); return; }
    const at = new Date().toLocaleString('en-IN');
    const next = {
      ...clone(draft),
      history: [
        { id: Date.now(), at, action: 'Pricing configuration updated', actor: 'Admin User', details: `Updated ${tab} for ${draft.city}` },
        ...draft.history
      ].slice(0, 100)
    };
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
      window.dispatchEvent(new Event('yellaride-pricing-change'));
      setSaved(next);
      setDraft(clone(next));
      setError('');
      setNotice(`Saved successfully at ${at}. Active for all new rides & parcels (past ledger records stay locked).`);
    } catch {
      setError('Could not save pricing. Check browser storage.');
    }
  };

  const reset = () => { setDraft(clone(saved)); setError(''); setNotice('Unsaved changes discarded.'); };

  const addCard = () => {
    if (!cardForm.name.trim() || !Number.isFinite(Number(cardForm.discount)) || Number(cardForm.discount) <= 0 || Number(cardForm.discount) > 100) {
      setError('Enter a rate-card name and discount between 1% and 100%.');
      return;
    }
    setDraft(p => ({ ...p, rateCards: [...p.rateCards, { ...cardForm, id: Date.now(), active: true }] }));
    setCardForm({ name: '', vehicle: 'Bike', discount: 5, validUntil: '' });
    setError('');
    setNotice('Rate card added. Click Save Changes to keep it.');
  };

  const exportPdf = () => {
    const vehicleRows = VEHICLES.map(v => [
      v, `Rs. ${saved.vehicles[v].base}`, `Rs. ${saved.vehicles[v].km}`,
      `Rs. ${saved.vehicles[v].minute}`, `Rs. ${saved.vehicles[v].min}`,
      `Rs. ${saved.vehicles[v].cancel}`, `${saved.vehicles[v].commission}%`
    ]);
    const parcelRows = PARCEL_SLABS.map(slab => {
      const s = saved.parcels.slabs[slab.key];
      return [slab.label, slab.vehicle, `Rs. ${s.base}`, `Rs. ${s.km}`, `Rs. ${s.weightFee}`, `Rs. ${s.min}`, `${s.commission}%`];
    });
    const sections = [
      { heading: 'Passenger Ride Services Fare Schedule (6 Ride Tiers)', headers: ['Service', 'Base Fare', 'Per km', 'Per min', 'Min Fare', 'Cancel Fee', 'Commission'], rows: vehicleRows },
      { heading: 'Parcel Delivery Pricing (Below 10 kg Bike / 10-30 kg Auto)', headers: ['Weight Slab', 'Assigned Vehicle', 'Base Fare', 'Per km', 'Weight Fee', 'Min Fare', 'Commission'], rows: parcelRows },
      {
        heading: 'Driver Ranking Tier Commission Perks',
        headers: ['Driver Tier', 'Commission Discount'],
        rows: Object.entries(saved.tierDiscounts).map(([t, d]) => [t, d > 0 ? `-${d}% off standard commission` : 'Standard rate'])
      }
    ];
    exportSectionsPdf({
      filename: 'YellaRide_Pricing_Configuration.pdf',
      title: 'Pricing & Parcel Fare Configuration Report',
      subtitle: 'All 7 Passenger App services (Bike, Bike Lite, Auto, Auto Priority, Shared Autos, Cab Premium & Parcel)',
      summary: [
        { label: 'Total Services', value: 7 },
        { label: 'Lowest Base Fare', value: `Rs. ${Math.min(...VEHICLES.map(v => Number(saved.vehicles[v].base) || 0))}` },
        { label: 'Parcel Base (From)', value: `Rs. ${saved.parcels.slabs.u2.base}` },
        { label: 'Max Surge', value: `${saved.surge.max}x` },
        { label: 'GST Tax', value: `${saved.other.gst}%` }
      ],
      sections,
      landscape: false
    });
  };

  // Parcel fare preview calculation
  const activeSlabInfo = PARCEL_SLABS.find(s => s.key === previewSlab) || PARCEL_SLABS[0];
  const activeSlabRate = draft.parcels.slabs[previewSlab] || defaultParcels.slabs.u2;
  const distKm = Math.max(1, Number(previewKm || 1));
  const rawSubtotal = Number(activeSlabRate.base || 0) + distKm * Number(activeSlabRate.km || 0) + Number(activeSlabRate.weightFee || 0);
  const baseSubtotal = Math.max(Number(activeSlabRate.min || 0), rawSubtotal) + (previewFragile ? Number(draft.parcels.fragileFee || 0) : 0);
  const gstAmount = (baseSubtotal * Number(draft.other.gst || 0)) / 100;
  const customerFare = baseSubtotal + gstAmount;
  const platformComm = (baseSubtotal * Number(activeSlabRate.commission || 0)) / 100;
  const captainPayout = Math.max(0, baseSubtotal - platformComm);

  const toggle = (label, value, onChange) => (
    <label className="pc-toggle-row">
      <span>{label}</span>
      <input type="checkbox" checked={!!value} onChange={e => onChange(e.target.checked)} />
      <span className="pc-switch" aria-hidden="true" />
    </label>
  );

  const number = (value, onChange, extra = {}) => (
    <input
      type="number"
      min={extra.min ?? 0}
      max={extra.max}
      step={extra.step ?? 0.5}
      value={value}
      onChange={e => onChange(e.target.value === '' ? '' : Number(e.target.value))}
      aria-label={extra.label || 'Pricing value'}
    />
  );

  return (
    <div className="pc-page">
      <header className="pc-header">
        <div className="pc-title">
          <span className="pc-title-icon"><Layers size={25} /></span>
          <div>
            <h1>Pricing &amp; Configuration</h1>
            <p>Configure fares for all 7 Passenger App services — Bike, Bike Lite, Auto, Auto Priority, Shared Autos, Cab Premium &amp; Parcel.</p>
          </div>
        </div>
        <div className="pc-header-actions">
          <span className="pc-demo"><ShieldCheck size={15} /> Frontend configuration</span>
          <button onClick={exportPdf}><Download size={15} /> Export</button>
        </div>
      </header>

      <div className="pc-kpis">
        <div className="pc-kpi blue">
          <CarFront />
          <div><span>Active Services</span><strong>7</strong><small>6 Ride tiers + Parcel</small></div>
        </div>
        <div className="pc-kpi green">
          <IndianRupee />
          <div><span>Base Fare (From)</span><strong>{money(Math.min(...VEHICLES.map(v => Number(draft.vehicles[v].base) || 0)))}</strong><small>Lowest ride base fare</small></div>
        </div>
        <div className="pc-kpi purple">
          <Package />
          <div><span>Parcel Base (From)</span><strong>{money(draft.parcels.slabs.u2.base)}</strong><small>Bike &lt;10kg · Auto 10–30kg</small></div>
        </div>
        <div className="pc-kpi teal">
          <TrendingUp />
          <div><span>Surge Multiplier (Max)</span><strong>{draft.surge.max}×</strong><small>{draft.surge.enabled ? 'Demand based' : 'Currently disabled'}</small></div>
        </div>
      </div>

      <div className="pc-tabs" role="tablist">
        {[
          ['Fare Settings', SlidersHorizontal],
          ['Parcel Pricing', Package],
          ['Night Pricing', Clock3],
          ['Surge Pricing', Zap],
          ['Commission', Coins],
          ['Rate Cards', Tag],
          ['City-wise Pricing', MapPin],
          ['Other Configurations', SlidersHorizontal]
        ].map(([name, Icon]) => (
          <button key={name} role="tab" aria-selected={tab === name} className={tab === name ? 'active' : ''} onClick={() => setTab(name)}>
            <Icon size={17} />{name}
          </button>
        ))}
      </div>

      {error && <div className="pc-alert error"><AlertCircle size={17} />{error}<button onClick={() => setError('')} aria-label="Dismiss error"><X size={16} /></button></div>}
      {notice && <div className="pc-alert success"><Check size={17} />{notice}<button onClick={() => setNotice('')} aria-label="Dismiss message"><X size={16} /></button></div>}

      {tab === 'Fare Settings' && (
        <>
          <div className="pc-three">
            <section className="pc-panel">
              <h3><CarFront /> Service Rate Cards (6 Ride Tiers)</h3>
              <p>Click a service to highlight its row in the fare table below, or open Parcel Pricing for parcel slabs.</p>
              <div className="pc-vehicles">
                {VEHICLES.map(v => {
                  const Icon = iconFor(v);
                  return (
                    <button key={v} className={`pc-vehicle ${selected === v ? 'selected' : ''}`} onClick={() => setSelected(selected === v ? null : v)}>
                      <span className={`pc-vehicle-icon ${toneFor(v)}`}><Icon size={21} /></span>
                      <span><strong>{v}</strong><small>{subtitleFor(v)}</small></span>
                      <em>From {money(draft.vehicles[v].base)}</em>
                      <span className="pc-vehicle-arrow">›</span>
                    </button>
                  );
                })}
                <button className="pc-vehicle" onClick={() => setTab('Parcel Pricing')}>
                  <span className="pc-vehicle-icon bike"><Package size={21} /></span>
                  <span><strong>Parcel Delivery</strong><small>Bike (&lt; 10 kg) &amp; Auto (10–30 kg)</small></span>
                  <em>From {money(draft.parcels.slabs.u2.base)}</em>
                  <span className="pc-vehicle-arrow">›</span>
                </button>
              </div>
            </section>

            <section className="pc-panel">
              <h3><Zap /> Surge Pricing</h3>
              <p>Automatically adjust fares based on demand.</p>
              {toggle('Enable Surge Pricing', draft.surge.enabled, v => setSurge('enabled', v))}
              <div className="pc-input-row"><label>Min Surge Multiplier</label>{number(draft.surge.min, v => setSurge('min', v), { min: 1, step: 0.1 })}<span>×</span></div>
              <div className="pc-input-row"><label>Max Surge Multiplier</label>{number(draft.surge.max, v => setSurge('max', v), { min: 1, step: 0.1 })}<span>×</span></div>
              <strong className="pc-subtitle">Apply During</strong>
              <div className="pc-checks">
                {[['peak', 'Peak Hours'], ['demand', 'High Demand'], ['events', 'Special Events']].map(([k, l]) => (
                  <label key={k}><input type="checkbox" checked={draft.surge[k]} onChange={e => setSurge(k, e.target.checked)} />{l}</label>
                ))}
              </div>
            </section>

            <section className="pc-panel">
              <h3><Coins /> Commission Configuration</h3>
              <p>Set platform commission for each service.</p>
              {VEHICLES.map(v => (
                <div className="pc-input-row" key={v}>
                  <label>{v}</label>
                  {number(draft.vehicles[v].commission, n => setVehicle(v, 'commission', n), { max: 100, step: 1 })}
                  <span>%</span>
                </div>
              ))}
            </section>
          </div>

          {selected && (
            <div className="pc-alert info">
              <Pencil size={17} /> Editing {selected} base fare in the table below. Click Save Changes to apply.
              <button onClick={() => setSelected(null)}><X size={16} /></button>
            </div>
          )}

          <div className="pc-bottom">
            <section className="pc-panel">
              <h3><SlidersHorizontal /> Fare Configuration (All 6 Ride Services)</h3>
              <div className="pc-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Service</th>
                      {fields.map(([k, l]) => <th key={k}>{l}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {VEHICLES.map(v => (
                      <tr key={v} className={selected === v ? 'pc-highlight' : ''}>
                        <td><strong>{v}</strong></td>
                        {fields.map(([k]) => (
                          <td key={k}>{number(draft.vehicles[v][k], n => setVehicle(v, k, n), { label: `${v} ${k}` })}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="pc-panel">
              <h3><SlidersHorizontal /> Quick Configurations</h3>
              {toggle('Dynamic Pricing (Demand Based)', draft.other.dynamic, v => setOther('dynamic', v))}
              {toggle('Allow Scheduled Rides', draft.other.scheduled, v => setOther('scheduled', v))}
              {toggle('Allow Shared Rides', draft.other.shared, v => setOther('shared', v))}
              {toggle('Enable Parcel Service', draft.parcels.enabled, v => setParcelMeta('enabled', v))}
              <div className="pc-input-row"><label>Apply Taxes (GST)</label>{number(draft.other.gst, v => setOther('gst', v), { max: 100, step: 1 })}<span>%</span></div>
            </section>
          </div>
        </>
      )}

      {tab === 'Parcel Pricing' && (
        <div className="pc-parcel-layout">
          <section className="pc-panel">
            <h3><Package /> Parcel Weight Slab Rates (Below 10 kg Bike · 10–30 kg Auto)</h3>
            <p>Configure base fare, per-km distance charge, weight handling fee, free handover wait time, and commission for every parcel weight tier.</p>
            <div className="pc-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Weight Slab</th>
                    <th>Assigned Vehicle</th>
                    <th>Base Fare (₹)</th>
                    <th>Per km (₹)</th>
                    <th>Weight Fee (₹)</th>
                    <th>Min Fare (₹)</th>
                    <th>Free Wait (min)</th>
                    <th>Commission (%)</th>
                  </tr>
                </thead>
                <tbody>
                  {PARCEL_SLABS.map(slab => {
                    const s = draft.parcels.slabs[slab.key];
                    return (
                      <tr key={slab.key}>
                        <td><strong>{slab.label}</strong></td>
                        <td><span className="pc-vehicle-rule-tag">{slab.vehicle}</span></td>
                        <td>{number(s.base, n => setParcelSlab(slab.key, 'base', n), { step: 5 })}</td>
                        <td>{number(s.km, n => setParcelSlab(slab.key, 'km', n), { step: 0.5 })}</td>
                        <td>{number(s.weightFee, n => setParcelSlab(slab.key, 'weightFee', n), { step: 5 })}</td>
                        <td>{number(s.min, n => setParcelSlab(slab.key, 'min', n), { step: 5 })}</td>
                        <td>{number(s.freeWait, n => setParcelSlab(slab.key, 'freeWait', n), { step: 1 })}</td>
                        <td>{number(s.commission, n => setParcelSlab(slab.key, 'commission', n), { max: 100, step: 1 })}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <div className="pc-two">
            <section className="pc-panel">
              <h3><SlidersHorizontal /> Parcel Handling &amp; Waiting Rules</h3>
              <p>Global fees applied across Documentation, Food, Clothes, Electronics, and Others parcel bookings.</p>
              {toggle('Enable Parcel Delivery Service', draft.parcels.enabled, v => setParcelMeta('enabled', v))}
              <div className="pc-input-row"><label>Extra Waiting Charge (after free wait)</label>{number(draft.parcels.extraWaitPerMin, v => setParcelMeta('extraWaitPerMin', v), { step: 0.5 })}<span>₹/m</span></div>
              <div className="pc-input-row"><label>Bike Parcel Cancellation Fee</label>{number(draft.parcels.bikeCancelFee, v => setParcelMeta('bikeCancelFee', v), { step: 5 })}<span>₹</span></div>
              <div className="pc-input-row"><label>Auto Parcel Cancellation Fee</label>{number(draft.parcels.autoCancelFee, v => setParcelMeta('autoCancelFee', v), { step: 5 })}<span>₹</span></div>
              <div className="pc-input-row"><label>Fragile / Electronics Protection Fee</label>{number(draft.parcels.fragileFee, v => setParcelMeta('fragileFee', v), { step: 5 })}<span>₹</span></div>
            </section>

            <section className="pc-panel">
              <h3><Scale /> Live Parcel Fare Calculator</h3>
              <p>Preview customer fare, GST, commission &amp; captain payout instantly before saving.</p>
              <div className="pc-parcel-calc-controls">
                <label>
                  <span>Weight Slab</span>
                  <select value={previewSlab} onChange={e => setPreviewSlab(e.target.value)}>
                    {PARCEL_SLABS.map(s => <option key={s.key} value={s.key}>{s.label} — {s.vehicle}</option>)}
                  </select>
                </label>
                <label>
                  <span>Distance (km)</span>
                  <input type="number" min="1" max="50" value={previewKm} onChange={e => setPreviewKm(Number(e.target.value))} />
                </label>
              </div>
              {toggle('Add Fragile / Electronics Protection', previewFragile, setPreviewFragile)}

              <div className="pc-parcel-calc-box">
                <div><span>Vehicle Assignment</span><strong>{activeSlabInfo.rule}</strong></div>
                <div><span>Base + Distance ({distKm} km) + Weight</span><strong>{money(baseSubtotal)}</strong></div>
                <div><span>GST ({draft.other.gst}%)</span><strong>{money(gstAmount)}</strong></div>
                <div className="total"><span>Estimated Customer Fare</span><strong>{money(customerFare)}</strong></div>
                <div><span>Platform Commission ({activeSlabRate.commission}%)</span><strong>{money(platformComm)}</strong></div>
                <div><span>Captain Payout</span><strong>{money(captainPayout)}</strong></div>
              </div>
            </section>
          </div>
        </div>
      )}

      {tab === 'Night Pricing' && (
        <div className="pc-two pc-night-section">
          <section className="pc-panel">
            <h3><Clock3 /> Night Ride Pricing</h3>
            <p>Configure extra fare multipliers for rides that start within the night-time window.</p>
            {toggle('Enable Night Ride Pricing', draft.night.enabled, v => setNight('enabled', v))}
            <div className="pc-time-grid">
              <label>Night Starts<input type="time" value={draft.night.start} onChange={e => setNight('start', e.target.value)} /><small>Local city time</small></label>
              <label>Night Ends<input type="time" value={draft.night.end} onChange={e => setNight('end', e.target.value)} /><small>Next day when crossing midnight</small></label>
            </div>
            <div className="pc-night-times"><Clock3 size={17} /><span>Night window: <strong>{draft.night.start} – {draft.night.end}</strong> (local city time)</span></div>
            {VEHICLES.map(v => (
              <div className="pc-input-row" key={v}>
                <label>{v} Night Multiplier</label>
                {number(draft.night.multipliers[v], n => setNightVehicle(v, n), { min: 1, max: 3, step: 0.05, label: `${v} night multiplier` })}
                <span>×</span>
              </div>
            ))}
            {toggle('Combine Night and Surge Multipliers', draft.night.stackWithSurge, v => setNight('stackWithSurge', v))}
          </section>
          <section className="pc-panel">
            <h3><IndianRupee /> Night Fare Preview</h3>
            <p>Illustrative example using a ₹200 daytime fare, before taxes and discounts.</p>
            <div className="pc-night-preview">
              {VEHICLES.map(v => (
                <div key={v} className="pc-night-preview-row">
                  <div><strong>{v}</strong><small>Daytime ₹200</small></div>
                  <div><strong>{money(draft.night.enabled ? 200 * Number(draft.night.multipliers[v] || 1) : 200)}</strong><small>{draft.night.enabled ? `${draft.night.multipliers[v]}× night rate` : 'Night pricing disabled'}</small></div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === 'Surge Pricing' && (
        <div className="pc-two">
          <section className="pc-panel">
            <h3><Zap /> Surge Rules</h3>
            <p>Configure demand-based fare multipliers.</p>
            {toggle('Enable surge', draft.surge.enabled, v => setSurge('enabled', v))}
            {[['min', 'Minimum multiplier'], ['max', 'Maximum multiplier']].map(([k, l]) => (
              <div className="pc-input-row" key={k}><label>{l}</label>{number(draft.surge[k], n => setSurge(k, n), { min: 1, step: 0.1 })}<span>×</span></div>
            ))}
            {[['peak', 'Peak hours'], ['demand', 'High demand'], ['events', 'Special events']].map(([k, l]) => (
              <Fragment key={k}>{toggle(l, draft.surge[k], v => setSurge(k, v))}</Fragment>
            ))}
          </section>
          <section className="pc-panel">
            <h3><AlertCircle /> Pricing Safety</h3>
            <p>Preview how surge changes the base fare across all 6 ride services.</p>
            <div className="pc-table-wrap">
              <table>
                <thead><tr><th>Service</th><th>Normal Base</th><th>Max Surge Base</th></tr></thead>
                <tbody>
                  {VEHICLES.map(v => (
                    <tr key={v}>
                      <td>{v}</td>
                      <td>{money(draft.vehicles[v].base)}</td>
                      <td>{money(draft.surge.enabled ? draft.vehicles[v].base * draft.surge.max : draft.vehicles[v].base)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === 'Commission' && (
        <div className="pc-two">
          <section className="pc-panel">
            <h3><Coins /> Platform Commission (By Service)</h3>
            <p>Commission is deducted from eligible ride &amp; parcel earnings according to business rules.</p>
            {VEHICLES.map(v => (
              <div className="pc-input-row" key={v}>
                <label>{v} Commission</label>
                {number(draft.vehicles[v].commission, n => setVehicle(v, 'commission', n), { max: 100 })}
                <span>%</span>
              </div>
            ))}
            <div className="pc-input-row"><label>Parcel (Bike &lt; 10 kg)</label>{number(draft.parcels.slabs.u2.commission, n => setParcelSlab('u2', 'commission', n), { max: 100 })}<span>%</span></div>
            <div className="pc-input-row"><label>Parcel (Auto 10–30 kg)</label>{number(draft.parcels.slabs['10to30'].commission, n => setParcelSlab('10to30', 'commission', n), { max: 100 })}<span>%</span></div>
          </section>

          <section className="pc-panel">
            <h3><Trophy /> Driver Ranking Tier Commission Discounts</h3>
            <p>Reward top-ranked drivers (Platinum &amp; Gold) with lower platform commission automatically.</p>
            {Object.entries(draft.tierDiscounts).map(([tier, disc]) => (
              <div className="pc-input-row" key={tier}>
                <label>{tier} Tier Discount</label>
                {number(disc, n => setTierDiscount(tier, n), { max: 10, step: 0.5 })}
                <span>% off</span>
              </div>
            ))}
            <div className="pc-tier-preview-note">
              Example: On a <strong>{draft.vehicles.Bike.commission}%</strong> Bike ride, a <strong>Platinum</strong> captain pays{' '}
              <strong>{Math.max(0, Number(draft.vehicles.Bike.commission) - Number(draft.tierDiscounts.Platinum || 0))}%</strong> commission.
            </div>
          </section>
        </div>
      )}

      {tab === 'Rate Cards' && (
        <div className="pc-two">
          <section className="pc-panel">
            <h3><Tag /> Promotional Rate Cards</h3>
            <p>Configure promotional discounts for any of the 7 Passenger App services.</p>
            <div className="pc-form">
              <label>Card Name<input value={cardForm.name} onChange={e => setCardForm(p => ({ ...p, name: e.target.value }))} placeholder="Example: First Parcel 20% Off" /></label>
              <label>Service<select value={cardForm.vehicle} onChange={e => setCardForm(p => ({ ...p, vehicle: e.target.value }))}>{[...VEHICLES, 'Parcel'].map(v => <option key={v}>{v}</option>)}</select></label>
              <label>Discount (%)<input type="number" min="1" max="100" value={cardForm.discount} onChange={e => setCardForm(p => ({ ...p, discount: Number(e.target.value) }))} /></label>
              <label>Valid Until<input type="date" value={cardForm.validUntil} onChange={e => setCardForm(p => ({ ...p, validUntil: e.target.value }))} /></label>
              <button className="pc-primary" onClick={addCard}><Plus size={16} /> Add Rate Card</button>
            </div>
          </section>
          <section className="pc-panel">
            <h3><Tag /> Configured Rate Cards ({draft.rateCards.length})</h3>
            {draft.rateCards.length === 0 ? <p>No promotional rate cards configured yet.</p> : draft.rateCards.map(card => (
              <div className="pc-rate-card" key={card.id}>
                <div><strong>{card.name}</strong><small>{card.vehicle} · {card.discount}% off · {card.validUntil || 'No expiry'}</small></div>
                <button onClick={() => setDraft(p => ({ ...p, rateCards: p.rateCards.map(c => (c.id === card.id ? { ...c, active: !c.active } : c)) }))}>{card.active ? 'Active' : 'Inactive'}</button>
                <button title="Delete rate card" onClick={() => setDraft(p => ({ ...p, rateCards: p.rateCards.filter(c => c.id !== card.id) }))}><Trash2 size={16} /></button>
              </div>
            ))}
          </section>
        </div>
      )}

      {tab === 'City-wise Pricing' && (
        <div className="pc-panel">
          <div className="pc-city-header">
            <div><h3><MapPin /> City-wise Pricing</h3><p>Override fares for a specific city. Other cities retain their own rates.</p></div>
            <label>Selected City<select value={draft.city} onChange={e => setDraft(p => ({ ...p, city: e.target.value }))}>{CITIES.map(c => <option key={c}>{c}</option>)}</select></label>
          </div>
          <div className="pc-table-wrap">
            <table>
              <thead><tr><th>Service</th>{fields.map(([k, l]) => <th key={k}>{l}</th>)}</tr></thead>
              <tbody>
                {VEHICLES.map(v => (
                  <tr key={v}>
                    <td><strong>{v}</strong></td>
                    {fields.map(([k]) => <td key={k}>{number(currentRates[v][k], n => setCityVehicle(v, k, n), { label: `${draft.city} ${v} ${k}` })}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button className="pc-secondary" onClick={() => setDraft(p => ({ ...p, cityRates: { ...p.cityRates, [p.city]: {} } }))}>
            <RotateCcw size={15} /> Restore this city's default fares
          </button>
        </div>
      )}

      {tab === 'Other Configurations' && (
        <div className="pc-two">
          <section className="pc-panel">
            <h3><SlidersHorizontal /> Service Settings</h3>
            {toggle('Dynamic Pricing (Demand Based)', draft.other.dynamic, v => setOther('dynamic', v))}
            {toggle('Allow Scheduled Rides', draft.other.scheduled, v => setOther('scheduled', v))}
            {toggle('Allow Shared Rides', draft.other.shared, v => setOther('shared', v))}
            {toggle('Enable Parcel Delivery', draft.parcels.enabled, v => setParcelMeta('enabled', v))}
            <div className="pc-input-row"><label>Tax Rate (GST)</label>{number(draft.other.gst, n => setOther('gst', n), { max: 100 })}<span>%</span></div>
          </section>
          <section className="pc-panel">
            <h3><History /> Recent Configuration History</h3>
            {draft.history.length === 0 ? <p>No saved configuration changes yet.</p> : draft.history.slice(0, 8).map(h => (
              <div className="pc-history" key={h.id}><Clock3 size={16} /><div><strong>{h.action}</strong><small>{h.details} · {h.at} · {h.actor}</small></div></div>
            ))}
          </section>
        </div>
      )}

      <footer className="pc-footer">
        <span>{dirty ? '● Unsaved configuration changes' : '✓ All changes saved locally'}</span>
        <div>
          <button className="pc-secondary" onClick={reset} disabled={!dirty}><RotateCcw size={17} /> Reset</button>
          <button className="pc-primary" onClick={save} disabled={!dirty}><Save size={17} /> Save Changes</button>
        </div>
      </footer>
      <p className="pc-footnote">Frontend demo: settings are saved in this browser only. Production pricing is served by your Java Spring Boot Pricing API with audit versioning.</p>
    </div>
  );
}

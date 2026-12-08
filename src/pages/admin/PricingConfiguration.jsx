// src/pages/admin/PricingConfiguration.jsx
import { useState } from 'react';
import {
  VEHICLES,
  DEFAULT_PRICING,
  getPricing,
  savePricing,
  resetPricing,
  estimateFare
} from '../../config/pricing';

const FIELDS = [
  { key: 'baseFare',    label: 'Base fare',    unit: '₹' },
  { key: 'perKm',       label: 'Per kilometre', unit: '₹ / km' },
  { key: 'perMinute',   label: 'Per minute',   unit: '₹ / min' },
  { key: 'minimumFare', label: 'Minimum fare', unit: '₹' }
];

const money = (n) => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

// The form keeps what the person types as text, and turns it into numbers when saving
function toDraft(pricing) {
  const vehicles = {};
  VEHICLES.forEach((v) => {
    vehicles[v] = {};
    FIELDS.forEach((f) => { vehicles[v][f.key] = String(pricing.vehicles[v][f.key]); });
  });
  return { commission: String(pricing.commission), vehicles };
}

function toPricing(draft, previous) {
  const vehicles = {};
  VEHICLES.forEach((v) => {
    vehicles[v] = {};
    FIELDS.forEach((f) => { vehicles[v][f.key] = Number(draft.vehicles[v][f.key]); });
  });
  return { ...previous, commission: Number(draft.commission), vehicles };
}

function validate(draft) {
  const commission = Number(draft.commission);
  if (draft.commission.trim() === '' || !Number.isFinite(commission) || commission < 0 || commission > 100) {
    return 'Commission must be a number from 0 to 100.';
  }

  for (const v of VEHICLES) {
    for (const f of FIELDS) {
      const raw = draft.vehicles[v][f.key];
      const n = Number(raw);
      if (String(raw).trim() === '' || !Number.isFinite(n) || n < 0) {
        return `${v}: ${f.label.toLowerCase()} must be a number, zero or more.`;
      }
    }
  }
  return '';
}

export default function PricingConfiguration({ currentUser }) {
  const [saved, setSaved] = useState(getPricing);
  const [draft, setDraft] = useState(() => toDraft(getPricing()));
  const [notice, setNotice] = useState(null);
  const [calc, setCalc] = useState({ vehicle: 'Auto', km: '8', minutes: '20' });

  const dirty = JSON.stringify(draft) !== JSON.stringify(toDraft(saved));

  function setVehicleField(vehicle, key, value) {
    setDraft((d) => ({ ...d, vehicles: { ...d.vehicles, [vehicle]: { ...d.vehicles[vehicle], [key]: value } } }));
    setNotice(null);
  }

  function handleSave() {
    const problem = validate(draft);
    if (problem) return setNotice({ type: 'error', text: problem });

    const next = {
      ...toPricing(draft, saved),
      updatedBy: currentUser?.name || 'Admin',
      updatedAt: new Date().toLocaleString()
    };
    savePricing(next);
    setSaved(next);
    setNotice({ type: 'ok', text: 'Pricing saved. Payments & Earnings now uses these values.' });
  }

  function handleDiscard() {
    setDraft(toDraft(saved));
    setNotice(null);
  }

  function handleDefaults() {
    if (!window.confirm('Put every fare back to the starting values?')) return;
    resetPricing();
    setSaved({ ...DEFAULT_PRICING });
    setDraft(toDraft(DEFAULT_PRICING));
    setNotice({ type: 'ok', text: 'Pricing reset to the starting values.' });
  }

  // Preview uses the values on screen, even before saving
  const calcOk = !validate(draft) && Number(calc.km) >= 0 && Number(calc.minutes) >= 0 && calc.km !== '' && calc.minutes !== '';
  const preview = calcOk
    ? estimateFare(toPricing(draft, saved), calc.vehicle, Number(calc.km), Number(calc.minutes))
    : null;

  return (
    <div className="drivers-page">

      <div className="welcome-row">
        <div>
          <h2>Pricing &amp; Configuration</h2>
          <p>Set fares for each vehicle and the commission YellaRide keeps.</p>
        </div>
        <div className="date-chip">
          {saved.updatedAt ? `Last saved by ${saved.updatedBy}, ${saved.updatedAt}` : 'Starting values (not saved yet)'}
        </div>
      </div>

      {notice && (
        <p className={`pm-notice ${notice.type}`} role="status">{notice.text}</p>
      )}

      {/* FARES PER VEHICLE */}
      <section className="pm-roles">
        {VEHICLES.map((vehicle) => (
          <div className="panel" key={vehicle}>
            <div className="pm-role-head">
              <h3>{vehicle}</h3>
            </div>

            <div className="pm-form" style={{ marginTop: 14, marginBottom: 0 }}>
              {FIELDS.map((f) => (
                <div className="pm-field" key={f.key}>
                  <label htmlFor={`${vehicle}-${f.key}`}>{f.label} ({f.unit})</label>
                  <input
                    id={`${vehicle}-${f.key}`}
                    className="pm-input"
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    value={draft.vehicles[vehicle][f.key]}
                    onChange={(e) => setVehicleField(vehicle, f.key, e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* COMMISSION */}
      <section className="panel" style={{ marginTop: 20 }}>
        <div className="panel-heading">
          <div>
            <h3>Platform commission</h3>
            <p>The share of every fare that YellaRide keeps. The driver gets the rest.</p>
          </div>

          <div className="pm-field" style={{ minWidth: 170 }}>
            <label htmlFor="commission">Commission (%)</label>
            <input
              id="commission"
              className="pm-input"
              type="number"
              min="0"
              max="100"
              step="any"
              inputMode="decimal"
              value={draft.commission}
              onChange={(e) => { setDraft((d) => ({ ...d, commission: e.target.value })); setNotice(null); }}
            />
          </div>
        </div>
      </section>

      {/* FARE CALCULATOR */}
      <section className="panel" style={{ marginTop: 20 }}>
        <div className="panel-heading">
          <div>
            <h3>Try a fare</h3>
            <p>See what a trip would cost with the values above, before you save</p>
          </div>
        </div>

        <div className="pm-form" style={{ marginTop: 16 }}>
          <div className="pm-field">
            <label htmlFor="calc-vehicle">Vehicle</label>
            <select id="calc-vehicle" className="pm-input" value={calc.vehicle}
              onChange={(e) => setCalc({ ...calc, vehicle: e.target.value })}>
              {VEHICLES.map((v) => <option key={v}>{v}</option>)}
            </select>
          </div>
          <div className="pm-field">
            <label htmlFor="calc-km">Distance (km)</label>
            <input id="calc-km" className="pm-input" type="number" min="0" step="any" value={calc.km}
              onChange={(e) => setCalc({ ...calc, km: e.target.value })} />
          </div>
          <div className="pm-field">
            <label htmlFor="calc-min">Time (minutes)</label>
            <input id="calc-min" className="pm-input" type="number" min="0" step="any" value={calc.minutes}
              onChange={(e) => setCalc({ ...calc, minutes: e.target.value })} />
          </div>
        </div>

        {preview ? (
          <div className="stats-grid driver-stats" style={{ marginBottom: 0 }}>
            <div className="stat-card kpi-teal">
              <span className="stat-title">Passenger pays</span>
              <h2>{money(preview.fare)}</h2>
              <span className="stat-note">{preview.minimumApplied ? 'Minimum fare applied' : 'Base + distance + time'}</span>
            </div>
            <div className="stat-card kpi-teal">
              <span className="stat-title">YellaRide keeps</span>
              <h2>{money(preview.commission)}</h2>
              <span className="stat-note">{draft.commission}% commission</span>
            </div>
            <div className="stat-card kpi-teal">
              <span className="stat-title">Driver earns</span>
              <h2>{money(preview.driver)}</h2>
              <span className="stat-note green-text">Before any payout fees</span>
            </div>
          </div>
        ) : (
          <p className="pm-empty">Fix the highlighted values above to see a fare.</p>
        )}
      </section>

      {/* SAVE BAR */}
      <div className="pm-savebar">
        <span>{dirty ? 'You have unsaved changes.' : 'All changes saved.'}</span>
        <div>
          <button className="driver-action" onClick={handleDefaults}>Reset to starting values</button>
          <button className="driver-action" disabled={!dirty} onClick={handleDiscard}>Discard changes</button>
          <button className="pm-primary" disabled={!dirty} onClick={handleSave}>Save pricing</button>
        </div>
      </div>
    </div>
  );
}

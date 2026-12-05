import { useState } from 'react';
import { VEHICLES, calcFare } from './store';

const FIELDS = {
  base: 'Base fare (₹)',
  km: 'Per km (₹)',
  min: 'Per minute (₹)',
  minFare: 'Minimum fare (₹)',
  wait: 'Waiting charge per min (₹)',
  cancel: 'Cancellation fee (₹)',
  night: 'Night surge (x)',
  nightStart: 'Night starts',
  nightEnd: 'Night ends',
  surge: 'Peak / rain surge (x)',
};

const isTime = (key) => key === 'nightStart' || key === 'nightEnd';

function RateForm({ saved, onPublish }) {
  const [draft, setDraft] = useState(saved);
  const [confirming, setConfirming] = useState(false);

  const numbers = Object.fromEntries(
    Object.entries(draft).map(([k, v]) => [k, isTime(k) ? v : Number(v)])
  );
  const changed = Object.keys(FIELDS).filter((k) => numbers[k] !== saved[k]);
  const valid =
    Object.entries(draft).every(([k, v]) => v !== '' && (isTime(k) || Number(v) >= 0)) &&
    numbers.night >= 1 && numbers.surge >= 1;

  const sample = { km: 5, mins: 15, waiting: 0, toll: 0 };
  const day = calcFare(numbers, { ...sample, time: numbers.nightEnd });
  const night = calcFare(numbers, { ...sample, time: numbers.nightStart });

  return (
    <>
      <div className="grid">
        {Object.entries(FIELDS).map(([k, label]) => (
          <label key={k}>
            {label}
            <input
              type={isTime(k) ? 'time' : 'number'}
              min="0"
              step="any"
              value={draft[k]}
              onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
            />
          </label>
        ))}
      </div>

      <div className="preview">
        Sample ride (5 km, 15 min): <b>Day ₹{day.fare.toFixed(2)}</b> · <b>Night ₹{night.fare.toFixed(2)}</b>
      </div>

      {!valid && <p className="error">Fill every field. Amounts cannot be negative and surge must be 1 or more.</p>}

      <div className="row end">
        <button disabled={!changed.length} onClick={() => setDraft(saved)}>Cancel</button>
        <button className="primary" disabled={!valid || !changed.length} onClick={() => setConfirming(true)}>
          Publish changes
        </button>
      </div>

      {confirming && (
        <div className="overlay">
          <div className="card modal" role="dialog" aria-modal="true">
            <h3>Confirm new rates</h3>
            <table>
              <thead><tr><th>Setting</th><th>Old</th><th>New</th></tr></thead>
              <tbody>
                {changed.map((k) => (
                  <tr key={k}><td>{FIELDS[k]}</td><td>{saved[k]}</td><td><b>{numbers[k]}</b></td></tr>
                ))}
              </tbody>
            </table>
            <div className="row end">
              <button onClick={() => setConfirming(false)}>Back</button>
              <button
                className="primary"
                onClick={() => {
                  setConfirming(false);
                  setDraft(numbers);
                  onPublish(numbers, changed.map((k) => `${FIELDS[k]}: ${saved[k]} → ${numbers[k]}`).join(', '));
                }}
              >
                Confirm & publish
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function RateCards({ data, save, city, setCity }) {
  const [vehicle, setVehicle] = useState('Auto');
  const current = data.cities[city];

  const publish = (rates, summary) =>
    save(
      { cities: { ...data.cities, [city]: { ...current, rates: { ...current.rates, [vehicle]: rates } } } },
      `${city} ${vehicle} rates updated (${summary})`
    );

  return (
    <div className="card">
      <div className="row between">
        <label>
          City
          <select value={city} onChange={(e) => setCity(e.target.value)}>
            {Object.keys(data.cities).map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <div className="row">
          {VEHICLES.map((v) => (
            <button key={v} className={vehicle === v ? 'primary' : ''} onClick={() => setVehicle(v)}>{v}</button>
          ))}
        </div>
      </div>
      <RateForm key={city + vehicle} saved={current.rates[vehicle]} onPublish={publish} />
    </div>
  );
}

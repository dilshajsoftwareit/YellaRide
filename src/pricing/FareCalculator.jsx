import { useState } from 'react';
import { VEHICLES, calcFare, today } from './store';

export default function FareCalculator({ data, city, setCity }) {
  const [form, setForm] = useState({ vehicle: 'Auto', km: 5, mins: 15, waiting: 0, toll: 0, time: '14:00', code: '' });
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const { rates, plan } = data.cities[city];
  const code = form.code.trim().toUpperCase();
  const promo = data.promos.find(
    (p) => p.code === code && p.active && p.expiry >= today() && (p.city === 'All' || p.city === city)
  );
  const trip = {
    time: form.time,
    km: Math.max(0, Number(form.km)),
    mins: Math.max(0, Number(form.mins)),
    waiting: Math.max(0, Number(form.waiting)),
    toll: Math.max(0, Number(form.toll)),
  };
  const result = calcFare(rates[form.vehicle], trip, promo);
  const commission = plan.model === 'commission' ? (result.fare * plan.value) / 100 : 0;
  const money = (n) => `₹${n.toFixed(2)}`;

  return (
    <div className="card">
      <div className="grid">
        <label>City
          <select value={city} onChange={(e) => setCity(e.target.value)}>
            {Object.keys(data.cities).map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label>Vehicle
          <select value={form.vehicle} onChange={set('vehicle')}>
            {VEHICLES.map((v) => <option key={v}>{v}</option>)}
          </select>
        </label>
        <label>Distance (km)<input type="number" min="0" value={form.km} onChange={set('km')} /></label>
        <label>Duration (min)<input type="number" min="0" value={form.mins} onChange={set('mins')} /></label>
        <label>Waiting (min)<input type="number" min="0" value={form.waiting} onChange={set('waiting')} /></label>
        <label>Toll (₹)<input type="number" min="0" value={form.toll} onChange={set('toll')} /></label>
        <label>Ride time<input type="time" value={form.time} onChange={set('time')} /></label>
        <label>Promo code<input value={form.code} onChange={set('code')} /></label>
      </div>
      {code && !promo && <p className="error">This code is not valid for this city.</p>}

      <table>
        <tbody>
          <tr><td>Ride fare (surge {result.multiplier}x)</td><td>{money(result.fare)}</td></tr>
          <tr><td>Promo discount</td><td>- {money(result.discount)}</td></tr>
          <tr><td>Toll</td><td>{money(trip.toll)}</td></tr>
          <tr><td><b>Passenger pays</b></td><td><b>{money(result.total)}</b></td></tr>
          <tr><td>Platform commission</td><td>{money(commission)}</td></tr>
          <tr><td><b>Driver earns</b></td><td><b>{money(result.fare - commission + trip.toll)}</b></td></tr>
        </tbody>
      </table>
      {plan.model === 'pass' && <p className="muted">Driver pays a ₹{plan.value} daily pass separately.</p>}
    </div>
  );
}

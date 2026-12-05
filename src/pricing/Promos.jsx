import { useState } from 'react';
import { today } from './store';

const empty = { code: '', percent: '', max: '', city: 'All', expiry: '', limit: 1 };

export default function Promos({ data, save }) {
  const [form, setForm] = useState(empty);
  const [error, setError] = useState('');
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const add = (event) => {
    event.preventDefault();
    const code = form.code.trim().toUpperCase();
    if (!code) return setError('Enter a code');
    if (data.promos.some((p) => p.code === code)) return setError('This code already exists');
    const promo = { ...form, code, percent: Number(form.percent), max: Number(form.max), limit: Number(form.limit), active: true };
    save({ promos: [promo, ...data.promos] }, `Created promo ${code}`);
    setForm(empty);
    setError('');
  };

  const toggle = (promo) =>
    save(
      { promos: data.promos.map((p) => (p.code === promo.code ? { ...p, active: !p.active } : p)) },
      `${promo.code} ${promo.active ? 'deactivated' : 'activated'}`
    );

  return (
    <div className="card">
      <form className="grid" onSubmit={add}>
        <label>Code<input required value={form.code} onChange={set('code')} /></label>
        <label>Discount %<input required type="number" min="1" max="100" value={form.percent} onChange={set('percent')} /></label>
        <label>Max discount (₹)<input required type="number" min="1" value={form.max} onChange={set('max')} /></label>
        <label>City
          <select value={form.city} onChange={set('city')}>
            <option>All</option>
            {Object.keys(data.cities).map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label>Valid till<input required type="date" min={today()} value={form.expiry} onChange={set('expiry')} /></label>
        <label>Uses per passenger<input required type="number" min="1" value={form.limit} onChange={set('limit')} /></label>
        <button className="primary">+ Create promo</button>
      </form>
      {error && <p className="error">{error}</p>}

      <div className="scroll">
        <table>
          <thead><tr><th>Code</th><th>Discount</th><th>City</th><th>Valid till</th><th>Uses</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {data.promos.map((p) => {
              const status = p.expiry < today() ? 'Expired' : p.active ? 'Active' : 'Inactive';
              return (
                <tr key={p.code}>
                  <td><b>{p.code}</b></td>
                  <td>{p.percent}% up to ₹{p.max}</td>
                  <td>{p.city}</td>
                  <td>{p.expiry}</td>
                  <td>{p.limit}</td>
                  <td><span className={`badge ${status}`}>{status}</span></td>
                  <td>
                    <button disabled={status === 'Expired'} onClick={() => toggle(p)}>
                      {p.active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

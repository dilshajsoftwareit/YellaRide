import { useState } from 'react';

const empty = { name: '', type: 'Driver incentive', target: '', reward: '' };

export default function Incentives({ data, save }) {
  const [form, setForm] = useState(empty);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const add = (event) => {
    event.preventDefault();
    const item = { ...form, name: form.name.trim(), reward: Number(form.reward), active: true };
    if (!item.name || data.incentives.some((i) => i.name === item.name)) {
      window.alert('Enter a new, unique name');
      return;
    }
    save({ incentives: [item, ...data.incentives] }, `Created ${item.type.toLowerCase()}: ${item.name}`);
    setForm(empty);
  };

  const toggle = (item) =>
    save(
      { incentives: data.incentives.map((i) => (i.name === item.name ? { ...i, active: !i.active } : i)) },
      `${item.name} ${item.active ? 'paused' : 'activated'}`
    );

  return (
    <div className="card">
      <form className="grid" onSubmit={add}>
        <label>Name<input required value={form.name} onChange={set('name')} /></label>
        <label>Type
          <select value={form.type} onChange={set('type')}>
            <option>Driver incentive</option>
            <option>Referral bonus</option>
          </select>
        </label>
        <label>Target<input required placeholder="e.g. 15 rides in a day" value={form.target} onChange={set('target')} /></label>
        <label>Reward (₹)<input required type="number" min="1" value={form.reward} onChange={set('reward')} /></label>
        <button className="primary">+ Create</button>
      </form>

      <div className="scroll">
        <table>
          <thead><tr><th>Name</th><th>Type</th><th>Target</th><th>Reward</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {data.incentives.map((i) => (
              <tr key={i.name}>
                <td><b>{i.name}</b></td>
                <td>{i.type}</td>
                <td>{i.target}</td>
                <td>₹{i.reward}</td>
                <td><span className={`badge ${i.active ? 'Active' : 'Inactive'}`}>{i.active ? 'Active' : 'Paused'}</span></td>
                <td><button onClick={() => toggle(i)}>{i.active ? 'Pause' : 'Activate'}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

import { useState } from 'react';

const describe = (plan) => (plan.model === 'pass' ? `₹${plan.value}/day pass` : `${plan.value}% commission`);

function PlanRow({ city, plan, onSave }) {
  const [draft, setDraft] = useState(plan);
  const value = Number(draft.value);
  const changed = draft.model !== plan.model || value !== plan.value;
  const valid = draft.value !== '' && value >= 0 && (draft.model === 'pass' || value <= 100);

  return (
    <tr>
      <td><b>{city}</b></td>
      <td>{describe(plan)}</td>
      <td>
        <select
          value={draft.model}
          onChange={(e) => setDraft({ model: e.target.value, value: e.target.value === 'pass' ? 29 : 15 })}
        >
          <option value="pass">Daily pass (0% commission)</option>
          <option value="commission">Commission</option>
        </select>
      </td>
      <td>
        <input type="number" min="0" value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value })} />
        {draft.model === 'pass' ? ' ₹/day' : ' %'}
      </td>
      <td>
        <button
          className="primary"
          disabled={!changed || !valid}
          onClick={() => {
            const next = { model: draft.model, value };
            if (window.confirm(`Change ${city} to ${describe(next)}?`)) onSave(next);
          }}
        >
          Save
        </button>
      </td>
    </tr>
  );
}

export default function CommissionPasses({ data, save }) {
  return (
    <div className="card scroll">
      <table>
        <thead><tr><th>City</th><th>Current plan</th><th>New model</th><th>Value</th><th>Action</th></tr></thead>
        <tbody>
          {Object.entries(data.cities).map(([city, config]) => (
            <PlanRow
              key={city}
              city={city}
              plan={config.plan}
              onSave={(plan) =>
                save(
                  { cities: { ...data.cities, [city]: { ...config, plan } } },
                  `${city} plan: ${describe(config.plan)} → ${describe(plan)}`
                )
              }
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

import { useEffect, useState } from 'react';
import RateCards from './RateCards';
import CommissionPasses from './CommissionPasses';
import Promos from './Promos';
import Incentives from './Incentives';
import FareCalculator from './FareCalculator';
import History from './History';
import { KEY, load, newCity } from './store';
import { logAction } from '../config/audit';
import './pricing.css';

const TABS = ['Rate Cards', 'Commission & Passes', 'Promos', 'Incentives', 'Fare Calculator', 'History'];

export default function PricingPage({ currentUser }) {
  const [data, setData] = useState(load);
  const [tab, setTab] = useState(TABS[0]);
  const [city, setCity] = useState(() => Object.keys(load().cities)[0]);
  const [cityName, setCityName] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch (error) {
      console.error('Could not save pricing:', error);
    }
  }, [data]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(''), 2500);
    return () => clearTimeout(timer);
  }, [toast]);

  // Every change goes through here, so it is saved and logged
  const save = (changes, message) => {
    const entry = { message, by: currentUser?.name || 'Admin', at: new Date().toLocaleString('en-IN') };
    setData((previous) => ({ ...previous, ...changes, history: [entry, ...previous.history].slice(0, 100) }));
    logAction(currentUser, message, 'Pricing');
    setToast(message);
  };

  const addCity = (event) => {
    event.preventDefault();
    const name = cityName.trim();
    if (!name) return;
    if (Object.keys(data.cities).some((c) => c.toLowerCase() === name.toLowerCase())) {
      setToast('City already exists');
      return;
    }
    save({ cities: { ...data.cities, [name]: newCity() } }, `Added city ${name}`);
    setCity(name);
    setCityName('');
  };

  const stats = [
    ['Cities', Object.keys(data.cities).length],
    ['Active promos', data.promos.filter((p) => p.active).length],
    ['Active incentives', data.incentives.filter((i) => i.active).length],
    ['Changes logged', data.history.length],
  ];

  const props = { data, save, city, setCity };

  return (
    <div className="pricing">
      <div className="head">
        <div>
          <h2>Pricing & Configuration</h2>
          <p className="muted">Manage fares, driver plans and offers for each city</p>
        </div>
        <form className="row" onSubmit={addCity}>
          <input placeholder="New city name" value={cityName} onChange={(e) => setCityName(e.target.value)} />
          <button className="primary">+ Add city</button>
        </form>
      </div>

      <div className="stats">
        {stats.map(([label, value]) => (
          <div className={`card kpi-${({Cities: "blue", "Active promos": "purple", "Active incentives": "green", "Changes logged": "teal"})[label]}`} key={label}>
            <span className="muted">{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      <div className="tabs">
        {TABS.map((name) => (
          <button key={name} className={tab === name ? 'primary' : ''} onClick={() => setTab(name)}>{name}</button>
        ))}
      </div>

      {tab === 'Rate Cards' && <RateCards {...props} />}
      {tab === 'Commission & Passes' && <CommissionPasses {...props} />}
      {tab === 'Promos' && <Promos {...props} />}
      {tab === 'Incentives' && <Incentives {...props} />}
      {tab === 'Fare Calculator' && <FareCalculator {...props} />}
      {tab === 'History' && <History {...props} />}

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

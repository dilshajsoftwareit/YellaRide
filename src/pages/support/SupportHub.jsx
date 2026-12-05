import { useState } from 'react';
import SupportComplaints from './SupportComplaints';
import CallCenter from './CallCenter';
import { resetDemoData } from '../../config/demoReset';
import './support.css';

// Support workspace: written tickets (chat, app, email) and the call centre in one place.
export default function SupportHub({ passengers, drivers, rideRecords, user }) {
  const [tab, setTab] = useState('Tickets');
  return (
    <div className="support-hub">
      <div className="support-tabs">
        {['Tickets', 'Call Center'].map(name => (
          <button key={name} type="button" className={tab === name ? 'active' : ''} onClick={() => setTab(name)}>
            {name === 'Call Center' ? '📞 Call Center' : '🎫 Tickets'}
          </button>
        ))}
        <button type="button" className="support-reset" onClick={() => { if (window.confirm('Reset all demo tickets and calls?')) resetDemoData(); }}>
          Reset demo data
        </button>
      </div>
      {tab === 'Tickets'
        ? <SupportComplaints user={user} />
        : <CallCenter passengers={passengers} drivers={drivers} rideRecords={rideRecords} user={user} onOpenTickets={() => setTab('Tickets')} />}
    </div>
  );
}

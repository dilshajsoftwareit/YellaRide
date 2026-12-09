import { useState } from 'react';
import { Search } from 'lucide-react';
import MaskedValue from './MaskedValue';
import ReasonDialog from './ReasonDialog';
import { logAction } from '../../config/audit';

export default function PassengersPage({ passengers, setPassengers, rideRecords = [], currentUser }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [selectedPassenger, setSelectedPassenger] = useState(null);
  const [suspending, setSuspending] = useState(null);
  const [notice, setNotice] = useState(null);

  const passengerWallets = {
    'Rahul Sharma': 1250,
    'Priya Reddy': 850,
    'Arun Kumar': 2400,
    'Sneha Rao': 1750,
    'Anjali Sharma': 3200,
    'Karthik Reddy': 1100,
    'Divya Nair': 950,
    'Vikram Singh': 2850,
    'Meena Kumari': 750,
    'Rohit Varma': 1350
  };

  const getWalletBalance = (name) =>
    passengerWallets[name] ?? null;

  const formatWallet = (amount) =>
    amount == null
      ? 'Not available'
      : `₹${amount.toLocaleString('en-IN')}`;


  const logReveal = (passenger, what) =>
    logAction(currentUser, `Viewed ${what} of ${passenger.name} (${passenger.id})`, 'Privacy');

  const liveRideWarning = (passenger) => {
    const live = rideRecords.filter((r) => r.passenger === passenger.name && r.status === 'Ongoing');
    return live.length ? `Warning: ${live.map((r) => r.id).join(', ')} is ongoing. ` : '';
  };

  const active = passengers.filter((p) => p.status === 'Active').length;
  const suspended = passengers.filter((p) => p.status === 'Suspended').length;
  const newPassengers = passengers.filter((p) => p.status === 'New').length;

  const filteredPassengers = passengers.filter((passenger) => {
    const value = search.toLowerCase();
    const matchesSearch =
      passenger.name.toLowerCase().includes(value) ||
      passenger.id.toLowerCase().includes(value) ||
      passenger.phone.includes(value) ||
      passenger.email.toLowerCase().includes(value);
    return matchesSearch && (filter === 'All' || passenger.status === filter);
  });

  function updateStatus(passenger, newStatus, reason = '') {
    setPassengers((previous) =>
      previous.map((item) => (item.id === passenger.id ? { ...item, status: newStatus } : item))
    );
    setSelectedPassenger((previous) =>
      previous?.id === passenger.id ? { ...previous, status: newStatus } : previous
    );
    logAction(
      currentUser,
      `Passenger ${newStatus.toLowerCase()}: ${passenger.name} (${passenger.id})${reason ? ` — ${reason}` : ''}`,
      'Passengers'
    );
    setNotice({ type: 'ok', text: `${passenger.name} is now ${newStatus}.` });
  }

  return (
    <div className="drivers-page">
      <div className="welcome-row">
        <div>
          <h2>Passenger Management</h2>
          <p>Manage and monitor all registered passengers.</p>
        </div>
        <div className="date-chip">Passenger Operations</div>
      </div>

      {notice && (
        <div className={`pm-notice ${notice.type}`} role="status">
          <span>{notice.text}</span>
          <button className="pm-dismiss" onClick={() => setNotice(null)} aria-label="Dismiss">×</button>
        </div>
      )}

      <div className="stats-grid driver-stats">
        <div className="stat-card kpi-blue">
          <span className="stat-title">Total Passengers</span>
          <h2>{passengers.length}</h2>
          <span className="stat-note">Registered accounts</span>
        </div>
        <div className="stat-card kpi-green">
          <span className="stat-title">Active Passengers</span>
          <h2>{active}</h2>
          <span className="stat-note green-text">Active accounts</span>
        </div>
        <div className="stat-card kpi-blue">
          <span className="stat-title">New Registrations</span>
          <h2>{newPassengers}</h2>
          <span className="stat-note blue-text">New accounts</span>
        </div>
        <div className="stat-card kpi-red">
          <span className="stat-title">Suspended Passengers</span>
          <h2>{suspended}</h2>
          <span className="stat-note red-text">Restricted accounts</span>
        </div>
      </div>

      <section className="panel drivers-panel">
        <div className="panel-heading drivers-heading">
          <div>
            <h3>All Passengers</h3>
            <p>Phone numbers and emails are hidden until you press the eye button</p>
          </div>
        </div>

        <div className="driver-toolbar">
          <div className="search-box driver-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search by name, ID, phone or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select className="chart-select" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="All">All Passengers</option>
            <option value="Active">Active</option>
            <option value="New">New</option>
            <option value="Suspended">Suspended</option>
          </select>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Passenger ID</th>
                <th>Name</th>
                <th>Phone</th>
                <th>Email</th>
               <th>Total Rides</th>
<th>Wallet Balance</th>
<th>Joined Date</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredPassengers.map((passenger) => (
                <tr key={passenger.id}>
                  <td className="ride-id">{passenger.id}</td>
                  <td><strong>{passenger.name}</strong></td>
                  <td><MaskedValue value={passenger.phone} onReveal={() => logReveal(passenger, 'phone number')} /></td>
                  <td><MaskedValue value={passenger.email} type="email" onReveal={() => logReveal(passenger, 'email')} /></td>
                  <td>{passenger.rides}</td>
<td className="yr-passenger-wallet-value">
  {formatWallet(getWalletBalance(passenger.name))}
</td>
<td>{passenger.joined}</td>
                  <td>
                    <span className={`status-badge ${passenger.status.toLowerCase()}`}>{passenger.status}</span>
                  </td>
                  <td>
                    <div className="passenger-actions">
                      <button className="driver-action view-action" onClick={() => setSelectedPassenger(passenger)}>
                        View
                      </button>

                      {passenger.status !== 'Suspended' ? (
                        <button className="driver-action block-action" onClick={() => setSuspending(passenger)}>
                          Suspend
                        </button>
                      ) : (
                        <button
                          className="driver-action unblock-action"
                          onClick={() => updateStatus(passenger, 'Active')}
                        >
                          Reactivate
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}

              {filteredPassengers.length === 0 && (
                <tr>
                  <td colSpan="9" className="empty-drivers">No passengers found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="driver-table-footer">
          Showing {filteredPassengers.length} of {passengers.length} passengers
        </div>
      </section>

      {suspending && (
        <ReasonDialog
          title={`Suspend ${suspending.name}?`}
          description={`${liveRideWarning(suspending)}The passenger will not be able to book rides. The reason is saved in the activity log.`}
          confirmLabel="Suspend passenger"
          onCancel={() => setSuspending(null)}
          onConfirm={(reason) => {
            updateStatus(suspending, 'Suspended', reason);
            setSuspending(null);
          }}
        />
      )}

      {selectedPassenger && (
        <div className="driver-profile-overlay">
          <div className="driver-profile-modal">
            <div className="driver-profile-header">
              <div>
                <h2>Passenger Profile</h2>
                <p>Passenger ID: {selectedPassenger.id}</p>
              </div>
              <button className="driver-profile-close" onClick={() => setSelectedPassenger(null)}>×</button>
            </div>

            <div className="driver-profile-section">
              <h3>Personal Information</h3>
              <div className="driver-profile-grid">
                <div><label>Full Name</label><strong>{selectedPassenger.name}</strong></div>
                <div><label>Passenger ID</label><strong>{selectedPassenger.id}</strong></div>
                <div>
                  <label>Phone Number</label>
                  <strong><MaskedValue value={selectedPassenger.phone} onReveal={() => logReveal(selectedPassenger, 'phone number')} /></strong>
                </div>
                <div>
                  <label>Email Address</label>
                  <strong><MaskedValue value={selectedPassenger.email} type="email" onReveal={() => logReveal(selectedPassenger, 'email')} /></strong>
                </div>
                <div><label>Joined Date</label><strong>{selectedPassenger.joined}</strong></div>
                <div><label>Account Status</label><strong>{selectedPassenger.status}</strong></div>
              </div>
            </div>

            <div className="driver-profile-section">
              <h3>Ride Information</h3>
              <div className="driver-profile-grid">
                <div><label>Total Rides</label><strong>{selectedPassenger.rides ?? 0}</strong></div>
                <div>
                  <label>Completed Rides</label>
                  <strong>{selectedPassenger.completedRides ?? 'Not available'}</strong>
                </div>
                <div>
                  <label>Cancelled Rides</label>
                  <strong>{selectedPassenger.cancelledRides ?? 'Not available'}</strong>
                </div>
                <div>
                  <label>Total Amount Spent</label>
                  <strong>
                    {selectedPassenger.totalSpent != null ? `₹${selectedPassenger.totalSpent}` : 'Not available'}
                  </strong>
                </div>
              </div>
            </div>

<div className="driver-profile-section">
  <h3>Wallet & Account Information</h3>

  <div className="driver-profile-grid">
    <div>
      <label>Wallet Balance</label>
      <strong>
        {formatWallet(getWalletBalance(selectedPassenger.name))}
      </strong>
    </div>

    <div>
      <label>Account Status</label>
      <strong>{selectedPassenger.status}</strong>
    </div>

    <div>
      <label>Wallet Type</label>
      <strong>Passenger Wallet</strong>
    </div>

    <div>
      <label>Transaction History</label>
      <strong>See Wallet & Transactions</strong>
    </div>
  </div>

  <p className="yr-passenger-wallet-note">
    Demo wallet balance only. Payment integration pending.
  </p>
</div>


            <div className="driver-profile-section">
              <h3>Recent Ride History</h3>

              {Array.isArray(selectedPassenger.rideHistory) && selectedPassenger.rideHistory.length > 0 ? (
                <div className="table-wrapper">
                  <table>
                    <thead>
                      <tr><th>Ride ID</th><th>Date</th><th>Amount</th><th>Status</th></tr>
                    </thead>
                    <tbody>
                      {selectedPassenger.rideHistory.map((ride, index) => (
                        <tr key={ride.id || index}>
                          <td className="ride-id">{ride.id || 'N/A'}</td>
                          <td>{ride.date || 'N/A'}</td>
                          <td>{ride.amount != null ? `₹${ride.amount}` : 'N/A'}</td>
                          <td>{ride.status || 'N/A'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="passenger-history-empty">No ride history available.</p>
              )}
            </div>

            <div className="driver-profile-footer">
              <button className="driver-profile-close-button" onClick={() => setSelectedPassenger(null)}>
                Close Profile
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
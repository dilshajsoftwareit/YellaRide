import { useState } from 'react';
import { Search } from 'lucide-react';
import { getOverallStatus, getOnlineBlockers } from './kycData';
import { VEHICLE_TYPES, getVehicle, getVehicleDocuments, getVehicleStatus } from './vehicleData';
import MaskedValue from './MaskedValue';
import ReasonDialog from './ReasonDialog';
import { logAction } from '../../config/audit';

const badgeClass = (status) => {
  if (status === 'Verified' || status === 'Approved') return 'approved';
  if (status === 'Expired' || status === 'Rejected') return 'blocked';
  return 'pending';
};

const formatDate = (date) =>
  date
    ? new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : 'Not available';

export default function DriversPage({ drivers, setDrivers, kycRecords, rideRecords = [], currentUser }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [selectedDriver, setSelectedDriver] = useState(null);
  const [notice, setNotice] = useState(null);
  const [blocking, setBlocking] = useState(null);

  // Demo commission dues — matches Wallet & Transactions sample data
  const driverDues = {
    'Ravi Kumar': 450,
    'Kiran Rao': 250,
    'Suresh Babu': 600,
    'Mahesh Reddy': 300,
    'Prasad Kumar': 200,
    'Ramesh Naidu': 350,
    'Naveen Kumar': 400,
    'Satish Rao': 150,
    'Ajay Sharma': 300,
    'Venkat Rao': 250
  };

  const getDriverDues = (driver) =>
    driverDues[driver.name] ?? null;

  const formatDues = (amount) =>
    amount == null
      ? 'Not available'
      : `₹${amount.toLocaleString('en-IN')}`;

  const getAvailability = (driver) => {
    if (driver.status !== 'Approved') return 'Offline';

    const hasOngoingRide = rideRecords.some(
      (ride) =>
        ride.driver === driver.name &&
        ride.status === 'Ongoing'
    );

    return hasOngoingRide ? 'Busy' : 'Not reported';
  };

  const getReadiness = (driver) => {
    if (driver.status === 'Blocked') return 'Not Eligible';
    if (driver.status !== 'Approved') return 'Pending Approval';

    const kyc = kycRecords?.find(
      (record) =>
        record.driverId === driver.id ||
        record.driver === driver.name
    );

    if (!kyc || getOverallStatus(kyc) !== 'Verified') {
      return 'Pending KYC';
    }

    if (getOnlineBlockers(kyc).length > 0) {
      return 'Not Eligible';
    }

    return 'Ready';
  };


  const logReveal = (driver) =>
    logAction(currentUser, `Viewed phone number of ${driver.name} (${driver.id})`, 'Privacy');

  const liveRideWarning = (driver) => {
    const live = rideRecords.filter((r) => r.driver === driver.name && r.status === 'Ongoing');
    return live.length ? `Warning: ${live.map((r) => r.id).join(', ')} is ongoing. ` : '';
  };

  const approved = drivers.filter((d) => d.status === 'Approved').length;
  const pending = drivers.filter((d) => d.status === 'Pending').length;
  const blocked = drivers.filter((d) => d.status === 'Blocked').length;

  const filteredDrivers = drivers.filter((driver) => {
    const value = search.toLowerCase();
    const number = getVehicle(driver.name)?.number.toLowerCase() || '';
    const matchesSearch =
      driver.name.toLowerCase().includes(value) ||
      driver.id.toLowerCase().includes(value) ||
      driver.phone.includes(value) ||
      number.includes(value);
    return (
      matchesSearch &&
      (filter === 'All' || driver.status === filter) &&
      (typeFilter === 'All' || driver.vehicle === typeFilter)
    );
  });

  const getDriverKYC = (driver) =>
    kycRecords.find(
      (record) => record.driverId === driver.id || record.driver === driver.name
    ) || null;

  const getKycStatus = (driver) => {
    const record = getDriverKYC(driver);
    return record ? getOverallStatus(record) : 'Not Submitted';
  };

  function applyStatus(driver, newStatus, reason = '') {
    setDrivers((previous) =>
      previous.map((item) => (item.id === driver.id ? { ...item, status: newStatus } : item))
    );
    setSelectedDriver((previous) =>
      previous?.id === driver.id ? { ...previous, status: newStatus } : previous
    );
    logAction(
      currentUser,
      `Driver ${newStatus.toLowerCase()}: ${driver.name} (${driver.id})${reason ? ` — ${reason}` : ''}`,
      'Drivers'
    );
    setNotice({ type: 'ok', text: `${driver.name} is now ${newStatus}.` });
  }

  function approveDriver(driver) {
    const kycStatus = getKycStatus(driver);
    if (kycStatus !== 'Verified') {
      setNotice({
        type: 'error',
        text: `Cannot approve ${driver.name}. KYC status is ${kycStatus}. Complete KYC verification first.`
      });
      return;
    }
    // A verified driver can still have an expired document
    const blockers = getOnlineBlockers(getDriverKYC(driver));
    if (blockers.length > 0) {
      setNotice({ type: 'error', text: `Cannot approve ${driver.name}: ${blockers.join(', ')}.` });
      return;
    }
    applyStatus(driver, 'Approved');
  }

  const selectedDriverKYC = selectedDriver ? getDriverKYC(selectedDriver) : null;
  const selectedVehicle = selectedDriver ? getVehicle(selectedDriver.name) : null;
  const selectedVehicleDocs = getVehicleDocuments(selectedDriverKYC);
  const selectedVehicleStatus = getVehicleStatus(selectedDriverKYC);

  return (
    <div className="drivers-page">
      <div className="welcome-row">
        <div>
          <h2>Drivers Management</h2>
          <p>Manage, review and monitor all registered drivers.</p>
        </div>
        <div className="date-chip">Driver Operations</div>
      </div>

      {notice && (
        <div className={`pm-notice ${notice.type}`} role="status">
          <span>{notice.text}</span>
          <button className="pm-dismiss" onClick={() => setNotice(null)} aria-label="Dismiss">×</button>
        </div>
      )}

      <div className="stats-grid driver-stats">
        <div className="stat-card kpi-blue">
          <span className="stat-title">Total Drivers</span>
          <h2>{drivers.length}</h2>
          <span className="stat-note">Registered drivers</span>
        </div>
        <div className="stat-card kpi-green">
          <span className="stat-title">Approved Drivers</span>
          <h2>{approved}</h2>
          <span className="stat-note green-text">Approved accounts</span>
        </div>
        <div className="stat-card kpi-orange">
          <span className="stat-title">Pending Approvals</span>
          <h2>{pending}</h2>
          <span className="stat-note blue-text">Require verification</span>
        </div>
        <div className="stat-card kpi-red">
          <span className="stat-title">Blocked Drivers</span>
          <h2>{blocked}</h2>
          <span className="stat-note red-text">Restricted accounts</span>
        </div>
      </div>

      <section className="panel drivers-panel">
        <div className="panel-heading drivers-heading">
          <div>
            <h3>All Drivers</h3>
            <p>Phone numbers are hidden until you press the eye button</p>
          </div>
        </div>

        <div className="driver-toolbar">
          <div className="search-box driver-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search by name, ID, phone or vehicle number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select className="chart-select" aria-label="Vehicle type" value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="All">All Vehicles</option>
            {VEHICLE_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
          </select>

          <select className="chart-select" aria-label="Account status" value={filter}
            onChange={(e) => setFilter(e.target.value)}>
            <option value="All">All Drivers</option>
            <option value="Approved">Approved</option>
            <option value="Pending">Pending</option>
            <option value="Blocked">Blocked</option>
          </select>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Driver ID</th>
                <th>Driver Name</th>
                <th>Phone</th>
                <th>Vehicle</th>
                <th>Vehicle Number</th>
                <th>Total Rides</th>                
<th>Rating</th>
<th>Availability</th>
<th>Commission Dues</th>
<th>Readiness</th>
<th>Status</th>
<th>KYC Status</th>
<th>Action</th>

              </tr>
            </thead>
            <tbody>
              {filteredDrivers.map((driver) => {
                const kycStatus = getKycStatus(driver);
                const vehicle = getVehicle(driver.name);
                return (
                  <tr key={driver.id}>
                    <td className="ride-id">{driver.id}</td>
                    <td><strong>{driver.name}</strong></td>
                    <td><MaskedValue value={driver.phone} onReveal={() => logReveal(driver)} /></td>
                    <td>
                      <strong>{driver.vehicle}</strong>
                      {vehicle && (
                        <small style={{ display: 'block', color: '#64748b' }}>
                          {vehicle.brand} {vehicle.model}
                        </small>
                      )}
                    </td>
                    <td>{vehicle?.number || 'Not available'}</td>
                    <td>{driver.rides}</td>
                    <td>{driver.rating > 0 ? `★ ${driver.rating}` : 'Not rated'}</td>

<td>
  <strong className="yr-driver-info">
    {getAvailability(driver)}
  </strong>
</td>

<td>
  <strong className="yr-driver-info">
    {formatDues(getDriverDues(driver))}
  </strong>
</td>

<td>
  <span className={`yr-driver-readiness ${
    getReadiness(driver) === 'Ready'
      ? 'ready'
      : getReadiness(driver) === 'Not Eligible'
        ? 'not-eligible'
        : 'pending'
  }`}>
    {getReadiness(driver)}
  </span>
</td>

                    <td>
                      <span className={`status-badge ${driver.status.toLowerCase()}`}>{driver.status}</span>
                    </td>
                    <td>
                      <span className={`status-badge ${kycStatus.toLowerCase().replace(/\s+/g, '-')}`}>
                        {kycStatus}
                      </span>
                    </td>
                    <td>
                      <button className="driver-action" onClick={() => setSelectedDriver(driver)}>View</button>

                      {driver.status === 'Pending' && (
                        <button className="driver-action approve-action" onClick={() => approveDriver(driver)}>
                          Approve
                        </button>
                      )}
                      {driver.status === 'Approved' && (
                        <button className="driver-action block-action" onClick={() => setBlocking(driver)}>
                          Block
                        </button>
                      )}
                      {driver.status === 'Blocked' && (
                        <button className="driver-action unblock-action" onClick={() => approveDriver(driver)}>
                          Unblock
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}

              {filteredDrivers.length === 0 && (
                <tr>
                  <td colSpan="13" className="empty-drivers">No drivers found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="driver-table-footer">
          Showing {filteredDrivers.length} of {drivers.length} drivers
        </div>
      </section>

      {blocking && (
        <ReasonDialog
          title={`Block ${blocking.name}?`}
          description={`${liveRideWarning(blocking)}The driver will not be able to take rides. The reason is saved in the activity log.`}
          confirmLabel="Block driver"
          onCancel={() => setBlocking(null)}
          onConfirm={(reason) => {
            applyStatus(blocking, 'Blocked', reason);
            setBlocking(null);
          }}
        />
      )}

      {selectedDriver && (
        <div className="driver-profile-overlay">
          <div className="driver-profile-modal" style={{ maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="driver-profile-header">
              <div>
                <h2>Driver Profile</h2>
                <p>Driver ID: {selectedDriver.id}</p>
              </div>
              <button className="driver-profile-close" onClick={() => setSelectedDriver(null)}>×</button>
            </div>

            <div className="driver-profile-section">
              <h3>Personal Information</h3>
              <div className="driver-profile-grid">
                <div><label>Full Name</label><strong>{selectedDriver.name}</strong></div>
                <div><label>Phone Number</label><strong><MaskedValue value={selectedDriver.phone} onReveal={() => logReveal(selectedDriver)} /></strong></div>
                <div><label>Driver ID</label><strong>{selectedDriver.id}</strong></div>
                <div><label>Account Status</label><strong>{selectedDriver.status}</strong></div>
              </div>
            </div>

            <div className="driver-profile-section">
              <h3>
                Vehicle Information{' '}
                <span className={`status-badge ${badgeClass(selectedVehicleStatus)}`}>
                  {selectedVehicleStatus}
                </span>
              </h3>
              <div className="driver-profile-grid">
                <div><label>Vehicle Type</label><strong>{selectedDriver.vehicle}</strong></div>
                <div><label>Registration Number</label><strong>{selectedVehicle?.number || 'Not available'}</strong></div>
                {selectedVehicle && (
                  <>
                    <div><label>Brand and Model</label><strong>{selectedVehicle.brand} {selectedVehicle.model}</strong></div>
                    <div><label>Colour</label><strong>{selectedVehicle.color}</strong></div>
                    <div><label>Year</label><strong>{selectedVehicle.year}</strong></div>
                    <div><label>Fuel Type</label><strong>{selectedVehicle.fuel}</strong></div>
                    <div><label>Passenger Seats</label><strong>{selectedVehicle.seats}</strong></div>
                    {selectedVehicle.category && (
                      <div><label>Car Category</label><strong>{selectedVehicle.category}</strong></div>
                    )}
                  </>
                )}
              </div>
            </div>

            {selectedVehicleDocs.length > 0 && (
              <div className="driver-profile-section">
                <h3>Vehicle Documents</h3>
                <div className="driver-profile-grid">
                  {selectedVehicleDocs.map((doc) => (
                    <div key={doc.key}>
                      <label>{doc.name}</label>
                      <strong>{doc.status}</strong>
                      <small style={{ display: 'block', color: doc.expiryState ? '#b45309' : '#64748b' }}>
                        Valid till {formatDate(doc.expiry)}
                        {doc.expiryState && ` · ${doc.expiryState}`}
                      </small>
                    </div>
                  ))}
                </div>
              </div>
            )}

<div className="driver-profile-section">
  <h3>Availability, Wallet & Readiness</h3>

  <div className="driver-profile-grid">
    <div>
      <label>Current Availability</label>
      <strong>{getAvailability(selectedDriver)}</strong>
    </div>

    <div>
      <label>Commission Dues</label>
      <strong>{formatDues(getDriverDues(selectedDriver))}</strong>
    </div>

    <div>
      <label>Driver Readiness</label>
      <strong>{getReadiness(selectedDriver)}</strong>
    </div>

    <div>
      <label>Wallet Transactions</label>
      <strong>See Wallet & Transactions</strong>
    </div>
  </div>

  <p className="yr-driver-demo-note">
    Availability is inferred from demo rides and account status.
    Commission dues are sample values. Live driver status and
    wallet integration are pending.
  </p>
</div>


            <div className="driver-profile-section">
              <h3>Performance</h3>
              <div className="driver-profile-grid">
                <div><label>Total Rides</label><strong>{selectedDriver.rides}</strong></div>
                <div>
                  <label>Driver Rating</label>
                  <strong>{selectedDriver.rating > 0 ? `★ ${selectedDriver.rating}` : 'Not rated'}</strong>
                </div>
              </div>
            </div>

            <div className="driver-profile-section">
              <h3>KYC Documents</h3>
              <div className="driver-profile-grid">
                <div>
                  <label>Aadhaar</label>
                  <strong>
                    {selectedDriverKYC?.aadhaarStatus ||
                      (selectedDriverKYC?.aadhaar === 'Uploaded' ? 'Pending' : 'Not Uploaded')}
                  </strong>
                </div>
                <div>
                  <label>PAN</label>
                  <strong>
                    {selectedDriverKYC?.panStatus ||
                      (selectedDriverKYC?.pan === 'Uploaded' ? 'Pending' : 'Not Uploaded')}
                  </strong>
                </div>
                <div>
                  <label>Driving Licence</label>
                  <strong>
                    {selectedDriverKYC?.licenseStatus ||
                      (selectedDriverKYC?.license === 'Uploaded' ? 'Pending' : 'Not Uploaded')}
                  </strong>
                </div>
                <div>
                  <label>Overall KYC Status</label>
                  <strong>{getKycStatus(selectedDriver)}</strong>
                </div>
              </div>
            </div>

            <div className="driver-profile-footer">
              <button className="driver-profile-close-button" onClick={() => setSelectedDriver(null)}>
                Close Profile
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
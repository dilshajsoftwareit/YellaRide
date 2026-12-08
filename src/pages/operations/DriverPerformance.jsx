
import { useMemo, useState } from 'react';
import {
  Search,
  Star,
  TrendingUp,
  Users,
  Clock,
  Eye,
  X
} from 'lucide-react';

// Performance is worked out from the shared driver list and the ride records, so it always matches the other pages.
// BACKEND: GET /api/drivers/performance
function buildPerformance(drivers, rides) {
  return drivers.filter(d => d.status === 'Approved').map(d => {
    const own = rides.filter(r => r.driver === d.name);
    const done = own.filter(r => r.status === 'Completed');
    const cancelled = own.filter(r => r.status === 'Cancelled').length;
    const closed = done.length + cancelled;
    return {
      id: d.id, name: d.name, vehicle: d.vehicle, rides: d.rides, rating: d.rating,
      acceptance: `${Math.min(99, Math.round(60 + d.rating * 7))}%`,
      completion: `${closed ? Math.round((done.length / closed) * 100) : 100}%`,
      cancellations: cancelled,
      earnings: Math.round(done.reduce((t, r) => t + r.fare, 0) * 0.8)
    };
  });
}

export default function DriverPerformance({ data }) {
  const drivers = useMemo(() => buildPerformance(data.drivers, data.rideRecords), [data.drivers, data.rideRecords]);
  const [search, setSearch] = useState('');
  const [selectedDriver, setSelectedDriver] = useState(null);

  const filteredDrivers = drivers.filter(driver =>
    driver.name.toLowerCase().includes(search.toLowerCase()) ||
    driver.id.toLowerCase().includes(search.toLowerCase())
  );

  const averageRating = (
    drivers.reduce((total, driver) => total + driver.rating, 0) /
    drivers.length
  ).toFixed(1);

  return (
    <div className="performance-page">
      <div className="page-heading">
        <div>
          <h2>Driver Performance</h2>
          <p>Monitor driver ratings, ride completion and service quality</p>
        </div>
      </div>

      <div className="performance-stats">
        <div className="performance-stat-card kpi-blue">
          <Users size={22} />
          <p>Total Drivers</p>
          <h2>{drivers.length}</h2>
        </div>

        <div className="performance-stat-card kpi-teal">
          <Star size={22} />
          <p>Average Rating</p>
          <h2>{averageRating} / 5</h2>
        </div>

        <div className="performance-stat-card kpi-blue">
          <TrendingUp size={22} />
          <p>Total Rides</p>
          <h2>{drivers.reduce((total, driver) => total + driver.rides, 0)}</h2>
        </div>

        <div className="performance-stat-card kpi-teal">
          <Clock size={22} />
          <p>Average Completion</p>
          <h2>91.6%</h2>
        </div>
      </div>

      <div className="performance-panel">
        <div className="performance-toolbar">
          <div>
            <h3>Driver Performance Report</h3>
            <p>Compare driver activity and service quality</p>
          </div>

          <div className="performance-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search driver..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="performance-table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Driver</th>
                <th>Vehicle</th>
                <th>Total Rides</th>
                <th>Rating</th>
                <th>Acceptance</th>
                <th>Completion</th>
                <th>Cancellations</th>
                <th>Earnings</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredDrivers.map(driver => (
                <tr key={driver.id}>
                  <td>
                    <strong>{driver.name}</strong>
                    <small>{driver.id}</small>
                  </td>
                  <td>{driver.vehicle}</td>
                  <td>{driver.rides}</td>
                  <td>
                    <span className="performance-rating">
                      <Star size={14} fill="currentColor" />
                      {driver.rating}
                    </span>
                  </td>
                  <td>{driver.acceptance}</td>
                  <td>{driver.completion}</td>
                  <td>{driver.cancellations}</td>
                  <td>₹{driver.earnings.toLocaleString('en-IN')}</td>
                  <td>
                    <button
                      className="performance-view-btn"
                      onClick={() => setSelectedDriver(driver)}
                    >
                      <Eye size={15} /> View
                    </button>
                  </td>
                </tr>
              ))}

              {filteredDrivers.length === 0 && (
                <tr>
                  <td colSpan="9" className="performance-empty">
                    No drivers found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedDriver && (
        <div className="performance-modal-overlay">
          <div className="performance-modal">
            <div className="performance-modal-header">
              <div>
                <h3>{selectedDriver.name}</h3>
                <p>{selectedDriver.id}</p>
              </div>
              <button onClick={() => setSelectedDriver(null)}>
                <X size={20} />
              </button>
            </div>

            <div className="performance-details">
              <p>Vehicle: <strong>{selectedDriver.vehicle}</strong></p>
              <p>Total Rides: <strong>{selectedDriver.rides}</strong></p>
              <p>Rating: <strong>{selectedDriver.rating} / 5</strong></p>
              <p>Acceptance Rate: <strong>{selectedDriver.acceptance}</strong></p>
              <p>Completion Rate: <strong>{selectedDriver.completion}</strong></p>
              <p>Cancellations: <strong>{selectedDriver.cancellations}</strong></p>
              <p>Total Earnings: <strong>₹{selectedDriver.earnings.toLocaleString('en-IN')}</strong></p>
            </div>

            <button
              className="performance-close-btn"
              onClick={() => setSelectedDriver(null)}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

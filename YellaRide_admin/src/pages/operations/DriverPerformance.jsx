import './DriverPerformance.css';

import { useMemo, useState } from 'react';
import {
  Search,
  Star,
  TrendingUp,
  Users,
  Clock,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  Trophy,
  Award
} from 'lucide-react';
import { PersonCell, VehicleBadge } from './OpsShared';
import { normalizeVehicleName } from './opsMedia';
import { attachDriverRankings } from '../../utils/driverRanking';

// Performance is worked out from the shared driver list and the ride records, so it always matches the other pages.
// BACKEND: GET /api/drivers/performance
function buildPerformance(drivers, rides) {
  const base = drivers.filter(d => d.status === 'Approved').map(d => {
    const own = rides.filter(r => r.driver === d.name);
    const done = own.filter(r => r.status === 'Completed');
    const cancelled = own.filter(r => r.status === 'Cancelled').length;
    const closed = done.length + cancelled;
    const acceptanceRate = Math.min(99, Math.round(60 + d.rating * 7));
    const completionRate = closed ? Math.round((done.length / closed) * 100) : 100;
    return {
      id: d.id,
      name: d.name,
      vehicle: d.vehicle,
      rides: d.rides,
      rating: d.rating,
      acceptanceRate,
      completionRate,
      acceptance: `${acceptanceRate}%`,
      completion: `${completionRate}%`,
      cancellations: cancelled,
      kyc: 'Verified',
      status: 'Available',
      earnings: Math.round(done.reduce((t, r) => t + r.fare, 0) * 0.8)
    };
  });
  return attachDriverRankings(base).sort((a, b) => a.ranking.rank - b.ranking.rank);
}

export default function DriverPerformance({ data }) {
  const drivers = useMemo(() => buildPerformance(data.drivers, data.rideRecords), [data.drivers, data.rideRecords]);
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState('All Tiers');
  const [selectedDriver, setSelectedDriver] = useState(null);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 8;

  const filteredDrivers = drivers.filter(driver => {
    const q = search.toLowerCase();
    const matchesSearch =
      driver.name.toLowerCase().includes(q) ||
      driver.id.toLowerCase().includes(q) ||
      driver.ranking.tier.toLowerCase().includes(q);
    const matchesTier = tierFilter === 'All Tiers' || driver.ranking.tier === tierFilter;
    return matchesSearch && matchesTier;
  });

  const pageCount = Math.max(1, Math.ceil(filteredDrivers.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pagedDrivers = filteredDrivers.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const averageRating = drivers.length
    ? (drivers.reduce((total, driver) => total + driver.rating, 0) / drivers.length).toFixed(1)
    : '0.0';

  const topThree = drivers.slice(0, 3);

  return (
    <div className="performance-page">
      <div className="page-heading">
        <div>
          <h2>Driver Performance & Ranking</h2>
          <p>Monitor driver rankings, tiers, ratings, ride completion and service quality</p>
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
          <p>Platinum / Gold</p>
          <h2>{drivers.filter(d => ['Platinum', 'Gold'].includes(d.ranking.tier)).length}</h2>
        </div>
      </div>

      {topThree.length > 0 && (
        <div className="performance-podium-panel">
          <div className="performance-podium-head">
            <h3><Trophy size={17} /> Top Ranked Drivers</h3>
            <span>Ranked by Rating, Volume, Acceptance & Completion</span>
          </div>
          <div className="performance-podium-grid">
            {topThree.map(driver => (
              <button
                type="button"
                key={driver.id}
                className={`perf-podium-card perf-rank-${driver.ranking.rank}`}
                onClick={() => setSelectedDriver(driver)}
              >
                <div className="perf-podium-top">
                  <span className={`perf-rank-badge rank-top-${driver.ranking.rank}`}>
                    #{driver.ranking.rank}
                  </span>
                  <span className={`perf-tier-pill tier-${driver.ranking.tierSlug}`}>
                    <Award size={12} /> {driver.ranking.tier}
                  </span>
                  <strong>{driver.ranking.score} / 100</strong>
                </div>
                <PersonCell name={driver.name} subtitle={`${driver.id} · ${driver.rides} rides`} role="driver" />
                <div className="perf-podium-meta">
                  <span className="performance-rating">
                    <Star size={13} fill="currentColor" /> {driver.rating}
                  </span>
                  <span>{driver.acceptance} Accept</span>
                  <span>{driver.completion} Done</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="performance-panel">
        <div className="performance-toolbar">
          <div>
            <h3>Driver Ranking & Performance Report</h3>
            <p>Compare driver rank, tier score, activity and service quality</p>
          </div>

          <div className="performance-controls">
            <select
              className="performance-tier-select"
              value={tierFilter}
              onChange={e => { setTierFilter(e.target.value); setPage(1); }}
              aria-label="Filter by tier"
            >
              {['All Tiers', 'Platinum', 'Gold', 'Silver', 'Bronze'].map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>

            <div className="performance-search">
              <Search size={18} />
              <input
                type="text"
                placeholder="Search driver..."
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
          </div>
        </div>

        <div className="performance-table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Rank</th>
                <th>Driver</th>
                <th>Tier & Score</th>
                <th>Vehicle</th>
                <th>Total Rides</th>
                <th>Rating</th>
                <th>Acceptance</th>
                <th>Completion</th>
                <th>Earnings</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {pagedDrivers.map(driver => (
                <tr key={driver.id}>
                  <td>
                    <span className={`perf-rank-badge rank-top-${driver.ranking.rank <= 3 ? driver.ranking.rank : 'other'}`}>
                      #{driver.ranking.rank}
                    </span>
                  </td>
                  <td>
                    <PersonCell name={driver.name} subtitle={driver.id} role="driver" />
                  </td>
                  <td>
                    <div className="perf-tier-cell">
                      <span className={`perf-tier-pill tier-${driver.ranking.tierSlug}`}>
                        <Award size={12} /> {driver.ranking.tier}
                      </span>
                      <small>{driver.ranking.score} / 100</small>
                    </div>
                  </td>
                  <td><VehicleBadge type={driver.vehicle} /></td>
                  <td>{driver.rides}</td>
                  <td>
                    <span className="performance-rating">
                      <Star size={14} fill="currentColor" />
                      {driver.rating}
                    </span>
                  </td>
                  <td>{driver.acceptance}</td>
                  <td>{driver.completion}</td>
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
                  <td colSpan="10" className="performance-empty">
                    No drivers found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {filteredDrivers.length > 0 && (
          <div className="ops-pagination">
            <span>
              Showing <strong>{(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, filteredDrivers.length)}</strong> of <strong>{filteredDrivers.length}</strong> drivers
            </span>
            {pageCount > 1 && (
              <nav className="ops-pagination-nav" aria-label="Driver performance pages">
                <button type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)} aria-label="Previous">
                  <ChevronLeft size={16} />
                </button>
                {Array.from({ length: pageCount }, (_, i) => i + 1).map(n => (
                  <button key={n} type="button" className={n === currentPage ? 'selected' : ''} onClick={() => setPage(n)}>
                    {n}
                  </button>
                ))}
                <button type="button" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)} aria-label="Next">
                  <ChevronRight size={16} />
                </button>
              </nav>
            )}
          </div>
        )}
      </div>

      {selectedDriver && (
        <div className="performance-modal-overlay" onMouseDown={e => { if (e.target === e.currentTarget) setSelectedDriver(null); }}>
          <div className="performance-modal">
            <div className="performance-modal-header">
              <div>
                <h3>{selectedDriver.name}</h3>
                <p>{selectedDriver.id} · Rank #{selectedDriver.ranking.rank} ({selectedDriver.ranking.tier})</p>
              </div>
              <button onClick={() => setSelectedDriver(null)}>
                <X size={20} />
              </button>
            </div>

            <div className="perf-modal-rank-banner">
              <span className={`perf-rank-badge rank-top-${selectedDriver.ranking.rank <= 3 ? selectedDriver.ranking.rank : 'other'}`}>
                #{selectedDriver.ranking.rank}
              </span>
              <span className={`perf-tier-pill tier-${selectedDriver.ranking.tierSlug}`}>
                <Award size={13} /> {selectedDriver.ranking.tier}
              </span>
              <strong>{selectedDriver.ranking.score} / 100</strong>
            </div>

            <div className="performance-details">
              <p>Vehicle: <strong>{normalizeVehicleName(selectedDriver.vehicle)}</strong></p>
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

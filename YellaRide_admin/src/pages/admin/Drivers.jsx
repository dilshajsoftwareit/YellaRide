
import { useEffect, useMemo, useState } from "react";
import {
  Users, UserCheck, CarFront, UserX, Search, Download,
  RotateCcw, Eye, MoreHorizontal, X, Phone, MapPin,
  Wallet, Star, ShieldCheck, Pencil, Ban, Bike,
  CalendarDays, Clock3, Trophy, Award, Sparkles
} from "lucide-react";
import "./Drivers.css";
import { exportTablePdf } from "../../utils/exportPdf";
import { attachDriverRankings } from "../../utils/driverRanking";
import { createVehiclePhotoSvg } from "../../utils/driverVisuals";

// DEMO DRIVER DATA

const initialDrivers = [
  {
    id: "DRV-1001", name: "Ravi Kumar",
    email: "ravi.kumar@example.com", phone: "9876501001",
    city: "Visakhapatnam", vehicle: "Bike",
    vehicleModel: "Honda Activa 6G",
    vehicleNumber: "AP31 AB 1234",
    vehicleColor: "Pearl Blue", vehicleColorHex: "#1d4ed8",
    manufactureYear: 2023, aadhaar: "XXXX XXXX 4821",
    acceptanceRate: 96, completionRate: 97, cancellations: 1,
    rides: 248, earnings: 68450, rating: 4.8, status: "Available",
    kyc: "Verified", joined: "2026-09-12",
    license: "DL-AP31-2026-1001",
    appVersion: "1.2.4", lastActive: "Today",
    photo: "https://randomuser.me/api/portraits/men/11.jpg"
  },
  {
    id: "DRV-1002", name: "Kiran Rao",
    email: "kiran.rao@example.com", phone: "9876501002",
    city: "Gajuwaka", vehicle: "Auto",
    vehicleModel: "Bajaj RE Compact",
    vehicleNumber: "AP31 CD 5678",
    vehicleColor: "Yellow & Black", vehicleColorHex: "#eab308",
    manufactureYear: 2022, aadhaar: "XXXX XXXX 5912",
    acceptanceRate: 91, completionRate: 94, cancellations: 2,
    rides: 186, earnings: 52300, rating: 4.6, status: "Busy",
    kyc: "Verified", joined: "2026-09-18",
    license: "DL-AP31-2026-1002",
    appVersion: "1.2.4", lastActive: "Today",
    photo: "https://randomuser.me/api/portraits/men/22.jpg"
  },
  {
    id: "DRV-1003", name: "Arjun Reddy",
    email: "arjun.reddy@example.com", phone: "9876501003",
    city: "MVP Colony", vehicle: "Cab",
    vehicleModel: "Maruti Suzuki Dzire",
    vehicleNumber: "AP39 EF 9012",
    vehicleColor: "Pearl White", vehicleColorHex: "#e2e8f0",
    manufactureYear: 2024, aadhaar: "XXXX XXXX 7734",
    acceptanceRate: 98, completionRate: 99, cancellations: 0,
    rides: 325, earnings: 125600, rating: 4.9, status: "Available",
    kyc: "Verified", joined: "2026-09-22",
    license: "DL-AP39-2026-1003",
    appVersion: "1.2.3", lastActive: "Today",
    photo: "https://randomuser.me/api/portraits/men/33.jpg"
  },
  {
    id: "DRV-1004", name: "Suresh Naidu",
    email: "suresh.naidu@example.com", phone: "9876501004",
    city: "Madhurawada", vehicle: "Bike",
    vehicleModel: "TVS Jupiter",
    vehicleNumber: "AP31 GH 3456",
    vehicleColor: "Titanium Grey", vehicleColorHex: "#64748b",
    manufactureYear: 2021, aadhaar: "XXXX XXXX 3348",
    acceptanceRate: 84, completionRate: 88, cancellations: 3,
    rides: 92, earnings: 24600, rating: 4.3, status: "Offline",
    kyc: "Pending", joined: "2026-10-04",
    license: "DL-AP31-2026-1004",
    appVersion: "1.2.2", lastActive: "Yesterday",
    photo: "https://randomuser.me/api/portraits/men/44.jpg"
  },
  {
    id: "DRV-1005", name: "Manoj Varma",
    email: "manoj.varma@example.com", phone: "9876501005",
    city: "Seethammadhara", vehicle: "Auto",
    vehicleModel: "Piaggio Ape Auto DX",
    vehicleNumber: "AP31 JK 7890",
    vehicleColor: "Forest Green", vehicleColorHex: "#15803d",
    manufactureYear: 2022, aadhaar: "XXXX XXXX 6420",
    acceptanceRate: 89, completionRate: 92, cancellations: 1,
    rides: 154, earnings: 43750, rating: 4.5, status: "Busy",
    kyc: "Verified", joined: "2026-10-10",
    license: "DL-AP31-2026-1005",
    appVersion: "1.2.4", lastActive: "Today",
    photo: "https://randomuser.me/api/portraits/men/55.jpg"
  },
  {
    id: "DRV-1006", name: "Vamsi Krishna",
    email: "vamsi.krishna@example.com", phone: "9876501006",
    city: "Visakhapatnam", vehicle: "Cab",
    vehicleModel: "Hyundai Aura",
    vehicleNumber: "AP39 LM 2345",
    vehicleColor: "Metallic Silver", vehicleColorHex: "#94a3b8",
    manufactureYear: 2021, aadhaar: "XXXX XXXX 2190",
    acceptanceRate: 74, completionRate: 81, cancellations: 5,
    rides: 76, earnings: 31200, rating: 4.1, status: "Blocked",
    kyc: "Rejected", joined: "2026-10-14",
    license: "DL-AP39-2026-1006",
    appVersion: "1.2.1", lastActive: "Not available",
    photo: "https://randomuser.me/api/portraits/men/66.jpg"
  },
  {
    id: "DRV-1007", name: "Rahul Sharma",
    email: "rahul.sharma@example.com", phone: "9876501007",
    city: "Gajuwaka", vehicle: "Bike",
    vehicleModel: "Hero Splendor Plus",
    vehicleNumber: "AP31 NP 6789",
    vehicleColor: "Matte Black", vehicleColorHex: "#1e293b",
    manufactureYear: 2023, aadhaar: "XXXX XXXX 8519",
    acceptanceRate: 93, completionRate: 95, cancellations: 1,
    rides: 208, earnings: 56400, rating: 4.7, status: "Available",
    kyc: "Verified", joined: "2026-11-02",
    license: "DL-AP31-2026-1007",
    appVersion: "1.2.4", lastActive: "Today",
    photo: "https://randomuser.me/api/portraits/men/77.jpg"
  },
  {
    id: "DRV-1008", name: "Prakash Reddy",
    email: "prakash.reddy@example.com", phone: "9876501008",
    city: "MVP Colony", vehicle: "Auto",
    vehicleModel: "Mahindra Treo",
    vehicleNumber: "AP31 QR 4567",
    vehicleColor: "Electric Blue", vehicleColorHex: "#0284c7",
    manufactureYear: 2024, aadhaar: "XXXX XXXX 4087",
    acceptanceRate: 86, completionRate: 90, cancellations: 2,
    rides: 143, earnings: 39800, rating: 4.4, status: "Offline",
    kyc: "Pending", joined: "2026-11-08",
    license: "DL-AP31-2026-1008",
    appVersion: "1.2.3", lastActive: "2 days ago",
    photo: "https://randomuser.me/api/portraits/men/82.jpg"
  },
  {
    id: "DRV-1009", name: "Ajay Kumar",
    email: "ajay.kumar@example.com", phone: "9876501009",
    city: "Madhurawada", vehicle: "Cab",
    vehicleModel: "Tata Tigor",
    vehicleNumber: "AP39 ST 8901",
    vehicleColor: "Crimson Red", vehicleColorHex: "#dc2626",
    manufactureYear: 2024, aadhaar: "XXXX XXXX 9124",
    acceptanceRate: 97, completionRate: 98, cancellations: 0,
    rides: 267, earnings: 98400, rating: 4.9, status: "Busy",
    kyc: "Verified", joined: "2026-11-15",
    license: "DL-AP39-2026-1009",
    appVersion: "1.2.4", lastActive: "Today",
    photo: "https://randomuser.me/api/portraits/men/19.jpg"
  },
  {
    id: "DRV-1010", name: "Naveen Babu",
    email: "naveen.babu@example.com", phone: "9876501010",
    city: "Visakhapatnam", vehicle: "Bike",
    vehicleModel: "Suzuki Access 125",
    vehicleNumber: "AP31 UV 1234",
    vehicleColor: "Pearl White", vehicleColorHex: "#e2e8f0",
    manufactureYear: 2023, aadhaar: "XXXX XXXX 5562",
    acceptanceRate: 82, completionRate: 87, cancellations: 2,
    rides: 48, earnings: 12450, rating: 4.2, status: "Available",
    kyc: "Verified", joined: "2026-12-01",
    license: "DL-AP31-2026-1010",
    appVersion: "1.2.4", lastActive: "Today",
    photo: "https://randomuser.me/api/portraits/men/29.jpg"
  },
  {
    id: "DRV-1011", name: "Ramesh Yadav",
    email: "ramesh.yadav@example.com", phone: "9876501011",
    city: "Seethammadhara", vehicle: "Auto",
    vehicleModel: "Bajaj RE Diesel",
    vehicleNumber: "AP31 WX 5678",
    vehicleColor: "Yellow & Black", vehicleColorHex: "#eab308",
    manufactureYear: 2020, aadhaar: "XXXX XXXX 1783",
    acceptanceRate: 76, completionRate: 82, cancellations: 2,
    rides: 19, earnings: 5200, rating: null, status: "Offline",
    kyc: "Pending", joined: "2026-12-05",
    license: "DL-AP31-2026-1011",
    appVersion: "Not available", lastActive: "Yesterday",
    photo: "https://randomuser.me/api/portraits/men/39.jpg"
  },
  {
    id: "DRV-1012", name: "Sanjay Patel",
    email: "sanjay.patel@example.com", phone: "9876501012",
    city: "Gajuwaka", vehicle: "Cab",
    vehicleModel: "Maruti Suzuki WagonR",
    vehicleNumber: "AP39 YZ 9012",
    vehicleColor: "Metallic Silver", vehicleColorHex: "#94a3b8",
    manufactureYear: 2020, aadhaar: "XXXX XXXX 6041",
    acceptanceRate: 68, completionRate: 74, cancellations: 4,
    rides: 11, earnings: 3800, rating: null, status: "Blocked",
    kyc: "Rejected", joined: "2026-12-08",
    license: "DL-AP39-2026-1012",
    appVersion: "Not available", lastActive: "Not available",
    photo: "https://randomuser.me/api/portraits/men/49.jpg"
  }
];

const VEHICLE_COLOR_OPTIONS = [
  { name: "Pearl White", hex: "#e2e8f0" },
  { name: "Matte Black", hex: "#1e293b" },
  { name: "Yellow & Black", hex: "#eab308" },
  { name: "Pearl Blue", hex: "#1d4ed8" },
  { name: "Electric Blue", hex: "#0284c7" },
  { name: "Metallic Silver", hex: "#94a3b8" },
  { name: "Titanium Grey", hex: "#64748b" },
  { name: "Forest Green", hex: "#15803d" },
  { name: "Crimson Red", hex: "#dc2626" }
];

const currency = value =>
  `₹${Number(value || 0).toLocaleString("en-IN")}`;

const displayDate = value => {
  if (!value) return "Not available";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
      });
};

const statusClass = value =>
  String(value || "").toLowerCase().replace(/\s+/g, "-");

// VEHICLE ICON

function VehicleIcon({ type, size = 21 }) {
  if (type === "Bike") return <Bike size={size} />;

  if (type === "Auto") {
    return (
      <span className="driver-auto-symbol" aria-label="Auto">
        🛺
      </span>
    );
  }

  return <CarFront size={size} />;
}

// PROFILE PHOTO WITH FALLBACK

function DriverPhoto({ driver, className = "" }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const failed = !driver.photo || failedSrc === driver.photo;

  return failed ? (
    <div className={`driver-photo-fallback ${className}`}>
      {driver.name
        .split(" ")
        .slice(0, 2)
        .map(part => part[0])
        .join("")
        .toUpperCase()}
    </div>
  ) : (
    <img
      className={className}
      src={driver.photo}
      alt={`${driver.name} demo profile`}
      onError={() => setFailedSrc(driver.photo)}
    />
  );
}

// DRIVER DETAILS DRAWER

function DriverDetailsDrawer({
  driver,
  onClose,
  onEdit,
  onToggleBlock
}) {
  const [vehicleZoom, setVehicleZoom] = useState(false);

  useEffect(() => {
    const onKey = e => {
      if (e.key === "Escape") {
        if (vehicleZoom) setVehicleZoom(false);
        else onClose();
      }
    };

    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, vehicleZoom]);

  const blocked = driver.status === "Blocked";
  const ranking = driver.ranking;
  const vehicleImg = createVehiclePhotoSvg(driver, "Front View");
  const vehicleAge = driver.manufactureYear
    ? Math.max(0, 2026 - Number(driver.manufactureYear))
    : null;

  return (
    <div
      className="driver-drawer-overlay"
      onMouseDown={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        className="driver-details-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={`Driver details for ${driver.name}`}
      >
        <div className="driver-drawer-header">
          <h2>Driver Details</h2>
          <button onClick={onClose} aria-label="Close details">
            <X size={20} />
          </button>
        </div>

        <div className="driver-drawer-content">
          <div className="driver-profile-summary">
            <DriverPhoto driver={driver} />

            <div>
              <h3>{driver.name}</h3>
              <span className="driver-id">{driver.id}</span>
              <div>
                <span
                  className={`driver-badge driver-badge-${statusClass(driver.status)}`}
                >
                  ● {driver.status}
                </span>
              </div>
              <p>Registered on {displayDate(driver.joined)}</p>
            </div>
          </div>

          <div className="driver-drawer-metrics">
            <div>
              <CarFront size={21} />
              <strong>{driver.rides}</strong>
              <span>Total Rides</span>
            </div>

            <div>
              <Wallet size={21} />
              <strong>{currency(driver.earnings)}</strong>
              <span>Total Earnings</span>
            </div>

            <div>
              <Star size={21} />
              <strong>
                {driver.rating == null
                  ? "—"
                  : `${driver.rating} / 5`}
              </strong>
              <span>Driver Rating</span>
            </div>
          </div>

          {ranking && (
            <section className="driver-drawer-section driver-rank-section">
              <h4><Trophy size={18} /> Driver Ranking & Tier</h4>
              <div className="driver-rank-summary">
                <div className={`driver-rank-medal rank-top-${ranking.rank <= 3 ? ranking.rank : 'other'}`}>
                  #{ranking.rank}
                </div>
                <div className="driver-rank-meta">
                  <div className="driver-rank-row">
                    <span className={`driver-tier-pill tier-${ranking.tierSlug}`}>
                      <Award size={13} /> {ranking.tier}
                    </span>
                    <strong className="driver-rank-score">{ranking.score} / 100</strong>
                  </div>
                  <p>{ranking.perks}</p>
                </div>
              </div>

              <div className="driver-rank-bars">
                {[
                  ["Rating Score", ranking.breakdown.ratingPts, 35],
                  ["Trip Consistency", ranking.breakdown.volumePts, 20],
                  ["Acceptance Rate", ranking.breakdown.acceptancePts, 20],
                  ["Completion Rate", ranking.breakdown.completionPts, 15],
                  ["KYC & Safety", ranking.breakdown.compliancePts, 10]
                ].map(([label, pts, max]) => (
                  <div key={label} className="driver-rank-bar-item">
                    <div>
                      <span>{label}</span>
                      <strong>{pts}/{max}</strong>
                    </div>
                    <div className="driver-rank-track">
                      <span style={{ width: `${Math.round((pts / max) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="driver-drawer-section">
            <h4><Users size={18} /> Personal Information</h4>
            <dl>
              <div><dt>Full Name</dt><dd>{driver.name}</dd></div>
              <div><dt>Driver ID</dt><dd>{driver.id}</dd></div>
              <div><dt>Email</dt><dd>{driver.email}</dd></div>
              <div><dt>Phone</dt><dd>+91 {driver.phone}</dd></div>
              <div><dt>Aadhaar Card</dt><dd>{driver.aadhaar || "XXXX XXXX 1234"}</dd></div>
              <div><dt>City</dt><dd>{driver.city}</dd></div>
              <div>
                <dt>Joined On</dt>
                <dd>{displayDate(driver.joined)}</dd>
              </div>
            </dl>
          </section>

          <section className="driver-drawer-section">
            <h4><CarFront size={18} /> Vehicle Information</h4>

            <div className="driver-drawer-vehicle">
              <span
                className={`driver-vehicle-icon ${driver.vehicle.toLowerCase()}`}
              >
                <VehicleIcon type={driver.vehicle} size={25} />
              </span>

              <div>
                <strong>
                  {driver.vehicleModel || driver.vehicle}
                </strong>
                <small>
                  {driver.vehicle} • {driver.vehicleColor || "Standard"} • {driver.manufactureYear || "2023"}
                </small>
              </div>

              <span className={`driver-plate-badge ${driver.vehicle === "Bike" ? "plate-white" : "plate-yellow"}`}>
                {driver.vehicleNumber}
              </span>
            </div>

            <button
              type="button"
              className="driver-vehicle-photo-card"
              onClick={() => setVehicleZoom(true)}
              title="View full vehicle photo"
            >
              <img src={vehicleImg} alt={`${driver.vehicleModel} preview`} />
              <span>Click to zoom vehicle photo</span>
            </button>

            <dl>
              <div>
                <dt>Vehicle Type</dt>
                <dd>{driver.vehicle}</dd>
              </div>
              <div>
                <dt>Brand / Model</dt>
                <dd>{driver.vehicleModel || "Not available"}</dd>
              </div>
              <div>
                <dt>Number Plate</dt>
                <dd>{driver.vehicleNumber}</dd>
              </div>
              <div>
                <dt>Vehicle Color</dt>
                <dd className="driver-color-dd">
                  <span
                    className="driver-color-swatch"
                    style={{ background: driver.vehicleColorHex || "#64748b" }}
                  />
                  {driver.vehicleColor || "Not available"}
                </dd>
              </div>
              <div>
                <dt>Manufacture Year</dt>
                <dd>
                  {driver.manufactureYear || "Not available"}
                  {vehicleAge != null ? ` (${vehicleAge} yrs)` : ""}
                </dd>
              </div>
              <div>
                <dt>Driving Licence</dt>
                <dd>{driver.license || "Not available"}</dd>
              </div>
              <div>
                <dt>Service Eligibility</dt>
                <dd>
                  {driver.vehicle === "Bike"
                    ? "Bike · Bike Lite · Parcel (< 10 kg)"
                    : driver.vehicle === "Auto"
                      ? "Auto · Auto Priority · Shared · Parcel (10–30 kg)"
                      : "Cab Premium"}
                </dd>
              </div>
            </dl>
          </section>

          {vehicleZoom && (
            <div className="driver-photo-lightbox" onClick={() => setVehicleZoom(false)} role="presentation">
              <div className="driver-photo-lightbox-inner" onClick={e => e.stopPropagation()}>
                <button type="button" onClick={() => setVehicleZoom(false)}>Close Preview ✕</button>
                <img src={vehicleImg} alt={`${driver.vehicleModel} full view`} />
              </div>
            </div>
          )}

          <section className="driver-drawer-section">
            <h4><ShieldCheck size={18} /> Verification</h4>
            <dl>
              <div>
                <dt>KYC Status</dt>
                <dd>
                  <span
                    className={`driver-badge driver-badge-${statusClass(driver.kyc)}`}
                  >
                    {driver.kyc}
                  </span>
                </dd>
              </div>
              <div>
                <dt>Account Status</dt>
                <dd>{driver.status}</dd>
              </div>
            </dl>
          </section>

          <section className="driver-drawer-section">
            <h4><Clock3 size={18} /> App Information</h4>
            <dl>
              <div>
                <dt>App Version</dt>
                <dd>{driver.appVersion || "Not available"}</dd>
              </div>
              <div>
                <dt>Last Active</dt>
                <dd>{driver.lastActive || "Not available"}</dd>
              </div>
              <div>
                <dt>Driver Rating</dt>
                <dd>
                  {driver.rating == null
                    ? "Not Rated"
                    : `${driver.rating} / 5`}
                </dd>
              </div>
            </dl>
          </section>

          <p className="driver-demo-note">
            Driver information and photos are demo data.
            Live details will be supplied by the Driver App API.
          </p>
        </div>

        <div className="driver-drawer-footer">
          <button
            className="driver-block-btn"
            onClick={onToggleBlock}
          >
            {blocked
              ? <ShieldCheck size={17} />
              : <Ban size={17} />}
            {blocked ? "Unblock Account" : "Block Account"}
          </button>

          <button
            className="driver-edit-btn"
            onClick={onEdit}
          >
            <Pencil size={17} /> Edit Details
          </button>
        </div>
      </aside>
    </div>
  );
}

// EDIT DRIVER MODAL

function DriverEditModal({ driver, onClose, onSave }) {
  const [form, setForm] = useState({ ...driver });

  const update = (key, value) => {
    setForm(prev => ({ ...prev, [key]: value }));
  };

  const submit = e => {
    e.preventDefault();

    if (
      !form.name.trim() ||
      !/^\d{10}$/.test(form.phone)
    ) {
      alert("Enter a valid name and 10-digit phone number.");
      return;
    }

    onSave(form);
  };

  return (
    <div
      className="driver-modal-overlay"
      onMouseDown={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className="driver-edit-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Edit driver"
      >
        <div className="driver-modal-header">
          <h2>Edit Driver</h2>
          <button onClick={onClose} aria-label="Close">
            <X size={19} />
          </button>
        </div>

        <form onSubmit={submit}>
          <div className="driver-form-grid">
            {[
              ["name", "Full Name"],
              ["email", "Email"],
              ["phone", "Phone"],
              ["city", "City"],
              ["vehicleModel", "Vehicle Brand / Model"],
              ["vehicleNumber", "Number Plate"],
              ["license", "Driving Licence"],
              ["aadhaar", "Aadhaar Card"]
            ].map(([key, label]) => (
              <label key={key}>
                <span>{label}</span>
                <input
                  value={form[key] || ""}
                  onChange={e => update(key, e.target.value)}
                  required={key !== "aadhaar" && key !== "license"}
                />
              </label>
            ))}

            <label>
              <span>Vehicle Type</span>
              <select
                value={form.vehicle}
                onChange={e => update("vehicle", e.target.value)}
              >
                {["Bike", "Auto", "Cab"].map(value => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>

            <label>
              <span>Vehicle Color</span>
              <select
                value={form.vehicleColor || "Pearl White"}
                onChange={e => {
                  const chosen = VEHICLE_COLOR_OPTIONS.find(c => c.name === e.target.value);
                  setForm(prev => ({
                    ...prev,
                    vehicleColor: e.target.value,
                    vehicleColorHex: chosen?.hex || prev.vehicleColorHex || "#64748b"
                  }));
                }}
              >
                {VEHICLE_COLOR_OPTIONS.map(c => (
                  <option key={c.name} value={c.name}>{c.name}</option>
                ))}
              </select>
            </label>

            <label>
              <span>Manufacture Year</span>
              <input
                type="number"
                min="2015"
                max="2026"
                value={form.manufactureYear || 2023}
                onChange={e => update("manufactureYear", Number(e.target.value))}
                required
              />
            </label>

            <label>
              <span>Joined On</span>
              <input
                type="date"
                value={form.joined || ""}
                onChange={e => update("joined", e.target.value)}
                required
              />
            </label>

            <label>
              <span>Availability</span>
              <select
                value={form.status}
                onChange={e => update("status", e.target.value)}
              >
                {["Available", "Busy", "Offline", "Blocked"]
                  .map(value => (
                    <option key={value}>{value}</option>
                  ))}
              </select>
            </label>

            <label>
              <span>KYC Status (Demo)</span>
              <select
                value={form.kyc}
                onChange={e => update("kyc", e.target.value)}
              >
                {["Verified", "Pending", "Rejected"]
                  .map(value => (
                    <option key={value}>{value}</option>
                  ))}
              </select>
            </label>
          </div>

          <div className="driver-modal-footer">
            <button
              type="button"
              className="driver-secondary-btn"
              onClick={onClose}
            >
              Cancel
            </button>

            <button type="submit" className="driver-primary-btn">
              Save Changes
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

// MAIN DRIVERS MANAGEMENT PAGE

export default function Drivers() {
  const [drivers, setDrivers] = useState(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("yellaride_drivers_demo_v1")
      );

      if (!Array.isArray(saved)) return initialDrivers;

      return saved.map(driver => {
        const original = initialDrivers.find(
          item => item.id === driver.id
        );

        return {
          ...original,
          ...driver,
          vehicleModel:
            driver.vehicleModel || original?.vehicleModel || "",
          vehicleColor:
            driver.vehicleColor || original?.vehicleColor || "Pearl White",
          vehicleColorHex:
            driver.vehicleColorHex || original?.vehicleColorHex || "#64748b",
          manufactureYear:
            driver.manufactureYear || original?.manufactureYear || 2023,
          aadhaar:
            driver.aadhaar || original?.aadhaar || "XXXX XXXX 1234",
          photo: original?.photo || driver.photo,
          joined: driver.joined || original?.joined || ""
        };
      });
    } catch {
      return initialDrivers;
    }
  });

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All Status");
  const [city, setCity] = useState("All Cities");
  const [kyc, setKyc] = useState("All KYC");
  const [tier, setTier] = useState("All Tiers");
  const [sortBy, setSortBy] = useState("rank");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [menuId, setMenuId] = useState(null);

  const pageSize = 6;

  const rankedDrivers = useMemo(
    () => attachDriverRankings(drivers),
    [drivers]
  );

  const topThreeDrivers = useMemo(
    () => [...rankedDrivers].sort((a, b) => a.ranking.rank - b.ranking.rank).slice(0, 3),
    [rankedDrivers]
  );

  const saveDrivers = updated => {
    setDrivers(updated);

    try {
      localStorage.setItem(
        "yellaride_drivers_demo_v1",
        JSON.stringify(updated)
      );
    } catch (error) {
      console.warn("Could not save demo driver data", error);
    }
  };

  const filtered = useMemo(() => {
    const list = rankedDrivers.filter(driver => {
      const q = search.toLowerCase().trim();

      const matchesSearch = [
        driver.name,
        driver.id,
        driver.email,
        driver.phone,
        driver.vehicleNumber,
        driver.vehicleModel,
        driver.vehicleColor,
        driver.ranking?.tier
      ].some(value =>
        String(value || "").toLowerCase().includes(q)
      );

      return (
        matchesSearch &&
        (status === "All Status" || driver.status === status) &&
        (city === "All Cities" || driver.city === city) &&
        (kyc === "All KYC" || driver.kyc === kyc) &&
        (tier === "All Tiers" || driver.ranking?.tier === tier)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === "rank") return a.ranking.rank - b.ranking.rank;
      if (sortBy === "rating") return (b.rating ?? 0) - (a.rating ?? 0);
      if (sortBy === "rides") return b.rides - a.rides;
      return String(b.joined || "").localeCompare(String(a.joined || ""));
    });
  }, [rankedDrivers, search, status, city, kyc, tier, sortBy]);

  const totalPages = Math.max(
    1,
    Math.ceil(filtered.length / pageSize)
  );

  const currentPage = Math.min(page, totalPages);

  const visible = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const cities = [...new Set(drivers.map(d => d.city))].sort();

  const selectedDriver = rankedDrivers.find(
    d => d.id === selectedId
  );

  const editingDriver = rankedDrivers.find(
    d => d.id === editingId
  );

  const updateDriver = form => {
    const clean = { ...form };
    delete clean.ranking;
    saveDrivers(
      drivers.map(d =>
        d.id === clean.id ? { ...d, ...clean } : d
      )
    );
    setEditingId(null);
  };

  const changeStatus = (id, nextStatus) => {
    saveDrivers(
      drivers.map(d =>
        d.id === id
          ? { ...d, status: nextStatus }
          : d
      )
    );
    setMenuId(null);
  };

  const resetFilters = () => {
    setSearch("");
    setStatus("All Status");
    setCity("All Cities");
    setKyc("All KYC");
    setTier("All Tiers");
    setSortBy("rank");
    setPage(1);
  };

  const exportCSV = () => {
    const headers = [
      "Rank", "Tier", "Score", "Driver ID", "Name", "Phone", "City",
      "Vehicle", "Color", "Year", "Plate No", "Rides",
      "Rating", "KYC", "Status"
    ];

    const rows = filtered.map(d => [
      `#${d.ranking.rank}`, d.ranking.tier, `${d.ranking.score}/100`,
      d.id, d.name, d.phone, d.city,
      `${d.vehicle} - ${d.vehicleModel}`, d.vehicleColor || "-",
      d.manufactureYear || "-", d.vehicleNumber,
      d.rides, d.rating ?? "-", d.kyc, d.status
    ]);

    exportTablePdf({
      filename: "YellaRide_Drivers_Report.pdf",
      title: "Drivers Directory & Ranking Report",
      subtitle: "Driver fleet ranking tiers, vehicle specifications, KYC status, and ratings",
      summary: [
        { label: "Total Drivers", value: filtered.length },
        { label: "Platinum Tier", value: filtered.filter(d => d.ranking.tier === "Platinum").length },
        { label: "Available", value: filtered.filter(d => d.status === "Available").length },
        { label: "Verified KYC", value: filtered.filter(d => d.kyc === "Verified").length }
      ],
      headers,
      rows,
      landscape: true
    });
  };

  const cards = [
    {
      label: "Total Drivers",
      value: drivers.length,
      icon: Users,
      tone: "total",
      detail: "All registered drivers"
    },
    {
      label: "Available Drivers",
      value: drivers.filter(d => d.status === "Available").length,
      icon: UserCheck,
      tone: "available",
      detail: "Ready to accept rides"
    },
    {
      label: "Busy Drivers",
      value: drivers.filter(d => d.status === "Busy").length,
      icon: CarFront,
      tone: "busy",
      detail: "Currently on rides"
    },
    {
      label: "Blocked / Suspended",
      value: drivers.filter(d => d.status === "Blocked").length,
      icon: UserX,
      tone: "blocked",
      detail: "Restricted accounts"
    }
  ];

  return (
    <div className="drivers-page">
      <div className="drivers-heading">
        <div>
          <h1>
            <CarFront size={28} />
            Drivers Management
          </h1>
          <p>
            View, manage and monitor all registered YellaRide drivers.
          </p>
        </div>

        <button
          className="driver-secondary-btn"
          onClick={exportCSV}
        >
          <Download size={17} /> Export
        </button>
      </div>

      {/* KPI CARDS */}

      <div className="drivers-kpis">
        {cards.map(card => {
          const Icon = card.icon;

          return (
            <article
              key={card.label}
              className={`drivers-kpi drivers-kpi-${card.tone}`}
            >
              <div className="drivers-kpi-title">
                <Icon size={23} />
                <span>{card.label}</span>
              </div>

              <strong>{card.value}</strong>
              <small>{card.detail}</small>
            </article>
          );
        })}
      </div>

      {/* TOP RANKED DRIVERS LEADERBOARD */}

      <section className="drivers-leaderboard" aria-label="Top Ranked Drivers">
        <div className="drivers-leaderboard-head">
          <div>
            <h2><Trophy size={18} /> Top Ranked Drivers</h2>
            <p>Live driver ranking based on ratings, trips, acceptance, completion & KYC compliance</p>
          </div>
          <span className="drivers-leaderboard-pill">
            <Sparkles size={13} /> Platinum · Gold · Silver · Bronze
          </span>
        </div>

        <div className="drivers-podium-grid">
          {topThreeDrivers.map(d => (
            <button
              type="button"
              key={d.id}
              className={`driver-podium-card podium-rank-${d.ranking.rank}`}
              onClick={() => setSelectedId(d.id)}
            >
              <div className="driver-podium-top">
                <span className={`driver-rank-badge rank-top-${d.ranking.rank}`}>
                  #{d.ranking.rank}
                </span>
                <span className={`driver-tier-pill tier-${d.ranking.tierSlug}`}>
                  <Award size={12} /> {d.ranking.tier}
                </span>
                <strong className="driver-podium-score">{d.ranking.score} pts</strong>
              </div>

              <div className="driver-podium-body">
                <DriverPhoto driver={d} />
                <div>
                  <strong>{d.name}</strong>
                  <small>{d.vehicleModel} · {d.vehicleNumber}</small>
                </div>
              </div>

              <div className="driver-podium-stats">
                <span><Star size={13} /> {d.rating}</span>
                <span>{d.rides} Rides</span>
                <span>{d.ranking.acceptanceRate}% Accept</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* SEARCH AND FILTERS */}

      <div className="drivers-filters">
        <label className="drivers-search">
          <Search size={18} />

          <input
            value={search}
            placeholder="Search by name, phone, plate or driver ID..."
            onChange={e => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </label>

        <select
          aria-label="Filter tier"
          value={tier}
          onChange={e => {
            setTier(e.target.value);
            setPage(1);
          }}
        >
          {["All Tiers", "Platinum", "Gold", "Silver", "Bronze"].map(value => (
            <option key={value}>{value}</option>
          ))}
        </select>

        <select
          aria-label="Filter status"
          value={status}
          onChange={e => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          {[
            "All Status", "Available", "Busy",
            "Offline", "Blocked"
          ].map(value => (
            <option key={value}>{value}</option>
          ))}
        </select>

        <select
          aria-label="Filter city"
          value={city}
          onChange={e => {
            setCity(e.target.value);
            setPage(1);
          }}
        >
          <option>All Cities</option>
          {cities.map(value => (
            <option key={value}>{value}</option>
          ))}
        </select>

        <select
          aria-label="Filter KYC"
          value={kyc}
          onChange={e => {
            setKyc(e.target.value);
            setPage(1);
          }}
        >
          {[
            "All KYC", "Verified", "Pending", "Rejected"
          ].map(value => (
            <option key={value}>{value}</option>
          ))}
        </select>

        <select
          aria-label="Sort drivers"
          value={sortBy}
          onChange={e => {
            setSortBy(e.target.value);
            setPage(1);
          }}
        >
          <option value="rank">Top Ranked</option>
          <option value="rating">Highest Rating</option>
          <option value="rides">Most Rides</option>
          <option value="joined">Newest Joined</option>
        </select>

        <button
          className="driver-secondary-btn"
          onClick={resetFilters}
        >
          <RotateCcw size={17} /> Reset
        </button>
      </div>

      {/* DRIVER TABLE */}

      <div className="drivers-table-card">
        <div className="drivers-table-scroll">
          <table className="drivers-table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Driver</th>
                <th>Tier & Score</th>
                <th>Phone</th>
                <th>City</th>
                <th>Vehicle Details</th>
                <th>Joined On</th>
                <th>Total Rides</th>
                <th>Rating</th>
                <th>KYC</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {visible.map(d => (
                <tr key={d.id}>
                  <td>
                    <span className={`driver-rank-badge rank-top-${d.ranking.rank <= 3 ? d.ranking.rank : 'other'}`}>
                      #{d.ranking.rank}
                    </span>
                  </td>

                  <td>
                    <div className="driver-person">
                      <DriverPhoto driver={d} />

                      <div>
                        <strong>{d.name}</strong>
                        <small>{d.id} · {d.email}</small>
                      </div>
                    </div>
                  </td>

                  <td>
                    <div className="driver-rank-cell">
                      <span className={`driver-tier-pill tier-${d.ranking.tierSlug}`}>
                        <Award size={12} /> {d.ranking.tier}
                      </span>
                      <small>{d.ranking.score} / 100</small>
                    </div>
                  </td>

                  <td>
                    <span className="driver-cell-icon">
                      <Phone size={14} /> +91 {d.phone}
                    </span>
                  </td>

                  <td>
                    <span className="driver-cell-icon">
                      <MapPin size={14} /> {d.city}
                    </span>
                  </td>

                  {/* VEHICLE ICON, MODEL, COLOR, YEAR & PLATE */}

                  <td>
                    <div className="driver-vehicle-with-icon">
                      <span
                        className={`driver-vehicle-icon ${d.vehicle.toLowerCase()}`}
                      >
                        <VehicleIcon type={d.vehicle} />
                      </span>

                      <div className="driver-vehicle">
                        <strong>
                          {d.vehicleModel || d.vehicle}
                        </strong>
                        <small className="driver-veh-meta">
                          <span
                            className="driver-color-swatch"
                            style={{ background: d.vehicleColorHex || "#64748b" }}
                          />
                          {d.vehicle} · {d.vehicleColor || "Standard"} · {d.manufactureYear || 2023}
                        </small>
                        <span className="driver-plate-mini">{d.vehicleNumber}</span>
                      </div>
                    </div>
                  </td>

                  {/* JOINED DATE */}

                  <td>
                    <span className="driver-joined-date">
                      <CalendarDays size={15} />
                      {displayDate(d.joined)}
                    </span>
                  </td>

                  <td>{d.rides}</td>

                  <td>
                    <span className="driver-rating">
                      <Star size={15} />
                      {d.rating == null ? "Not Rated" : d.rating}
                    </span>
                  </td>

                  <td>
                    <span
                      className={`driver-badge driver-badge-${statusClass(d.kyc)}`}
                    >
                      {d.kyc}
                    </span>
                  </td>

                  <td>
                    <span
                      className={`driver-badge driver-badge-${statusClass(d.status)}`}
                    >
                      ● {d.status}
                    </span>
                  </td>

                  <td>
                    <div className="driver-row-actions">
                      <button
                        title="View details"
                        aria-label={`View ${d.name}`}
                        onClick={() => setSelectedId(d.id)}
                      >
                        <Eye size={17} />
                      </button>

                      <div className="driver-more-wrap">
                        <button
                          title="More actions"
                          aria-label={`More actions for ${d.name}`}
                          onClick={() =>
                            setMenuId(
                              menuId === d.id ? null : d.id
                            )
                          }
                        >
                          <MoreHorizontal size={17} />
                        </button>

                        {menuId === d.id && (
                          <div className="driver-more-menu">
                            {[
                              "Available", "Busy",
                              "Offline", "Blocked"
                            ]
                              .filter(s => s !== d.status)
                              .map(s => (
                                <button
                                  key={s}
                                  onClick={() =>
                                    changeStatus(d.id, s)
                                  }
                                >
                                  Mark {s}
                                </button>
                              ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              ))}

              {visible.length === 0 && (
                <tr>
                  <td colSpan={12} className="drivers-empty">
                    No drivers match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION */}

        <div className="drivers-pagination">
          <span>
            Showing{" "}
            {filtered.length
              ? (currentPage - 1) * pageSize + 1
              : 0}
            {" – "}
            {Math.min(
              currentPage * pageSize,
              filtered.length
            )}
            {" of "}
            {filtered.length} drivers
          </span>

          <div>
            <button
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
            >
              ‹
            </button>

            {Array.from(
              { length: totalPages },
              (_, i) => i + 1
            ).map(n => (
              <button
                key={n}
                className={
                  currentPage === n ? "selected" : ""
                }
                onClick={() => setPage(n)}
              >
                {n}
              </button>
            ))}

            <button
              disabled={currentPage === totalPages}
              onClick={() => setPage(currentPage + 1)}
            >
              ›
            </button>
          </div>
        </div>
      </div>

      {/* DETAILS DRAWER */}

      {selectedDriver && (
        <DriverDetailsDrawer
          driver={selectedDriver}
          onClose={() => setSelectedId(null)}
          onEdit={() => {
            setEditingId(selectedDriver.id);
            setSelectedId(null);
          }}
          onToggleBlock={() => {
            const next =
              selectedDriver.status === "Blocked"
                ? "Offline"
                : "Blocked";

            if (
              window.confirm(
                `${next === "Blocked" ? "Block" : "Unblock"} ${selectedDriver.name}?`
              )
            ) {
              changeStatus(selectedDriver.id, next);
            }
          }}
        />
      )}

      {/* EDIT MODAL */}

      {editingDriver && (
        <DriverEditModal
          key={editingDriver.id}
          driver={editingDriver}
          onClose={() => setEditingId(null)}
          onSave={updateDriver}
        />
      )}
    </div>
  );
}

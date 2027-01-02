import { useMemo, useState, useEffect } from "react";
import "./Passengers.css";
import { exportTablePdf } from "../../utils/exportPdf";
import {
  PASSENGER_SERVICES,
  PARCEL_TYPES,
  PARCEL_WEIGHT_SLABS,
  parcelVehicleRuleFor,
  PAYMENT_METHODS,
  GENDER_OPTIONS,
  HELP_CATEGORIES,
  INITIAL_PARCEL_ORDERS
} from "../../config/passengerServices";
import {
  X,
  Users,
  UserCheck,
  UserX,
  CarFront,
  Wallet,
  Star,
  UserRound,
  Smartphone,
  Pencil,
  Ban,
  ShieldCheck,
  Download,
  Search,
  RotateCcw,
  Phone,
  MapPin,
  Eye,
  MoreHorizontal,
  Package,
  CreditCard,
  Headphones,
  Plus,
  Upload,
  Scale,
  ArrowRight,
  HelpCircle
} from "lucide-react";

const STORAGE_KEY = "yellaride_passengers_v1";
const PARCEL_STORAGE_KEY = "yellaride_parcels_v2";

const money = value => `₹${Number(value || 0).toLocaleString("en-IN")}`;
const dateText = value =>
  value
    ? new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
      })
    : "Not available";

const statusSlug = value =>
  String(value || "").toLowerCase().replace(/\s+/g, "-");

const initialPassengers = [
  {
    id: "PAX-1001", name: "Priya Sharma", email: "priya.sharma@gmail.com",
    phone: "9876543210", dob: "1996-04-18", gender: "Female",
    address: "Flat 302, MVP Colony Sector 4, Visakhapatnam",
    city: "Visakhapatnam", preferredService: "Bike Lite",
    servicesUsed: ["Bike Lite", "Parcel", "Auto Priority"],
    paymentMethod: "UPI", trips: 42, wallet: 1250, status: "Active", joined: "2026-10-12"
  },
  {
    id: "PAX-1002", name: "Arun Kumar", email: "arun.kumar@gmail.com",
    phone: "9876543211", dob: "1993-08-22", gender: "Male",
    address: "12-8-14, Main Road, Gajuwaka",
    city: "Gajuwaka", preferredService: "Auto",
    servicesUsed: ["Auto", "Parcel", "Bike"],
    paymentMethod: "Cash", trips: 28, wallet: 430, status: "Active", joined: "2026-10-14"
  },
  {
    id: "PAX-1003", name: "Neha Reddy", email: "neha.reddy@gmail.com",
    phone: "9876543212", dob: "1998-01-11", gender: "Female",
    address: "Near Siripuram Circle, Visakhapatnam",
    city: "MVP Colony", preferredService: "Cab Premium",
    servicesUsed: ["Cab Premium", "Parcel", "Auto Priority"],
    paymentMethod: "Wallet", trips: 36, wallet: 860, status: "Active", joined: "2026-10-15"
  },
  {
    id: "PAX-1004", name: "Rahul Varma", email: "rahul.varma@gmail.com",
    phone: "9876543213", dob: "1994-11-05", gender: "Male",
    address: "",
    city: "Vizag City", preferredService: "Shared Autos",
    servicesUsed: ["Shared Autos", "Bike Lite"],
    paymentMethod: "Cash", trips: 17, wallet: 210, status: "Inactive", joined: "2026-10-10"
  },
  {
    id: "PAX-1005", name: "Ananya Das", email: "ananya.das@gmail.com",
    phone: "9876543214", dob: "1997-07-29", gender: "Female",
    address: "Plot 22, Kommadi, Madhurawada",
    city: "Madhurawada", preferredService: "Parcel",
    servicesUsed: ["Parcel", "Bike", "Cab Premium"],
    paymentMethod: "UPI", trips: 63, wallet: 2340, status: "Active", joined: "2026-10-08"
  },
  {
    id: "PAX-1006", name: "Kiran Rao", email: "kiran.rao@gmail.com",
    phone: "9876543215", dob: "1991-03-15", gender: "Male",
    address: "",
    city: "Seethammadhara", preferredService: "Bike",
    servicesUsed: ["Bike", "Auto"],
    paymentMethod: "Cash", trips: 12, wallet: 0, status: "Blocked", joined: "2026-10-05"
  },
  {
    id: "PAX-1007", name: "Sneha Patel", email: "sneha.patel@gmail.com",
    phone: "9876543216", dob: "1995-09-09", gender: "Female",
    address: "Double Road, MVP Colony",
    city: "MVP Colony", preferredService: "Auto Priority",
    servicesUsed: ["Auto Priority", "Parcel", "Cab Premium"],
    paymentMethod: "UPI", trips: 31, wallet: 740, status: "Active", joined: "2026-11-02"
  },
  {
    id: "PAX-1008", name: "Vamsi Teja", email: "vamsi.teja@gmail.com",
    phone: "9876543217", dob: "1999-02-14", gender: "Male",
    address: "Old Gajuwaka, Visakhapatnam",
    city: "Gajuwaka", preferredService: "Bike Lite",
    servicesUsed: ["Bike Lite", "Shared Autos"],
    paymentMethod: "Wallet", trips: 19, wallet: 380, status: "Inactive", joined: "2026-11-08"
  },
  {
    id: "PAX-1009", name: "Deepa Nair", email: "deepa.nair@gmail.com",
    phone: "9876543218", dob: "1992-12-03", gender: "Female",
    address: "Beach Road Residency, Visakhapatnam",
    city: "Visakhapatnam", preferredService: "Cab Premium",
    servicesUsed: ["Cab Premium", "Parcel", "Auto"],
    paymentMethod: "Wallet", trips: 54, wallet: 1540, status: "Active", joined: "2026-11-12"
  },
  {
    id: "PAX-1010", name: "Manoj Reddy", email: "manoj.reddy@gmail.com",
    phone: "9876543219", dob: "1996-06-21", gender: "Male",
    address: "PM Palem, Madhurawada",
    city: "Madhurawada", preferredService: "Bike",
    servicesUsed: ["Bike", "Parcel"],
    paymentMethod: "Cash", trips: 22, wallet: 620, status: "Active", joined: "2026-12-01"
  },
  {
    id: "PAX-1011", name: "Swathi Devi", email: "swathi.devi@gmail.com",
    phone: "9876543220", dob: "1997-10-30", gender: "Female",
    address: "Dwaraka Nagar 3rd Lane, Vizag",
    city: "Vizag City", preferredService: "Shared Autos",
    servicesUsed: ["Shared Autos", "Parcel", "Bike Lite"],
    paymentMethod: "Wallet", trips: 15, wallet: 290, status: "Active", joined: "2026-12-04"
  },
  {
    id: "PAX-1012", name: "Rohit Verma", email: "rohit.verma@gmail.com",
    phone: "9876543221", dob: "1990-05-07", gender: "Male",
    address: "",
    city: "Seethammadhara", preferredService: "Auto",
    servicesUsed: ["Auto"],
    paymentMethod: "Cash", trips: 8, wallet: 100, status: "Blocked", joined: "2026-12-06"
  }
];

const demoPhotos = [12, 13, 47, 14, 44, 15, 45, 16, 46, 17, 48, 18];
const photoFor = p =>
  p.photo ||
  `https://i.pravatar.cc/150?img=${demoPhotos[Math.max(0, (Number(p.id?.split("-")[1]) || 1001) - 1001) % demoPhotos.length]}`;
const appRatings = { "PAX-1001": 4.8, "PAX-1002": 4, "PAX-1003": 5, "PAX-1005": 4.5 };
const appRatingFor = p => p.appRating ?? appRatings[p.id] ?? null;

const emptyForm = {
  name: "",
  email: "",
  phone: "",
  dob: "",
  gender: "Female",
  address: "",
  city: "Visakhapatnam",
  preferredService: "Bike",
  paymentMethod: "UPI",
  status: "Active",
  photo: ""
};

function PassengerDetailsDrawer({
  passenger,
  photo,
  appRating,
  parcels,
  onClose,
  onEdit,
  onToggleBlock
}) {
  useEffect(() => {
    const onKey = e => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!passenger) return null;
  const blocked = passenger.status === "Blocked";
  const userParcels = parcels.filter(
    item => item.passengerId === passenger.id || item.passengerName === passenger.name
  );
  const servicesUsed = passenger.servicesUsed?.length
    ? passenger.servicesUsed
    : [passenger.preferredService || "Bike"];

  return (
    <div className="yr-drawer-overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <aside className="yr-passenger-drawer" role="dialog" aria-modal="true" aria-label={`Passenger details for ${passenger.name}`}>
        <div className="yr-drawer-top">
          <h2>Passenger Details</h2>
          <button onClick={onClose} aria-label="Close details"><X size={20} /></button>
        </div>

        <div className="yr-drawer-scroll">
          <div className="yr-drawer-person">
            <img src={photo} alt={`${passenger.name} profile`} onError={e => { e.currentTarget.style.display = "none"; }} />
            <div>
              <h3>{passenger.name}</h3>
              <span className="yr-drawer-id">{passenger.id}</span>
              <div>
                <span className={`yr-drawer-status ${blocked ? "is-blocked" : passenger.status === "Active" ? "is-active" : "is-inactive"}`}>
                  ● {passenger.status}
                </span>
              </div>
              <p>Registered on {dateText(passenger.joined)}</p>
            </div>
          </div>

          <div className="yr-drawer-metrics">
            <div><CarFront size={20} /><strong>{passenger.trips ?? 0}</strong><span>Total Trips</span></div>
            <div><Package size={20} /><strong>{userParcels.length}</strong><span>Parcel Orders</span></div>
            <div><Wallet size={20} /><strong>{money(passenger.wallet)}</strong><span>Wallet Balance</span></div>
            <div><Star size={20} /><strong>{appRating == null ? "—" : `${appRating} / 5`}</strong><span>App Rating</span></div>
          </div>

          <section className="yr-drawer-section">
            <h4><UserRound size={18} /> Personal Information</h4>
            <dl>
              <div><dt>Full Name</dt><dd>{passenger.name}</dd></div>
              <div><dt>Phone Number</dt><dd>+91 {passenger.phone}</dd></div>
              <div><dt>Email Address</dt><dd>{passenger.email}</dd></div>
              <div><dt>Date of Birth</dt><dd>{passenger.dob ? dateText(passenger.dob) : "Not provided"}</dd></div>
              <div><dt>Gender</dt><dd>{passenger.gender || "Not specified"}</dd></div>
              <div><dt>City</dt><dd>{passenger.city}</dd></div>
              <div><dt>Address (Optional)</dt><dd>{passenger.address?.trim() ? passenger.address : "Not provided (Optional)"}</dd></div>
              <div><dt>Joined On</dt><dd>{dateText(passenger.joined)}</dd></div>
            </dl>
          </section>

          <section className="yr-drawer-section">
            <h4><CreditCard size={18} /> Services & Payments</h4>
            <dl>
              <div>
                <dt>Preferred Service</dt>
                <dd><span className="pax-service-pill">{passenger.preferredService || "Bike"}</span></dd>
              </div>
              <div>
                <dt>Payment Preference</dt>
                <dd><span className={`pax-pay-pill pay-${statusSlug(passenger.paymentMethod || "UPI")}`}>{passenger.paymentMethod || "UPI"}</span></dd>
              </div>
            </dl>
            <div className="pax-chip-block">
              <small>Active Services Used</small>
              <div className="pax-chip-row">
                {servicesUsed.map(svc => (
                  <span key={svc} className="pax-service-pill soft">{svc}</span>
                ))}
              </div>
            </div>
            <div className="pax-chip-block">
              <small>Enabled Payment Options</small>
              <div className="pax-chip-row">
                {PAYMENT_METHODS.map(pm => (
                  <span key={pm} className={`pax-pay-pill pay-${statusSlug(pm)} ${passenger.paymentMethod === pm ? "is-default" : ""}`}>
                    {pm}{passenger.paymentMethod === pm ? " · Default" : ""}
                  </span>
                ))}
              </div>
            </div>
          </section>

          <section className="yr-drawer-section">
            <h4><Package size={18} /> Recent Parcel Deliveries ({userParcels.length})</h4>
            {userParcels.length ? (
              <div className="pax-parcel-mini-list">
                {userParcels.map(order => (
                  <div key={order.id} className="pax-parcel-mini-card">
                    <div className="pax-parcel-mini-top">
                      <strong>{order.id}</strong>
                      <span className={`pax-parcel-status status-${statusSlug(order.status)}`}>{order.status}</span>
                    </div>
                    <p className="pax-parcel-route">
                      {order.pickup} <ArrowRight size={12} /> {order.drop}
                    </p>
                    <div className="pax-parcel-mini-meta">
                      <span>{order.parcelType}</span>
                      <span>{order.weightSlab}</span>
                      <span>{order.paymentMethod} · {money(order.fare)}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="pax-empty-sub">No parcel bookings recorded yet for this passenger.</p>
            )}
          </section>

          <section className="yr-drawer-section">
            <h4><Headphones size={18} /> Passenger App Help & Support</h4>
            <div className="pax-help-channels">
              <span className="pax-channel-badge"><Phone size={13} /> Call Support</span>
              <span className="pax-channel-badge"><HelpCircle size={13} /> Raise a Ticket</span>
            </div>
            <div className="pax-chip-row" style={{ marginTop: 10 }}>
              {HELP_CATEGORIES.map(cat => (
                <span key={cat} className="pax-help-tag">{cat}</span>
              ))}
            </div>
          </section>

          <section className="yr-drawer-section">
            <h4><Smartphone size={18} /> App Information</h4>
            <dl>
              <div><dt>App Rating</dt><dd>{appRating == null ? "Not Rated" : `${appRating} out of 5 stars`}</dd></div>
              <div><dt>App Version</dt><dd>{passenger.appVersion || "2.1.0 (Parcel Ready)"}</dd></div>
              <div><dt>Last Active</dt><dd>{passenger.lastActive || "Today"}</dd></div>
            </dl>
          </section>
        </div>

        <div className="yr-drawer-footer">
          <button className="yr-drawer-block" onClick={onToggleBlock}>
            {blocked ? <ShieldCheck size={17} /> : <Ban size={17} />} {blocked ? "Unblock Account" : "Block Account"}
          </button>
          <button className="yr-drawer-edit" onClick={onEdit}>
            <Pencil size={17} /> Edit Details
          </button>
        </div>
      </aside>
    </div>
  );
}

function ParcelDetailsDrawer({ parcel, onClose, onStatusChange }) {
  useEffect(() => {
    const onKey = e => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!parcel) return null;

  return (
    <div className="yr-drawer-overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <aside className="yr-passenger-drawer" role="dialog" aria-modal="true" aria-label={`Parcel details ${parcel.id}`}>
        <div className="yr-drawer-top">
          <h2>Parcel Order Details</h2>
          <button onClick={onClose} aria-label="Close details"><X size={20} /></button>
        </div>
        <div className="yr-drawer-scroll">
          <div className="pax-parcel-hero">
            <div>
              <span className="yr-drawer-id">{parcel.id}</span>
              <h3>{parcel.parcelType} Parcel</h3>
              <p>{parcel.weightSlab} · {parcel.service}</p>
            </div>
            <span className={`pax-parcel-status status-${statusSlug(parcel.status)}`}>{parcel.status}</span>
          </div>

          <section className="yr-drawer-section">
            <h4><MapPin size={18} /> Pickup & Drop Locations</h4>
            <dl>
              <div><dt>Pickup Location</dt><dd>{parcel.pickup}</dd></div>
              <div><dt>Drop Location</dt><dd>{parcel.drop}</dd></div>
              <div><dt>Sender (Passenger)</dt><dd>{parcel.passengerName} ({parcel.passengerId})</dd></div>
              <div><dt>Sender Phone</dt><dd>+91 {parcel.phone}</dd></div>
              <div><dt>Receiver</dt><dd>{parcel.receiver || "Recipient at drop"}</dd></div>
            </dl>
          </section>

          <section className="yr-drawer-section">
            <h4><Scale size={18} /> Parcel Specifications & Payment</h4>
            <dl>
              <div><dt>Parcel Type</dt><dd><span className={`pax-type-pill type-${statusSlug(parcel.parcelType)}`}>{parcel.parcelType}</span></dd></div>
              <div><dt>Weight Slab</dt><dd>{parcel.weightSlab}</dd></div>
              <div><dt>Vehicle Rule</dt><dd>{parcelVehicleRuleFor(parcel.weightSlab)}</dd></div>
              <div><dt>Delivery Service</dt><dd>{parcel.service}</dd></div>
              <div><dt>Payment Method</dt><dd><span className={`pax-pay-pill pay-${statusSlug(parcel.paymentMethod)}`}>{parcel.paymentMethod}</span></dd></div>
              <div><dt>Delivery Fare</dt><dd>{money(parcel.fare)}</dd></div>
              <div><dt>Order Date</dt><dd>{dateText(parcel.date)}</dd></div>
            </dl>
          </section>

          <section className="yr-drawer-section">
            <h4><Package size={18} /> Update Parcel Status</h4>
            <div className="pax-status-update-row">
              {["Pending Pickup", "Picked Up", "In Transit", "Delivered", "Cancelled"].map(st => (
                <button
                  key={st}
                  type="button"
                  className={parcel.status === st ? "active" : ""}
                  onClick={() => onStatusChange(parcel.id, st)}
                >
                  {st}
                </button>
              ))}
            </div>
          </section>
        </div>
        <div className="yr-drawer-footer">
          <button className="yr-drawer-edit" onClick={onClose}>Close</button>
        </div>
      </aside>
    </div>
  );
}

function PassengerModal({ passenger, mode, onClose, onSave }) {
  const [form, setForm] = useState(passenger || emptyForm);
  const editable = mode !== "view";

  const update = (key, value) => setForm(prev => ({ ...prev, [key]: value }));

  const handlePhotoUpload = e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => update("photo", String(reader.result || ""));
    reader.readAsDataURL(file);
  };

  const submit = e => {
    e.preventDefault();
    if (!editable) return;
    if (!form.name.trim() || !form.email.trim() || !/^\d{10}$/.test(form.phone)) {
      alert("Enter a name, email and valid 10-digit phone number.");
      return;
    }
    onSave(form);
  };

  return (
    <div className="passenger-modal-overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="passenger-modal" role="dialog" aria-modal="true" aria-label="Passenger details">
        <div className="passenger-modal-header">
          <h2>{mode === "add" ? "Add Passenger" : mode === "edit" ? "Edit Passenger" : "Passenger Details"}</h2>
          <button className="passenger-icon-btn" onClick={onClose} aria-label="Close"><X size={19} /></button>
        </div>
        <form onSubmit={submit}>
          <div className="pax-photo-upload-row">
            <img
              src={form.photo || photoFor(form.id ? form : { id: "PAX-1001" })}
              alt="Profile preview"
              className="pax-upload-avatar"
            />
            <div>
              <strong>Profile Photo</strong>
              <small>Matches Passenger App profile photo upload</small>
              {editable && (
                <label className="pax-upload-btn">
                  <Upload size={14} /> Upload Photo
                  <input type="file" accept="image/*" hidden onChange={handlePhotoUpload} />
                </label>
              )}
            </div>
          </div>

          <div className="passenger-form-grid">
            <label>
              <span>Full Name</span>
              <input type="text" value={form.name || ""} disabled={!editable} onChange={e => update("name", e.target.value)} required />
            </label>
            <label>
              <span>Phone Number</span>
              <input type="tel" value={form.phone || ""} disabled={!editable} onChange={e => update("phone", e.target.value)} required />
            </label>
            <label>
              <span>Email Address</span>
              <input type="email" value={form.email || ""} disabled={!editable} onChange={e => update("email", e.target.value)} required />
            </label>
            <label>
              <span>Date of Birth</span>
              <input type="date" value={form.dob || ""} disabled={!editable} onChange={e => update("dob", e.target.value)} />
            </label>
            <label>
              <span>Gender</span>
              <select value={form.gender || "Female"} disabled={!editable} onChange={e => update("gender", e.target.value)}>
                {GENDER_OPTIONS.map(g => <option key={g} value={g}>{g}</option>)}
              </select>
            </label>
            <label>
              <span>City</span>
              <input type="text" value={form.city || ""} disabled={!editable} onChange={e => update("city", e.target.value)} required />
            </label>
            <label className="pax-span-2">
              <span>Address (Optional)</span>
              <input
                type="text"
                value={form.address || ""}
                disabled={!editable}
                placeholder="Optional residential or work address..."
                onChange={e => update("address", e.target.value)}
              />
            </label>
            <label>
              <span>Preferred Service</span>
              <select value={form.preferredService || "Bike"} disabled={!editable} onChange={e => update("preferredService", e.target.value)}>
                {PASSENGER_SERVICES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label>
              <span>Payment Method</span>
              <select value={form.paymentMethod || "UPI"} disabled={!editable} onChange={e => update("paymentMethod", e.target.value)}>
                {PAYMENT_METHODS.map(pm => <option key={pm} value={pm}>{pm}</option>)}
              </select>
            </label>
            <label>
              <span>Status</span>
              <select value={form.status || "Active"} disabled={!editable} onChange={e => update("status", e.target.value)}>
                <option>Active</option><option>Inactive</option><option>Blocked</option>
              </select>
            </label>
            {mode !== "add" && (
              <div className="passenger-readonly"><span>Wallet Balance</span><strong>{money(form.wallet)}</strong></div>
            )}
          </div>
          <div className="passenger-modal-footer">
            <button type="button" className="passenger-secondary-btn" onClick={onClose}>Close</button>
            {editable && <button type="submit" className="passenger-primary-btn">Save Passenger</button>}
          </div>
        </form>
      </section>
    </div>
  );
}

export default function Passengers() {
  const [passengers, setPassengers] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!Array.isArray(saved) || !saved.length) return initialPassengers;
      return saved.map(item => {
        const base = initialPassengers.find(orig => orig.id === item.id);
        return {
          ...base,
          ...item,
          dob: item.dob ?? base?.dob ?? "",
          gender: item.gender ?? base?.gender ?? "Female",
          address: item.address ?? base?.address ?? "",
          preferredService: item.preferredService || base?.preferredService || "Bike",
          servicesUsed: item.servicesUsed || base?.servicesUsed || ["Bike"],
          paymentMethod: item.paymentMethod || base?.paymentMethod || "UPI"
        };
      });
    } catch {
      return initialPassengers;
    }
  });

  const [parcels, setParcels] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PARCEL_STORAGE_KEY));
      return Array.isArray(saved) && saved.length ? saved : INITIAL_PARCEL_ORDERS;
    } catch {
      return INITIAL_PARCEL_ORDERS;
    }
  });

  const [activeTab, setActiveTab] = useState("passengers");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All Status");
  const [city, setCity] = useState("All Cities");
  const [serviceFilter, setServiceFilter] = useState("All Services");
  const [paymentFilter, setPaymentFilter] = useState("All Payments");
  const [joined, setJoined] = useState("");
  const [dateDraft, setDateDraft] = useState("");
  const [page, setPage] = useState(1);

  // Parcel tab filters
  const [parcelSearch, setParcelSearch] = useState("");
  const [parcelTypeFilter, setParcelTypeFilter] = useState("All Parcel Types");
  const [weightFilter, setWeightFilter] = useState("All Weights");
  const [parcelStatusFilter, setParcelStatusFilter] = useState("All Status");
  const [parcelPage, setParcelPage] = useState(1);
  const [selectedParcelId, setSelectedParcelId] = useState(null);

  const [modal, setModal] = useState(null);
  const [menuId, setMenuId] = useState(null);
  const [selectedPassengerId, setSelectedPassengerId] = useState(null);
  const pageSize = 6;

  const savePassengers = updated => {
    setPassengers(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore demo storage quota errors
    }
  };

  const saveParcels = updated => {
    setParcels(updated);
    try {
      localStorage.setItem(PARCEL_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore demo storage quota errors
    }
  };

  const filtered = useMemo(() => passengers.filter(p => {
    const query = search.toLowerCase().trim();
    const matchesSearch = [p.name, p.id, p.email, p.phone, p.preferredService, p.paymentMethod]
      .some(v => String(v || "").toLowerCase().includes(query));
    const matchesStatus = status === "All Status" || p.status === status;
    const matchesCity = city === "All Cities" || p.city === city;
    const matchesService = serviceFilter === "All Services" || p.preferredService === serviceFilter || (p.servicesUsed || []).includes(serviceFilter);
    const matchesPayment = paymentFilter === "All Payments" || p.paymentMethod === paymentFilter;
    const matchesDate = !joined || String(p.joined || "").slice(0, 10) === joined;
    return matchesSearch && matchesStatus && matchesCity && matchesService && matchesPayment && matchesDate;
  }), [passengers, search, status, city, serviceFilter, paymentFilter, joined]);

  const filteredParcels = useMemo(() => parcels.filter(order => {
    const q = parcelSearch.toLowerCase().trim();
    const matchesQ = [order.id, order.passengerName, order.pickup, order.drop, order.parcelType, order.weightSlab, order.service]
      .some(v => String(v || "").toLowerCase().includes(q));
    return (
      matchesQ &&
      (parcelTypeFilter === "All Parcel Types" || order.parcelType === parcelTypeFilter) &&
      (weightFilter === "All Weights" || order.weightSlab === weightFilter) &&
      (parcelStatusFilter === "All Status" || order.status === parcelStatusFilter)
    );
  }), [parcels, parcelSearch, parcelTypeFilter, weightFilter, parcelStatusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const parcelTotalPages = Math.max(1, Math.ceil(filteredParcels.length / pageSize));
  const currentParcelPage = Math.min(parcelPage, parcelTotalPages);
  const visibleParcels = filteredParcels.slice((currentParcelPage - 1) * pageSize, currentParcelPage * pageSize);

  const cities = [...new Set(passengers.map(p => p.city))].sort();

  const resetFilters = () => {
    setSearch("");
    setStatus("All Status");
    setCity("All Cities");
    setServiceFilter("All Services");
    setPaymentFilter("All Payments");
    setJoined("");
    setDateDraft("");
    setPage(1);
  };

  const resetParcelFilters = () => {
    setParcelSearch("");
    setParcelTypeFilter("All Parcel Types");
    setWeightFilter("All Weights");
    setParcelStatusFilter("All Status");
    setParcelPage(1);
  };

  const saveModal = form => {
    if (modal?.mode === "add") {
      const nextNum = 1001 + passengers.length;
      const created = {
        ...form,
        id: `PAX-${nextNum}`,
        trips: 0,
        wallet: 0,
        servicesUsed: [form.preferredService || "Bike"],
        joined: new Date().toISOString().slice(0, 10)
      };
      savePassengers([created, ...passengers]);
    } else {
      savePassengers(passengers.map(p => (p.id === form.id ? { ...p, ...form } : p)));
    }
    setModal(null);
  };

  const changeStatus = (id, newStatus) => {
    savePassengers(passengers.map(p => (p.id === id ? { ...p, status: newStatus } : p)));
    setMenuId(null);
  };

  const updateParcelStatus = (parcelId, nextStatus) => {
    saveParcels(parcels.map(item => (item.id === parcelId ? { ...item, status: nextStatus } : item)));
  };

  const exportCSV = () => {
    if (activeTab === "parcels") {
      exportTablePdf({
        filename: "YellaRide_Parcel_Orders_Report.pdf",
        title: "Parcel Delivery Orders Report",
        subtitle: "Passenger parcel bookings, pickup/drop routes, item types, weight slabs, and payments",
        summary: [
          { label: "Total Parcels", value: filteredParcels.length },
          { label: "Delivered", value: filteredParcels.filter(p => p.status === "Delivered").length },
          { label: "In Transit / Active", value: filteredParcels.filter(p => ["Pending Pickup", "Picked Up", "In Transit"].includes(p.status)).length }
        ],
        headers: ["Parcel ID", "Passenger", "Pickup", "Drop", "Type", "Weight", "Service", "Payment", "Fare", "Status"],
        rows: filteredParcels.map(o => [
          o.id, o.passengerName, o.pickup, o.drop, o.parcelType,
          o.weightSlab, o.service, o.paymentMethod, `Rs. ${o.fare}`, o.status
        ]),
        landscape: true
      });
      return;
    }

    const headers = ["Passenger ID", "Name", "Phone", "Gender", "DOB", "Service", "Payment", "Trips", "Wallet", "Status"];
    const rows = filtered.map(p => [
      p.id, p.name, p.phone, p.gender || "-", p.dob || "-",
      p.preferredService || "Bike", p.paymentMethod || "UPI",
      p.trips, `Rs. ${Number(p.wallet || 0).toLocaleString("en-IN")}`, p.status
    ]);
    exportTablePdf({
      filename: "YellaRide_Passengers_Report.pdf",
      title: "Passengers Directory Report",
      subtitle: "Registered passenger profiles, services used, payment preferences, wallet balance, and status",
      summary: [
        { label: "Exported Passengers", value: filtered.length },
        { label: "Active", value: filtered.filter(p => p.status === "Active").length },
        { label: "Parcel Orders", value: parcels.length },
        { label: "Blocked", value: filtered.filter(p => p.status === "Blocked").length }
      ],
      headers,
      rows,
      landscape: true
    });
  };

  const cards = [
    { label: "Total Passengers", value: passengers.length, icon: Users, tone: "total", detail: "All registered passengers" },
    { label: "Active Passengers", value: passengers.filter(p => p.status === "Active").length, icon: UserCheck, tone: "active", detail: "Currently active" },
    { label: "Parcel Orders", value: parcels.length, icon: Package, tone: "new", detail: `${parcels.filter(p => ["Pending Pickup", "Picked Up", "In Transit"].includes(p.status)).length} active deliveries` },
    { label: "Blocked / Suspended", value: passengers.filter(p => p.status === "Blocked").length, icon: UserX, tone: "blocked", detail: "Restricted accounts" }
  ];

  const selectedPassenger = passengers.find(p => p.id === selectedPassengerId);
  const selectedParcel = parcels.find(p => p.id === selectedParcelId);

  return (
    <div className="passengers-page">
      <div className="passengers-heading">
        <div>
          <h1><Users size={27} /> Passengers & Parcel Management</h1>
          <p>Manage passenger profiles, active services (Auto, Parcel, Bike, Bike Lite, Shared Autos, Cab Premium) & parcel deliveries.</p>
        </div>
        <div className="passengers-heading-actions">
          <button className="passenger-secondary-btn" onClick={exportCSV}><Download size={17} /> Export</button>
          <button className="passenger-primary-btn" onClick={() => setModal({ mode: "add", passenger: emptyForm })}>
            <Plus size={17} /> Add Passenger
          </button>
        </div>
      </div>

      <div className="passengers-kpis">
        {cards.map(card => {
          const Icon = card.icon;
          return (
            <article key={card.label} className={`passengers-kpi passengers-kpi-${card.tone}`}>
              <div className="passengers-kpi-title"><Icon size={23} /><span>{card.label}</span></div>
              <strong>{card.value.toLocaleString("en-IN")}</strong>
              <small>{card.detail}</small>
            </article>
          );
        })}
      </div>

      {/* VIEW TABS: PASSENGERS DIRECTORY vs PARCEL ORDERS + SERVICE CATALOG STRIP */}
      <div className="pax-workspace-bar">
        <div className="pax-view-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "passengers"}
            className={activeTab === "passengers" ? "active" : ""}
            onClick={() => setActiveTab("passengers")}
          >
            <Users size={15} /> Passenger Directory ({passengers.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "parcels"}
            className={activeTab === "parcels" ? "active" : ""}
            onClick={() => setActiveTab("parcels")}
          >
            <Package size={15} /> Parcel Orders ({parcels.length})
          </button>
        </div>

        <div className="pax-services-strip" aria-label="Passenger App Services">
          {PASSENGER_SERVICES.map(svc => (
            <button
              key={svc}
              type="button"
              className={`pax-svc-chip ${activeTab === "passengers" && serviceFilter === svc ? "active" : ""}`}
              onClick={() => {
                if (svc === "Parcel") {
                  setActiveTab("parcels");
                } else {
                  setActiveTab("passengers");
                  setServiceFilter(prev => (prev === svc ? "All Services" : svc));
                  setPage(1);
                }
              }}
            >
              {svc}
            </button>
          ))}
        </div>
      </div>

      {activeTab === "passengers" ? (
        <>
          <div className="passengers-filters">
            <label className="passengers-search">
              <Search size={18} />
              <input
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search by name, phone, service or passenger ID..."
                aria-label="Search passengers"
              />
            </label>
            <select aria-label="Filter service" value={serviceFilter} onChange={e => { setServiceFilter(e.target.value); setPage(1); }}>
              <option>All Services</option>
              {PASSENGER_SERVICES.map(s => <option key={s}>{s}</option>)}
            </select>
            <select aria-label="Filter payment" value={paymentFilter} onChange={e => { setPaymentFilter(e.target.value); setPage(1); }}>
              <option>All Payments</option>
              {PAYMENT_METHODS.map(pm => <option key={pm}>{pm}</option>)}
            </select>
            <select aria-label="Filter status" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
              {["All Status", "Active", "Inactive", "Blocked"].map(s => <option key={s}>{s}</option>)}
            </select>
            <select aria-label="Filter city" value={city} onChange={e => { setCity(e.target.value); setPage(1); }}>
              <option>All Cities</option>
              {cities.map(c => <option key={c}>{c}</option>)}
            </select>
            <div className="passengers-date-filter">
              <input
                type="text"
                placeholder="DD/MM/YYYY"
                aria-label="Filter by joining date"
                value={dateDraft}
                maxLength={10}
                onChange={e => {
                  const value = e.target.value;
                  setDateDraft(value);
                  if (value === "") { setJoined(""); setPage(1); return; }
                  const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
                  if (match) {
                    const [, dd, mm, yyyy] = match;
                    const isoDate = `${yyyy}-${mm}-${dd}`;
                    const valid = !Number.isNaN(Date.parse(isoDate)) && new Date(`${isoDate}T00:00:00`).getDate() === Number(dd);
                    if (valid) { setJoined(isoDate); setPage(1); } else setJoined("");
                  } else setJoined("");
                }}
              />
            </div>
            <button className="passenger-secondary-btn" onClick={resetFilters}><RotateCcw size={17} /> Reset</button>
          </div>

          <div className="passengers-table-card">
            <div className="passengers-table-scroll">
              <table className="passengers-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Passenger</th>
                    <th>Profile (DOB / Gender)</th>
                    <th>Phone</th>
                    <th>Service</th>
                    <th>Payment</th>
                    <th>Trips / Parcels</th>
                    <th>Wallet Balance</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((p, index) => {
                    const parcelCount = parcels.filter(o => o.passengerId === p.id || o.passengerName === p.name).length;
                    return (
                      <tr key={p.id}>
                        <td>{(currentPage - 1) * pageSize + index + 1}</td>
                        <td>
                          <div className="passenger-person">
                            <img
                              className="passenger-person-avatar passenger-photo"
                              src={photoFor(p)}
                              alt={`${p.name} profile`}
                              onError={e => { e.currentTarget.style.visibility = "hidden"; }}
                            />
                            <div>
                              <strong>{p.name}</strong>
                              <small>{p.id} · {p.city}</small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="pax-profile-cell">
                            <strong>{p.gender || "—"}</strong>
                            <small>{p.dob ? dateText(p.dob) : "DOB not set"}</small>
                          </div>
                        </td>
                        <td><span className="passenger-cell-icon"><Phone size={14} /> +91 {p.phone}</span></td>
                        <td><span className="pax-service-pill">{p.preferredService || "Bike"}</span></td>
                        <td><span className={`pax-pay-pill pay-${statusSlug(p.paymentMethod || "UPI")}`}>{p.paymentMethod || "UPI"}</span></td>
                        <td>
                          <div className="pax-profile-cell">
                            <strong>{p.trips} Rides</strong>
                            <small>{parcelCount} Parcels</small>
                          </div>
                        </td>
                        <td><span className="passenger-cell-icon"><Wallet size={14} /> {money(p.wallet)}</span></td>
                        <td><span className={`passenger-status passenger-status-${p.status.toLowerCase()}`}>● {p.status}</span></td>
                        <td>
                          <div className="passenger-row-actions">
                            <button title="View passenger details" aria-label={`View ${p.name}`} onClick={() => setSelectedPassengerId(p.id)}>
                              <Eye size={16} />
                            </button>
                            <div className="passenger-more-wrap">
                              <button title="More actions" onClick={() => setMenuId(menuId === p.id ? null : p.id)}>
                                <MoreHorizontal size={17} />
                              </button>
                              {menuId === p.id && (
                                <div className="passenger-more-menu">
                                  {["Active", "Inactive", "Blocked"].filter(s => s !== p.status).map(s => (
                                    <button key={s} onClick={() => changeStatus(p.id, s)}>Mark {s}</button>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {visible.length === 0 && (
                    <tr><td colSpan="10" className="passengers-empty">No passengers match your filters.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="passengers-pagination">
              <span>Showing {filtered.length ? (currentPage - 1) * pageSize + 1 : 0} – {Math.min(currentPage * pageSize, filtered.length)} of {filtered.length} passengers</span>
              <div>
                <button disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>‹</button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(n => (
                  <button key={n} className={currentPage === n ? "selected" : ""} onClick={() => setPage(n)}>{n}</button>
                ))}
                <button disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}>›</button>
              </div>
            </div>
          </div>
        </>
      ) : (
        <>
          {/* PARCEL ORDERS TAB */}
          <div className="passengers-filters">
            <label className="passengers-search">
              <Search size={18} />
              <input
                value={parcelSearch}
                onChange={e => { setParcelSearch(e.target.value); setParcelPage(1); }}
                placeholder="Search parcel ID, passenger, pickup or drop location..."
              />
            </label>
            <select aria-label="Filter parcel type" value={parcelTypeFilter} onChange={e => { setParcelTypeFilter(e.target.value); setParcelPage(1); }}>
              <option>All Parcel Types</option>
              {PARCEL_TYPES.map(t => <option key={t}>{t}</option>)}
            </select>
            <select aria-label="Filter weight slab" value={weightFilter} onChange={e => { setWeightFilter(e.target.value); setParcelPage(1); }}>
              <option>All Weights</option>
              {PARCEL_WEIGHT_SLABS.map(w => <option key={w.label} value={w.label}>{w.label}</option>)}
            </select>
            <select aria-label="Filter parcel status" value={parcelStatusFilter} onChange={e => { setParcelStatusFilter(e.target.value); setParcelPage(1); }}>
              {["All Status", "Pending Pickup", "Picked Up", "In Transit", "Delivered", "Cancelled"].map(s => <option key={s}>{s}</option>)}
            </select>
            <button className="passenger-secondary-btn" onClick={resetParcelFilters}><RotateCcw size={17} /> Reset</button>
          </div>

          <div className="passengers-table-card">
            <div className="passengers-table-scroll">
              <table className="passengers-table">
                <thead>
                  <tr>
                    <th>Parcel ID</th>
                    <th>Passenger</th>
                    <th>Pickup & Drop Location</th>
                    <th>Parcel Type</th>
                    <th>Weight Slab</th>
                    <th>Service</th>
                    <th>Payment</th>
                    <th>Fare</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleParcels.map(order => (
                    <tr key={order.id}>
                      <td><span className="passenger-id">{order.id}</span></td>
                      <td>
                        <div className="pax-profile-cell">
                          <strong>{order.passengerName}</strong>
                          <small>{order.passengerId} · +91 {order.phone}</small>
                        </div>
                      </td>
                      <td>
                        <div className="pax-route-cell">
                          <strong>{order.pickup}</strong>
                          <small>→ {order.drop}</small>
                        </div>
                      </td>
                      <td><span className={`pax-type-pill type-${statusSlug(order.parcelType)}`}>{order.parcelType}</span></td>
                      <td>
                        <div className="pax-profile-cell">
                          <span className="pax-weight-pill"><Scale size={12} /> {order.weightSlab}</span>
                          <small>{parcelVehicleRuleFor(order.weightSlab)}</small>
                        </div>
                      </td>
                      <td><span className="pax-service-pill soft">{order.service}</span></td>
                      <td><span className={`pax-pay-pill pay-${statusSlug(order.paymentMethod)}`}>{order.paymentMethod}</span></td>
                      <td><strong>{money(order.fare)}</strong></td>
                      <td><span className={`pax-parcel-status status-${statusSlug(order.status)}`}>{order.status}</span></td>
                      <td>
                        <div className="passenger-row-actions">
                          <button title="View parcel details" onClick={() => setSelectedParcelId(order.id)}>
                            <Eye size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {visibleParcels.length === 0 && (
                    <tr><td colSpan="10" className="passengers-empty">No parcel orders match your filters.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="passengers-pagination">
              <span>Showing {filteredParcels.length ? (currentParcelPage - 1) * pageSize + 1 : 0} – {Math.min(currentParcelPage * pageSize, filteredParcels.length)} of {filteredParcels.length} records</span>
              <div>
                <button disabled={currentParcelPage === 1} onClick={() => setParcelPage(currentParcelPage - 1)}>‹</button>
                {Array.from({ length: parcelTotalPages }, (_, i) => i + 1).map(n => (
                  <button key={n} className={currentParcelPage === n ? "selected" : ""} onClick={() => setParcelPage(n)}>{n}</button>
                ))}
                <button disabled={currentParcelPage === parcelTotalPages} onClick={() => setParcelPage(currentParcelPage + 1)}>›</button>
              </div>
            </div>
          </div>
        </>
      )}

      {selectedPassenger && (
        <PassengerDetailsDrawer
          passenger={selectedPassenger}
          photo={photoFor(selectedPassenger)}
          appRating={appRatingFor(selectedPassenger)}
          parcels={parcels}
          onClose={() => setSelectedPassengerId(null)}
          onEdit={() => {
            setSelectedPassengerId(null);
            setModal({ mode: "edit", passenger: selectedPassenger });
          }}
          onToggleBlock={() => {
            const next = selectedPassenger.status === "Blocked" ? "Active" : "Blocked";
            if (window.confirm(`${next === "Blocked" ? "Block" : "Unblock"} ${selectedPassenger.name}?`)) {
              changeStatus(selectedPassenger.id, next);
            }
          }}
        />
      )}

      {selectedParcel && (
        <ParcelDetailsDrawer
          parcel={selectedParcel}
          onClose={() => setSelectedParcelId(null)}
          onStatusChange={updateParcelStatus}
        />
      )}

      {modal && (
        <PassengerModal
          key={`${modal.mode}-${modal.passenger?.id || "new"}`}
          mode={modal.mode}
          passenger={modal.passenger}
          onClose={() => setModal(null)}
          onSave={saveModal}
        />
      )}
    </div>
  );
}

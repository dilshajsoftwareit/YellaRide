
import React, { useMemo, useState, useEffect } from "react";
import "./Passengers.css";
import { exportTablePdf } from "../../utils/exportPdf";
import {
  X,
  Users,
  UserCheck,
  UserX,
  Clock3,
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
  CalendarDays,
  RotateCcw,
  Phone,
  MapPin,
  Eye,
  MoreHorizontal
} from "lucide-react";

const money = value => `₹${Number(value || 0).toLocaleString("en-IN")}`;
const dateText = value => value ? new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {day:"2-digit",month:"short",year:"numeric"}) : "Not available";

function PassengerDetailsDrawer({passenger, photo, appRating, onClose, onEdit, onToggleBlock}) {
  useEffect(() => {
    const onKey = e => { if(e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  if (!passenger) return null;
  const blocked = passenger.status === "Blocked";
  return (
    <div className="yr-drawer-overlay" onMouseDown={e => {if(e.target === e.currentTarget) onClose();}}>
      <aside className="yr-passenger-drawer" role="dialog" aria-modal="true" aria-label={`Passenger details for ${passenger.name}`}>
        <div className="yr-drawer-top"><h2>Passenger Details</h2><button onClick={onClose} aria-label="Close details"><X size={20}/></button></div>
        <div className="yr-drawer-scroll">
          <div className="yr-drawer-person">
            <img src={photo} alt={`${passenger.name} demo profile`} onError={e=>{e.currentTarget.style.display="none";}} />
            <div><h3>{passenger.name}</h3><span className="yr-drawer-id">{passenger.id}</span><div><span className={`yr-drawer-status ${blocked?"is-blocked":passenger.status==="Active"?"is-active":"is-inactive"}`}>● {passenger.status}</span></div><p>Registered on {dateText(passenger.joined)}</p></div>
          </div>
          <div className="yr-drawer-metrics">
            <div><CarFront size={22}/><strong>{passenger.trips ?? 0}</strong><span>Total Trips</span></div>
            <div><Wallet size={22}/><strong>{money(passenger.wallet)}</strong><span>Wallet Balance</span></div>
            <div><Star size={22}/><strong>{appRating == null ? "—" : `${appRating} / 5`}</strong><span>App Rating Given</span></div>
          </div>
          <section className="yr-drawer-section"><h4><UserRound size={19}/> Personal Information</h4><dl>
            <div><dt>Full Name</dt><dd>{passenger.name}</dd></div>
            <div><dt>Email Address</dt><dd>{passenger.email}</dd></div>
            <div><dt>Phone Number</dt><dd>+91 {passenger.phone}</dd></div>
            <div><dt>City</dt><dd>{passenger.city}</dd></div>
            <div><dt>Joined On</dt><dd>{dateText(passenger.joined)}</dd></div>
          </dl></section>
          <section className="yr-drawer-section"><h4><Smartphone size={19}/> App Information</h4><dl>
            <div><dt>App Rating</dt><dd>{appRating == null ? "Not Rated" : `${appRating} out of 5 stars (demo)`}</dd></div>
            <div><dt>App Feedback</dt><dd>{passenger.appFeedback || "No feedback submitted"}</dd></div>
            <div><dt>App Version</dt><dd>{passenger.appVersion || "Not available"}</dd></div>
            <div><dt>Last Active</dt><dd>{passenger.lastActive || "Not available"}</dd></div>
            <div><dt>Device</dt><dd>{passenger.device || "Not available"}</dd></div>
          </dl></section>
          <p className="yr-drawer-note">Demo profile photos and sample app ratings are placeholders. Real data will come from the Passenger App API.</p>
        </div>
        <div className="yr-drawer-footer"><button className="yr-drawer-block" onClick={onToggleBlock}>{blocked?<ShieldCheck size={17}/>:<Ban size={17}/>} {blocked?"Unblock Account":"Block Account"}</button><button className="yr-drawer-edit" onClick={onEdit}><Pencil size={17}/> Edit Details</button></div>
      </aside>
    </div>
  );
}

const initialPassengers = [
  { id:"PAX-1001", name:"Priya Sharma", email:"priya.sharma@gmail.com", phone:"9876543210", city:"Visakhapatnam", trips:42, wallet:1250, status:"Active", joined:"2026-10-12" },
  { id:"PAX-1002", name:"Arun Kumar", email:"arun.kumar@gmail.com", phone:"9876543211", city:"Gajuwaka", trips:28, wallet:430, status:"Active", joined:"2026-10-14" },
  { id:"PAX-1003", name:"Neha Reddy", email:"neha.reddy@gmail.com", phone:"9876543212", city:"MVP Colony", trips:36, wallet:860, status:"Active", joined:"2026-10-15" },
  { id:"PAX-1004", name:"Rahul Varma", email:"rahul.varma@gmail.com", phone:"9876543213", city:"Vizag City", trips:17, wallet:210, status:"Inactive", joined:"2026-10-10" },
  { id:"PAX-1005", name:"Ananya Das", email:"ananya.das@gmail.com", phone:"9876543214", city:"Madhurawada", trips:63, wallet:2340, status:"Active", joined:"2026-10-08" },
  { id:"PAX-1006", name:"Kiran Rao", email:"kiran.rao@gmail.com", phone:"9876543215", city:"Seethammadhara", trips:12, wallet:0, status:"Blocked", joined:"2026-10-05" },
  { id:"PAX-1007", name:"Sneha Patel", email:"sneha.patel@gmail.com", phone:"9876543216", city:"MVP Colony", trips:31, wallet:740, status:"Active", joined:"2026-11-02" },
  { id:"PAX-1008", name:"Vamsi Teja", email:"vamsi.teja@gmail.com", phone:"9876543217", city:"Gajuwaka", trips:19, wallet:380, status:"Inactive", joined:"2026-11-08" },
  { id:"PAX-1009", name:"Deepa Nair", email:"deepa.nair@gmail.com", phone:"9876543218", city:"Visakhapatnam", trips:54, wallet:1540, status:"Active", joined:"2026-11-12" },
  { id:"PAX-1010", name:"Manoj Reddy", email:"manoj.reddy@gmail.com", phone:"9876543219", city:"Madhurawada", trips:22, wallet:620, status:"Active", joined:"2026-12-01" },
  { id:"PAX-1011", name:"Swathi Devi", email:"swathi.devi@gmail.com", phone:"9876543220", city:"Vizag City", trips:15, wallet:290, status:"Active", joined:"2026-12-04" },
  { id:"PAX-1012", name:"Rohit Verma", email:"rohit.verma@gmail.com", phone:"9876543221", city:"Seethammadhara", trips:8, wallet:100, status:"Blocked", joined:"2026-12-06" }
];

const demoPhotos = [12, 13, 47, 14, 44, 15, 45, 16, 46, 17, 48, 18];
const photoFor = p => p.photo || `https://i.pravatar.cc/150?img=${demoPhotos[Math.max(0, (Number(p.id?.split('-')[1]) || 1001) - 1001) % demoPhotos.length]}`;
const appRatings = {"PAX-1001":4.8,"PAX-1002":4,"PAX-1003":5,"PAX-1005":4.5}; // DEMO ONLY: passenger's rating of the YellaRide app
const appRatingFor = p => p.appRating ?? appRatings[p.id] ?? null;
const formatDate = date => new Date(date + "T00:00:00").toLocaleDateString("en-IN", {
  day:"2-digit", month:"short", year:"numeric"
});

const emptyForm = {
  name:"", email:"", phone:"", city:"Visakhapatnam", status:"Active"
};

function PassengerModal({ passenger, mode, onClose, onSave }) {
  const [form, setForm] = useState(passenger || emptyForm);
  const editable = mode !== "view";

  const update = (key, value) => setForm(prev => ({ ...prev, [key]:value }));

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
    <div className="passenger-modal-overlay" onMouseDown={e => {
      if (e.target === e.currentTarget) onClose();
    }}>
      <section className="passenger-modal" role="dialog" aria-modal="true" aria-label="Passenger details">
        <div className="passenger-modal-header">
          <h2>{mode === "add" ? "Add Passenger" : mode === "edit" ? "Edit Passenger" : "Passenger Details"}</h2>
          <button className="passenger-icon-btn" onClick={onClose} aria-label="Close"><X size={19}/></button>
        </div>
        <form onSubmit={submit}>
          <div className="passenger-form-grid">
            {[
              ["name","Full Name","text"],
              ["email","Email Address","email"],
              ["phone","Phone Number","tel"],
              ["city","City","text"]
            ].map(([key,label,type]) => (
              <label key={key}>
                <span>{label}</span>
                <input
                  type={type}
                  value={form[key] || ""}
                  disabled={!editable}
                  onChange={e => update(key,e.target.value)}
                  required
                />
              </label>
            ))}
            <label>
              <span>Status</span>
              <select value={form.status} disabled={!editable} onChange={e => update("status",e.target.value)}>
                <option>Active</option><option>Inactive</option><option>Blocked</option>
              </select>
            </label>
            {mode !== "add" && (
              <>
                <div className="passenger-readonly"><span>Passenger ID</span><strong>{form.id}</strong></div>
                <div className="passenger-readonly"><span>Total Trips</span><strong>{form.trips}</strong></div>
                <div className="passenger-readonly"><span>Wallet Balance</span><strong>{money(form.wallet)}</strong></div>
              </>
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
      const saved = JSON.parse(localStorage.getItem("yellaride_passengers_v1"));
      return Array.isArray(saved) ? saved : initialPassengers;
    } catch {
      return initialPassengers;
    }
  });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All Status");
  const [city, setCity] = useState("All Cities");
  const [joined, setJoined] = useState("");
  const [dateDraft, setDateDraft] = useState("");
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState(null);
  const [menuId, setMenuId] = useState(null);
  const [selectedPassengerId, setSelectedPassengerId] = useState(null);
  const pageSize = 6;

  const savePassengers = updated => {
    setPassengers(updated);
    localStorage.setItem("yellaride_passengers_v1",JSON.stringify(updated));
  };

  const filtered = useMemo(() => passengers.filter(p => {
    const query = search.toLowerCase().trim();
    const matchesSearch = [p.name,p.id,p.email,p.phone].some(v => String(v).toLowerCase().includes(query));
    const matchesStatus = status === "All Status" || p.status === status;
    const matchesCity = city === "All Cities" || p.city === city;
const matchesDate =
  !joined ||
  String(p.joined || "").slice(0, 10) === joined;
    return matchesSearch && matchesStatus && matchesCity && matchesDate;
  }),[passengers,search,status,city,joined]);

  const totalPages = Math.max(1,Math.ceil(filtered.length/pageSize));
  const currentPage = Math.min(page,totalPages);
  const visible = filtered.slice((currentPage-1)*pageSize,currentPage*pageSize);
  const cities = [...new Set(passengers.map(p => p.city))].sort();

  const resetFilters = () => {
    setSearch("");setStatus("All Status");setCity("All Cities");
    setJoined("");
setDateDraft("");
setPage(1);
  };

  const saveModal = form => {
    savePassengers(passengers.map(p => p.id === form.id ? {...p,...form} : p));
    setModal(null);
  };

  const changeStatus = (id,newStatus) => {
    savePassengers(passengers.map(p => p.id === id ? {...p,status:newStatus} : p));
    setMenuId(null);
  };

  const exportCSV = () => {
    const headers = ["Passenger ID", "Name", "Email", "Phone", "City", "Trips", "Wallet", "Status", "Joined"];
    const rows = filtered.map(p => [
      p.id, p.name, p.email, p.phone, p.city,
      p.trips, `Rs. ${Number(p.wallet || 0).toLocaleString("en-IN")}`, p.status, p.joined
    ]);
    exportTablePdf({
      filename: "YellaRide_Passengers_Report.pdf",
      title: "Passengers Directory Report",
      subtitle: "Registered passenger accounts, trip activity, wallet balance, and account status",
      summary: [
        { label: "Exported Passengers", value: filtered.length },
        { label: "Active", value: filtered.filter(p => p.status === "Active").length },
        { label: "Blocked", value: filtered.filter(p => p.status === "Blocked").length }
      ],
      headers,
      rows,
      landscape: true
    });
  };

  const cards = [
    {label:"Total Passengers",value:passengers.length,icon:Users,tone:"total",detail:"All registered passengers"},
    {label:"Active Passengers",value:passengers.filter(p=>p.status==="Active").length,icon:UserCheck,tone:"active",detail:"Currently active"},
    {label:"New This Month",value:passengers.filter(p=>p.joined.startsWith(new Date().toISOString().slice(0,7))).length,icon:Clock3,tone:"new",detail:"Joined this month"},
    {label:"Blocked / Suspended",value:passengers.filter(p=>p.status==="Blocked").length,icon:UserX,tone:"blocked",detail:"Restricted accounts"}
  ];

  return (
    <div className="passengers-page">
      <div className="passengers-heading">
        <div>
          <h1><Users size={27}/> Passengers Management</h1>
          <p>View, manage and monitor all registered passengers on YellaRide.</p>
        </div>
        <div className="passengers-heading-actions">
          <button className="passenger-secondary-btn" onClick={exportCSV}><Download size={17}/> Export</button>
        </div>
      </div>

      <div className="passengers-kpis">
        {cards.map(card => {
          const Icon=card.icon;
          return (
            <article key={card.label} className={`passengers-kpi passengers-kpi-${card.tone}`}>
              <div className="passengers-kpi-title"><Icon size={23}/><span>{card.label}</span></div>
              <strong>{card.value.toLocaleString("en-IN")}</strong>
              <small>{card.detail}</small>
            </article>
          );
        })}
      </div>

      <div className="passengers-filters">
        <label className="passengers-search">
          <Search size={18}/>
          <input
            value={search}
            onChange={e=>{setSearch(e.target.value);setPage(1);}}
            placeholder="Search by name, phone or passenger ID..."
            aria-label="Search passengers"
          />
        </label>
        <select aria-label="Filter status" value={status} onChange={e=>{setStatus(e.target.value);setPage(1);}}>
          {["All Status","Active","Inactive","Blocked"].map(s=><option key={s}>{s}</option>)}
        </select>
        <select aria-label="Filter city" value={city} onChange={e=>{setCity(e.target.value);setPage(1);}}>
          <option>All Cities</option>
          {cities.map(c=><option key={c}>{c}</option>)}
        </select>
        <div className="passengers-date-filter">
  <input
    type="text"
    placeholder="DD/MM/YYYY"
    aria-label="Filter by joining date"
    value={dateDraft}
    maxLength={10}
    onChange={(e) => {
      const value = e.target.value;
      setDateDraft(value);

      if (value === "") {
        setJoined("");
        setPage(1);
        return;
      }

      const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);

      if (match) {
        const [, dd, mm, yyyy] = match;
        const isoDate = `${yyyy}-${mm}-${dd}`;

        const valid =
          !Number.isNaN(Date.parse(isoDate)) &&
          new Date(`${isoDate}T00:00:00`).getDate() === Number(dd);

        if (valid) {
          setJoined(isoDate);
          setPage(1);
        } else {
          setJoined("");
        }
      } else {
        setJoined("");
      }
    }}
  />
</div>
        <button className="passenger-secondary-btn" onClick={resetFilters}><RotateCcw size={17}/> Reset</button>
      </div>

      <div className="passengers-table-card">
        <div className="passengers-table-scroll">
          <table className="passengers-table">
            <thead><tr>
              <th>#</th><th>Passenger</th><th>Passenger ID</th>
              <th>Phone</th><th>City</th><th>Total Trips</th>
              <th>Wallet Balance</th><th>Status</th><th>Joined On</th><th>Actions</th>
            </tr></thead>
            <tbody>
              {visible.map((p,index)=>(
                <tr key={p.id}>
                  <td>{(currentPage-1)*pageSize+index+1}</td>
                  <td><div className="passenger-person">
                    <img className="passenger-person-avatar passenger-photo" src={photoFor(p)} alt={`${p.name} demo profile`} onError={e=>{e.currentTarget.style.visibility="hidden";}} />
                    <div><strong>{p.name}</strong><small>{p.email}</small></div>
                  </div></td>
                  <td><span className="passenger-id">{p.id}</span></td>
                  <td><span className="passenger-cell-icon"><Phone size={14}/> +91 {p.phone}</span></td>
                  <td><span className="passenger-cell-icon"><MapPin size={14}/> {p.city}</span></td>
                  <td>{p.trips}</td>
                  <td><span className="passenger-cell-icon"><Wallet size={14}/> {money(p.wallet)}</span></td>
                  <td><span className={`passenger-status passenger-status-${p.status.toLowerCase()}`}>● {p.status}</span></td>
                  <td>{formatDate(p.joined)}</td>
                  <td>
                    <div className="passenger-row-actions">
                      <button title="View passenger details" aria-label={`View ${p.name}`} onClick={()=>setSelectedPassengerId(p.id)}><Eye size={16}/></button>
                      <div className="passenger-more-wrap">
                        <button title="More actions" onClick={()=>setMenuId(menuId===p.id?null:p.id)}><MoreHorizontal size={17}/></button>
                        {menuId===p.id && <div className="passenger-more-menu">
                          {["Active","Inactive","Blocked"].filter(s=>s!==p.status).map(s=>(
                            <button key={s} onClick={()=>changeStatus(p.id,s)}>Mark {s}</button>
                          ))}
                        </div>}
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
              {visible.length===0 && <tr><td colSpan="10" className="passengers-empty">No passengers match your filters.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="passengers-pagination">
          <span>Showing {filtered.length ? (currentPage-1)*pageSize+1 : 0} – {Math.min(currentPage*pageSize,filtered.length)} of {filtered.length} passengers</span>
          <div>
            <button disabled={currentPage===1} onClick={()=>setPage(currentPage-1)}>‹</button>
            {Array.from({length:totalPages},(_,i)=>i+1).map(n=>(
              <button key={n} className={currentPage===n?"selected":""} onClick={()=>setPage(n)}>{n}</button>
            ))}
            <button disabled={currentPage===totalPages} onClick={()=>setPage(currentPage+1)}>›</button>
          </div>
        </div>
      </div>

      {selectedPassengerId && (
        <PassengerDetailsDrawer
          passenger={passengers.find(p => p.id === selectedPassengerId)}
          photo={photoFor(passengers.find(p => p.id === selectedPassengerId))}
          appRating={appRatingFor(passengers.find(p => p.id === selectedPassengerId))}
          onClose={()=>setSelectedPassengerId(null)}
          onEdit={()=>{const passenger=passengers.find(p=>p.id===selectedPassengerId);setSelectedPassengerId(null);setModal({mode:"edit",passenger});}}
          onToggleBlock={()=>{const passenger=passengers.find(p=>p.id===selectedPassengerId);const next=passenger.status==="Blocked"?"Active":"Blocked";if(window.confirm(`${next==="Blocked"?"Block":"Unblock"} ${passenger.name}?`))changeStatus(passenger.id,next);}}
        />
      )}
      {modal && <PassengerModal
        key={`${modal.mode}-${modal.passenger?.id||"new"}`}
        mode={modal.mode}
        passenger={modal.passenger}
        onClose={()=>setModal(null)}
        onSave={saveModal}
      />}
    </div>
  );
}


import React, { useEffect, useMemo, useState } from "react";
import {
  ShieldCheck, ShieldAlert, Clock3, CircleCheck,
  CircleX, Search, RotateCcw, Download, Eye,
  X, FileText, CalendarDays, MapPin, Phone,
  Bike, CarFront, Check, AlertTriangle,
  History, Send, RefreshCcw, BellRing,
  Users, MessageSquare, ChevronLeft, ChevronRight,
  CheckCheck, ClipboardList
} from "lucide-react";
import "./DriverKYC.css";
import { exportTablePdf } from "../../utils/exportPdf";

const STORAGE_KEY = "yellaride_kyc_advanced_v1";
const PAGE_SIZE = 6;

const DOC_TYPES = [
  { key: "aadhaar", label: "Aadhaar Card", required: true },
  { key: "pan", label: "PAN Card", required: true },
  { key: "license", label: "Driving Licence", required: true, expires: true },
  { key: "rc", label: "Vehicle RC", required: true, expires: true },
  { key: "insurance", label: "Vehicle Insurance", required: true, expires: true },
  { key: "pollution", label: "Pollution Certificate", required: false, expires: true }
];

const driverNames = [
  ["Ravi Kumar", "Visakhapatnam", "Bike", "Honda Activa 6G", 11, "2026-09-12"],
  ["Kiran Rao", "Gajuwaka", "Auto", "Bajaj RE Compact", 22, "2026-09-18"],
  ["Arjun Reddy", "MVP Colony", "Cab", "Maruti Suzuki Dzire", 33, "2026-09-22"],
  ["Suresh Naidu", "Madhurawada", "Bike", "TVS Jupiter", 44, "2026-10-04"],
  ["Manoj Varma", "Seethammadhara", "Auto", "Piaggio Ape Auto DX", 55, "2026-10-10"],
  ["Vamsi Krishna", "Visakhapatnam", "Cab", "Hyundai Aura", 66, "2026-10-14"],
  ["Rahul Sharma", "Gajuwaka", "Bike", "Hero Splendor Plus", 77, "2026-11-02"],
  ["Prakash Reddy", "MVP Colony", "Auto", "Mahindra Treo", 82, "2026-11-08"],
  ["Ajay Kumar", "Madhurawada", "Cab", "Tata Tigor", 19, "2026-11-15"],
  ["Naveen Babu", "Visakhapatnam", "Bike", "Suzuki Access 125", 29, "2026-12-01"],
  ["Ramesh Yadav", "Seethammadhara", "Auto", "Bajaj RE Diesel", 39, "2026-12-05"],
  ["Sanjay Patel", "Gajuwaka", "Cab", "Maruti Suzuki WagonR", 49, "2026-12-08"]
];

const seedStatuses = [
  ["Approved","Approved","Approved","Approved","Approved","Approved"],
  ["Approved","Approved","Approved","Approved","Approved","Missing"],
  ["Approved","Approved","Approved","Approved","Approved","Approved"],
  ["Approved","Pending","Pending","Missing","Missing","Missing"],
  ["Approved","Approved","Approved","Approved","Approved","Missing"],
  ["Rejected","Approved","Rejected","Pending","Missing","Missing"],
  ["Approved","Approved","Approved","Approved","Approved","Approved"],
  ["Pending","Pending","Approved","Pending","Missing","Missing"],
  ["Approved","Approved","Approved","Approved","Approved","Approved"],
  ["Approved","Pending","Missing","Missing","Missing","Missing"],
  ["Missing","Missing","Missing","Missing","Missing","Missing"],
  ["Rejected","Rejected","Pending","Missing","Missing","Missing"]
];

const dateOffset = days => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
};

const formatDate = value => {
  if (!value) return "—";
  const d = new Date(`${value}T00:00:00`);
  return Number.isNaN(d.getTime()) ? value :
    d.toLocaleDateString("en-IN", {
      day: "2-digit", month: "short", year: "numeric"
    });
};

const daysUntil = value => {
  if (!value) return null;
  const target = new Date(`${value}T00:00:00`);
  const now = new Date(`${dateOffset(0)}T00:00:00`);
  return Math.round((target - now) / 86400000);
};

const statusSlug = value =>
  String(value).toLowerCase().replace(/\s+/g, "-");

function createSeed() {
  return driverNames.map((row, index) => {
    const [name, city, vehicle, model, photo, joined] = row;

    const docs = Object.fromEntries(
      DOC_TYPES.map((type, i) => {
        const status = seedStatuses[index][i];
        const expiryDays =
          index === 6 ? 20 :
          index === 8 && i === 4 ? -5 :
          index === 5 ? 15 : 240 + i * 25;

        return [type.key, {
          status,
          number: status === "Missing" ? "" :
            type.key === "aadhaar" ? "XXXX XXXX 1234" :
            type.key === "pan" ? "ABCDE1234F" :
            `${type.key.toUpperCase()}-${1001 + index}`,
          uploaded: status === "Missing" ? "" : dateOffset(-8),
          expiry: type.expires && status !== "Missing"
            ? dateOffset(expiryDays) : "",
          reason: status === "Rejected"
            ? "Document details are unclear. Please resubmit."
            : "",
          history: []
        }];
      })
    );

    return {
      id: `DRV-${1001 + index}`,
      name,
      city,
      vehicle,
      model,
      photo: `https://randomuser.me/api/portraits/men/${photo}.jpg`,
      phone: `987650${String(1001 + index)}`,
      joined,
      submitted: dateOffset(-(index % 6 + 1)),
      docs,
      notifications: []
    };
  });
}

function documentIssue(doc, type) {
  if (doc.status === "Missing") return "Missing";
  if (doc.status === "Rejected") return "Rejected";
  if (doc.status === "Pending") return "Pending";

  if (type.expires && doc.expiry) {
    const days = daysUntil(doc.expiry);
    if (days < 0) return "Expired";
    if (days <= 30) return "Expiring Soon";
  }

  return doc.status;
}

function getOverall(driver) {
  const mandatory = DOC_TYPES.filter(t => t.required);
  const results = mandatory.map(t =>
    documentIssue(driver.docs[t.key], t)
  );

  if (results.includes("Rejected")) return "Rejected";
  if (results.includes("Expired")) return "Expired";
  if (results.every(s => s === "Approved" || s === "Expiring Soon")) {
    return "Verified";
  }
  if (results.every(s => s === "Missing")) return "Awaiting Upload";
  return "Pending Review";
}

function getMissing(driver) {
  return DOC_TYPES.filter(t =>
    t.required && driver.docs[t.key].status === "Missing"
  );
}

function getIssues(driver) {
  return DOC_TYPES.filter(t => {
    const result = documentIssue(driver.docs[t.key], t);
    return [
      "Missing", "Rejected", "Expired", "Expiring Soon"
    ].includes(result);
  });
}

function getProgress(driver) {
  const mandatory = DOC_TYPES.filter(t => t.required);
  const approved = mandatory.filter(t => {
    const result = documentIssue(driver.docs[t.key], t);
    return result === "Approved" || result === "Expiring Soon";
  }).length;

  return { approved, total: mandatory.length };
}

function Badge({ value }) {
  return (
    <span className={`kyc2-badge kyc2-${statusSlug(value)}`}>
      {value}
    </span>
  );
}

function Avatar({ driver, large = false }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => setFailed(false), [driver.photo]);

  return failed ? (
    <div className={`kyc2-avatar kyc2-fallback ${large ? "large" : ""}`}>
      {driver.name.split(" ").slice(0, 2).map(x => x[0]).join("")}
    </div>
  ) : (
    <img
      className={`kyc2-avatar ${large ? "large" : ""}`}
      src={driver.photo}
      alt={driver.name}
      onError={() => setFailed(true)}
    />
  );
}

function VehicleIcon({ type }) {
  if (type === "Bike") return <Bike size={19} />;
  if (type === "Auto") return <span style={{fontSize: 20}}>🛺</span>;
  return <CarFront size={19} />;
}

const DEMO_DOC_SIDES = {
  aadhaar: ["Front", "Back"],
  pan: ["Front"],
  license: ["Front", "Back"],
  rc: ["Front", "Back"],
  insurance: ["Certificate"],
  pollution: ["Certificate"]
};

function createDemoDocument(type, side, driver) {
  const title = {
    aadhaar: "Identity Card",
    pan: "Tax Identity Card",
    license: "Driving Licence",
    rc: "Vehicle Registration",
    insurance: "Vehicle Insurance",
    pollution: "Emission Certificate"
  }[type] || "Document";

  const safe = value => String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg"
      width="760" height="470" viewBox="0 0 760 470">
      <rect width="760" height="470" rx="22" fill="#f8fbff"/>
      <rect width="760" height="92" rx="22" fill="#123b80"/>
      <text x="35" y="53" font-size="25"
        font-family="Arial" font-weight="bold" fill="white">
        YELLARIDE - DEMO DOCUMENT
      </text>
      <text x="35" y="125" font-size="25"
        font-family="Arial" font-weight="bold" fill="#132b4b">
        ${safe(title)} - ${safe(side)}
      </text>
      <rect x="35" y="154" width="690" height="225"
        rx="16" fill="#e8f0fc" stroke="#c8d9ef"/>
      <text x="60" y="208" font-size="21"
        font-family="Arial" fill="#334155">
        Driver: ${safe(driver.name)}
      </text>
      <text x="60" y="254" font-size="21"
        font-family="Arial" fill="#334155">
        Driver ID: ${safe(driver.id)}
      </text>
      <text x="60" y="300" font-size="20"
        font-family="Arial" fill="#334155">
        Sample reference: DEMO-XXXX-1234
      </text>
      <text x="60" y="348" font-size="17"
        font-family="Arial" fill="#64748b">
        Fictional data - not an official document
      </text>
      <text x="380" y="430" text-anchor="middle"
        font-size="48" font-weight="bold"
        font-family="Arial" fill="#d43b50" opacity=".8">
        DEMO ONLY
      </text>
    </svg>
  `;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function DemoDocumentPreview({ type, driver }) {
  const sides = DEMO_DOC_SIDES[type] || ["Front"];
  const [activeSide, setActiveSide] = React.useState(sides[0]);
  const [zoom, setZoom] = React.useState(false);

  React.useEffect(() => {
    setActiveSide(sides[0]);
    setZoom(false);
  }, [type, driver.id]);

  const image = createDemoDocument(type, activeSide, driver);

  return (
    <div className="kyc-preview-section">
      <div className="kyc-preview-grid">
        {sides.map(side => (
          <button
            type="button"
            key={side}
            className={`kyc-preview-item ${
              activeSide === side ? "selected" : ""
            }`}
            onClick={() => setActiveSide(side)}
          >
            <img
              src={createDemoDocument(type, side, driver)}
              alt={`${type} ${side} demo`}
            />
            <strong>{side} Side</strong>
          </button>
        ))}
      </div>

      <button
        type="button"
        className="kyc-preview-zoom"
        onClick={() => setZoom(true)}
      >
        View {activeSide} Full Size
      </button>

      {zoom && (
        <div
          className="kyc-preview-lightbox"
          onClick={() => setZoom(false)}
          role="presentation"
        >
          <div
            className="kyc-preview-lightbox-content"
            onClick={e => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoom(false)}
            >
              Close Preview ✕
            </button>
            <img src={image} alt={`${type} ${activeSide}`} />
          </div>
        </div>
      )}
    </div>
  );
}


export default function DriverKYC() {
  const [drivers, setDrivers] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return Array.isArray(saved) && saved.length
        ? saved : createSeed();
    } catch {
      return createSeed();
    }
  });

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [city, setCity] = useState("All Cities");
  const [tab, setTab] = useState("All Applications");
  const [selectedIds, setSelectedIds] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState(null);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [historyKey, setHistoryKey] = useState(null);
  const [drawerTab, setDrawerTab] = useState("documents");
const [activeDocument, setActiveDocument] = useState("aadhaar");
const [verificationChecks, setVerificationChecks] = useState({});
  const [notice, setNotice] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(drivers));
    } catch (error) {
      console.warn("KYC demo data could not be saved", error);
    }
  }, [drivers]);

  const selected = drivers.find(d => d.id === selectedId);

  const stats = useMemo(() => ({
    total: drivers.length,
    verified: drivers.filter(d => getOverall(d) === "Verified").length,
    pending: drivers.filter(d =>
      ["Pending Review", "Awaiting Upload"].includes(getOverall(d))
    ).length,
    rejected: drivers.filter(d =>
      ["Rejected", "Expired"].includes(getOverall(d))
    ).length,
    missing: drivers.filter(d => getMissing(d).length > 0).length,
    expiring: drivers.filter(d =>
      DOC_TYPES.some(t => {
        const result = documentIssue(d.docs[t.key], t);
        return result === "Expiring Soon" || result === "Expired";
      })
    ).length
  }), [drivers]);

  const filtered = useMemo(() => drivers.filter(d => {
    const q = search.trim().toLowerCase();
    const matchesSearch = [
      d.name, d.id, d.phone, d.city, d.model, d.vehicle
    ].some(v => String(v).toLowerCase().includes(q));

    const overall = getOverall(d);

    const matchesTab =
      tab === "All Applications" ||
      (tab === "Missing Uploads" && getMissing(d).length > 0) ||
      (tab === "Expiry Alerts" && DOC_TYPES.some(t =>
        ["Expired", "Expiring Soon"].includes(
          documentIssue(d.docs[t.key], t)
        )
      )) ||
      (tab === "Verified" && overall === "Verified");

    return matchesSearch &&
      matchesTab &&
      (filter === "All" || overall === filter) &&
      (city === "All Cities" || d.city === city);
  }), [drivers, search, filter, city, tab]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const updateDoc = (driverId, key, status, note = "") => {
    setDrivers(prev => prev.map(d => {
      if (d.id !== driverId) return d;

      const old = d.docs[key];
      const updated = {
        ...old,
        status,
        reason: note,
        uploaded: status === "Pending" ? dateOffset(0) : old.uploaded,
        history: [
          ...(old.history || []),
          {
            status,
            note,
            by: "Admin User",
            time: new Date().toLocaleString("en-IN")
          }
        ]
      };

      return {
        ...d,
        submitted: status === "Pending" ? dateOffset(0) : d.submitted,
        docs: { ...d.docs, [key]: updated }
      };
    }));
    setNotice(`Document marked as ${status}.`);
  };

  const createMessage = driver => {
    const issues = getIssues(driver);
    const names = issues.map(t => t.label).join(", ");

    return `Hello ${driver.name}, this is YellaRide. ` +
      `Your driver KYC requires attention. ` +
      `Please upload or update the following documents: ${names}. ` +
      `Open the YellaRide Driver App > Profile > KYC Documents ` +
      `and complete the required steps. Thank you.`;
  };

  const sendDemoNotifications = (ids, customText = "") => {
    let count = 0;
    const now = new Date().toLocaleString("en-IN");

    setDrivers(prev => prev.map(d => {
      if (!ids.includes(d.id)) return d;
      const text = customText || createMessage(d);
      if (!text.trim()) return d;
      count++;
      return {
        ...d,
        notifications: [
          {
            id: `MSG-${Date.now()}-${d.id}`,
            text,
            date: now,
            channel: "In-App (Demo)",
            status: "Demo Queued"
          },
          ...(d.notifications || [])
        ]
      };
    }));

    setSelectedIds([]);
    setModal(null);
    setMessage("");
    setNotice(`${ids.length} demo notification(s) recorded. No real messages were sent.`);
  };

  const openReminder = ids => {
    const driver = drivers.find(d => d.id === ids[0]);
    setMessage(ids.length === 1 && driver
      ? createMessage(driver)
      : "Hello, this is YellaRide. Your driver KYC has missing or outdated documents. Please open the YellaRide Driver App > Profile > KYC Documents and complete your verification.");
    setModal({ type: "reminder", ids });
  };

  const exportCSV = () => {
    const header = [
      "Driver ID", "Driver", "Phone", "City", "Vehicle",
      "KYC Status", "Missing Documents", "Joined", "Submitted"
    ];
    const rows = filtered.map(d => [
      d.id, d.name, d.phone, d.city, d.model,
      getOverall(d), getMissing(d).map(t => t.label).join(", ") || "None",
      d.joined, d.submitted || "-"
    ]);

    exportTablePdf({
      filename: "YellaRide_Driver_KYC_Report.pdf",
      title: "Driver KYC Verification Report",
      subtitle: "Driver document compliance, verification progress, and pending uploads",
      summary: [
        { label: "Total Applications", value: stats.total },
        { label: "Verified Drivers", value: stats.verified },
        { label: "Pending Review", value: stats.pending },
        { label: "Rejected / Expired", value: stats.rejected }
      ],
      headers: header,
      rows,
      landscape: true
    });
  };

  const toggleSelection = id => {
    setSelectedIds(prev =>
      prev.includes(id)
        ? prev.filter(x => x !== id)
        : [...prev, id]
    );
  };

  const allVisibleSelected = visible.length > 0 &&
    visible.every(d => selectedIds.includes(d.id));

  const toggleVisible = () => {
    const ids = visible.map(d => d.id);
    setSelectedIds(prev => allVisibleSelected
      ? prev.filter(id => !ids.includes(id))
      : [...new Set([...prev, ...ids])]
    );
  };

  const tabs = [
    ["All Applications", stats.total],
    ["Missing Uploads", stats.missing],
    ["Expiry Alerts", stats.expiring],
    ["Verified", stats.verified]
  ];

  return (
    <div className="kyc2-page">
      <div className="kyc2-heading">
        <div>
          <h1><ShieldCheck size={26} /> Driver KYC Verification</h1>
          <p>Verify driver documents, monitor compliance and manage upload reminders.</p>
        </div>
        <div className="kyc2-heading-actions">
          <button className="kyc2-outline" onClick={exportCSV}>
            <Download size={16}/> Export
          </button>
          <button className="kyc2-primary" onClick={() =>
            openReminder(drivers.filter(d => getIssues(d).length).map(d => d.id))
          } disabled={!drivers.some(d => getIssues(d).length)}>
            <BellRing size={16}/> Notify Pending Drivers
          </button>
        </div>
      </div>

      <div className="kyc2-kpis">
        {[
          ["Total Applications", stats.total, Users, "blue", "All registered KYC records"],
          ["Verified Drivers", stats.verified, CircleCheck, "green", "Approved mandatory documents"],
          ["Pending Review", stats.pending, Clock3, "orange", "Pending or missing uploads"],
          ["Rejected / Expired", stats.rejected, ShieldAlert, "red", "Requires corrective action"]
        ].map(([label, value, Icon, tone, detail]) => (
          <article key={label} className={`kyc2-kpi ${tone}`}>
            <div className="kyc2-kpi-top">
              <span>{label}</span><Icon size={24}/>
            </div>
            <strong>{value}</strong>
            <small>{detail}</small>
          </article>
        ))}
      </div>

      <div className="kyc2-summary-grid">
        <div className="kyc2-summary-main">
          <div className="kyc2-summary-title">
            <div>
              <h3><ClipboardList size={18}/> Verification Overview</h3>
              <p>Current document verification progress</p>
            </div>
            <Badge value="Live Demo" />
          </div>
          <div className="kyc2-progress-stats">
            <div><strong>{stats.verified}</strong><span>Verified</span></div>
            <div><strong>{stats.pending}</strong><span>Pending</span></div>
            <div><strong>{stats.rejected}</strong><span>Rejected / Expired</span></div>
          </div>
          <div className="kyc2-overall-track">
            <span style={{width: `${stats.total ? stats.verified / stats.total * 100 : 0}%`}} />
          </div>
          <p className="kyc2-summary-caption">
            {stats.total ? Math.round(stats.verified / stats.total * 100) : 0}% of driver applications are verified.
          </p>
        </div>

        <div className="kyc2-alert-card">
          <div className="kyc2-alert-icon"><FileText size={21}/></div>
          <div>
            <small>Missing Document Uploads</small>
            <strong>{stats.missing}</strong>
            <p>Drivers have mandatory documents to upload.</p>
            <button onClick={() => { setTab("Missing Uploads"); setPage(1); }}>
              View Drivers
            </button>
          </div>
        </div>

        <div className="kyc2-alert-card expiry">
          <div className="kyc2-alert-icon"><AlertTriangle size={21}/></div>
          <div>
            <small>Document Expiry Alerts</small>
            <strong>{stats.expiring}</strong>
            <p>Drivers have expired or soon-expiring documents.</p>
            <button onClick={() => { setTab("Expiry Alerts"); setPage(1); }}>
              View Alerts
            </button>
          </div>
        </div>
      </div>

      <div className="kyc2-main-card">
        <div className="kyc2-card-heading">
          <h2><ShieldCheck size={19}/> Driver KYC Applications</h2>
          <span>{filtered.length} records</span>
        </div>

        <div className="kyc2-tabs">
          {tabs.map(([label, count]) => (
            <button key={label}
              className={tab === label ? "active" : ""}
              onClick={() => { setTab(label); setPage(1); }}>
              {label} <span>{count}</span>
            </button>
          ))}
        </div>

        <div className="kyc2-filters">
          <label className="kyc2-search">
            <Search size={17}/>
            <input value={search}
              placeholder="Search name, driver ID, phone or vehicle..."
              onChange={e => { setSearch(e.target.value); setPage(1); }}/>
          </label>

          <select value={filter}
            onChange={e => { setFilter(e.target.value); setPage(1); }}>
            {["All", "Verified", "Pending Review", "Awaiting Upload",
              "Rejected", "Expired"].map(s =>
              <option key={s} value={s}>{s === "All" ? "All Status" : s}</option>
            )}
          </select>

          <select value={city}
            onChange={e => { setCity(e.target.value); setPage(1); }}>
            <option>All Cities</option>
            {[...new Set(drivers.map(d => d.city))].sort().map(c =>
              <option key={c}>{c}</option>
            )}
          </select>

          <button className="kyc2-outline" onClick={() => {
            setSearch(""); setFilter("All"); setCity("All Cities");
            setTab("All Applications"); setPage(1);
          }}>
            <RotateCcw size={16}/> Reset
          </button>
        </div>

        {selectedIds.length > 0 && (
          <div className="kyc2-bulk">
            <strong>{selectedIds.length} selected</strong>
            <button onClick={() => openReminder(selectedIds)}>
              <Send size={15}/> Send Demo Reminder
            </button>
            <button onClick={() => setSelectedIds([])}>Clear</button>
          </div>
        )}

        <div className="kyc2-table-scroll">
          <table className="kyc2-table">
            <thead>
              <tr>
                <th>
                  <input type="checkbox"
                    aria-label="Select visible drivers"
                    checked={allVisibleSelected}
                    onChange={toggleVisible}/>
                </th>
                <th>Driver</th>
                <th>Driver ID</th>
                <th>Vehicle</th>
                <th>Documents</th>
                <th>KYC Status</th>
                <th>Issues</th>
                <th>Submitted</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map(d => {
                const progress = getProgress(d);
                const issues = getIssues(d);
                return (
                  <tr key={d.id}>
                    <td>
                      <input type="checkbox"
                        aria-label={`Select ${d.name}`}
                        checked={selectedIds.includes(d.id)}
                        onChange={() => toggleSelection(d.id)}/>
                    </td>
                    <td>
                      <div className="kyc2-person">
                        <Avatar driver={d}/>
                        <div><strong>{d.name}</strong><small>{d.city}</small></div>
                      </div>
                    </td>
                    <td><span className="kyc2-id">{d.id}</span></td>
                    <td>
                      <div className="kyc2-vehicle">
                        <span><VehicleIcon type={d.vehicle}/></span>
                        <div><strong>{d.model}</strong><small>{d.vehicle}</small></div>
                      </div>
                    </td>
                    <td>
                      <div className="kyc2-doc-count">
                        <strong>{progress.approved}/{progress.total} Approved</strong>
                        <div className="kyc2-mini-track">
                          <span style={{width: `${progress.approved / progress.total * 100}%`}}/>
                        </div>
                      </div>
                    </td>
                    <td><Badge value={getOverall(d)}/></td>
                    <td>
                      {issues.length ? (
                        <span className="kyc2-issue-count">
                          <AlertTriangle size={14}/> {issues.length} issue(s)
                        </span>
                      ) : <span className="kyc2-no-issues">No issues</span>}
                    </td>
                    <td>{formatDate(d.submitted)}</td>
                    <td>
                      <div className="kyc2-actions">
                        <button title="Review KYC"
                          onClick={() => setSelectedId(d.id)}>
                          <Eye size={17}/>
                        </button>
                        <button title="Send reminder"
                          onClick={() => openReminder([d.id])}>
                          <MessageSquare size={17}/>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!visible.length && (
                <tr><td colSpan={9} className="kyc2-empty">
                  No matching KYC records found.
                </td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="kyc2-pagination">
          <span>
            Showing {filtered.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0}
            {"–"}{Math.min(currentPage * PAGE_SIZE, filtered.length)}
            {" of "}{filtered.length}
          </span>
          <div>
            <button disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}>
              <ChevronLeft size={17}/>
            </button>
            {Array.from({length: totalPages}, (_, i) => i + 1).map(n =>
              <button key={n}
                className={currentPage === n ? "active" : ""}
                onClick={() => setPage(n)}>{n}</button>
            )}
            <button disabled={currentPage === totalPages}
              onClick={() => setPage(currentPage + 1)}>
              <ChevronRight size={17}/>
            </button>
          </div>
        </div>
      </div>

      {notice && (
        <div className="kyc2-toast">
          <CheckCheck size={18}/>{notice}
          <button onClick={() => setNotice("")}><X size={15}/></button>
        </div>
      )}

     
{selected && (() => {
  const activeType = DOC_TYPES.find(
    item => item.key === activeDocument
  ) || DOC_TYPES[0];

  const doc = selected.docs[activeType.key];
  const result = documentIssue(doc, activeType);
  const progress = getProgress(selected);
  const checks = verificationChecks[
    `${selected.id}-${activeType.key}`
  ] || [false, false, false, false];

  const checklist = [
    "Front image is clear and readable",
    activeType.key === "pan" ||
    activeType.key === "insurance" ||
    activeType.key === "pollution"
      ? "All required information is readable"
      : "Back image is clear and readable",
    "Document details match driver information",
    "Document is valid and not expired"
  ];

  const canApprove =
    doc.status === "Pending" &&
    checks.every(Boolean) &&
    result !== "Expired";

  const allHistory = DOC_TYPES.flatMap(type =>
    (selected.docs[type.key].history || []).map((entry, index) => ({
      ...entry,
      document: type.label,
      key: `${type.key}-${index}`
    }))
  ).reverse();

  const docIcons = {
    aadhaar: <ShieldCheck size={19} />,
    pan: <FileText size={19} />,
    license: <FileText size={19} />,
    rc: <CarFront size={19} />,
    insurance: <ShieldCheck size={19} />,
    pollution: <FileText size={19} />
  };

  return (
    <div
      className="kyc2-overlay"
      onMouseDown={e => {
        if (e.target === e.currentTarget) {
          setSelectedId(null);
        }
      }}
    >
      <aside
        className="kyc2-drawer kyc3-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Driver KYC Review"
      >
        <div className="kyc2-drawer-head">
          <div>
            <h2>Driver KYC Review</h2>
            <small>Document verification and approval</small>
          </div>

          <button
            type="button"
            onClick={() => setSelectedId(null)}
            aria-label="Close review"
          >
            <X size={19} />
          </button>
        </div>

        <div className="kyc2-drawer-body kyc3-body">
          {/* DRIVER PROFILE */}
          <div className="kyc3-profile">
            <Avatar driver={selected} large />

            <div className="kyc3-profile-info">
              <div className="kyc3-name">
                <strong>{selected.name}</strong>
                <span className="kyc2-id">{selected.id}</span>
              </div>

              <p>
                <Phone size={13} />
                +91 {selected.phone}
              </p>

              <p>
                <MapPin size={13} />
                {selected.city}
              </p>
            </div>

            <div className="kyc3-vehicle">
              <Badge value={getOverall(selected)} />
              <strong>{selected.model}</strong>
              <small>{selected.vehicle}</small>
            </div>
          </div>

          {/* SUMMARY */}
          <div className="kyc3-summary">
            <div>
              <CalendarDays size={16} />
              <span>
                <small>Joined On</small>
                <strong>{formatDate(selected.joined)}</strong>
              </span>
            </div>

            <div>
              <FileText size={16} />
              <span>
                <small>Last Submission</small>
                <strong>{formatDate(selected.submitted)}</strong>
              </span>
            </div>

            <div>
              <ShieldCheck size={16} />
              <span>
                <small>KYC Progress</small>
                <strong>
                  {progress.approved} / {progress.total}
                  {" "}
                  ({Math.round(
                    progress.approved / progress.total * 100
                  )}%)
                </strong>
              </span>
            </div>
          </div>

          {/* THREE MAIN TABS */}
          <div className="kyc3-main-tabs">
            <button
              type="button"
              className={
                drawerTab === "documents" ? "active" : ""
              }
              onClick={() => setDrawerTab("documents")}
            >
              <FileText size={15} />
              Documents ({DOC_TYPES.length})
            </button>

            <button
              type="button"
              className={
                drawerTab === "history" ? "active" : ""
              }
              onClick={() => setDrawerTab("history")}
            >
              <History size={15} />
              Verification History
            </button>

            <button
              type="button"
              className={
                drawerTab === "notifications" ? "active" : ""
              }
              onClick={() => setDrawerTab("notifications")}
            >
              <BellRing size={15} />
              Notifications ({(selected.notifications || []).length})
            </button>
          </div>

          {/* DOCUMENTS TAB */}
          {drawerTab === "documents" && (
            <>
              {/* SIX DOCUMENT BOXES */}
              <div className="kyc3-document-nav">
                {DOC_TYPES.map(type => {
                  const item = selected.docs[type.key];
                  const status = documentIssue(item, type);

                  return (
                    <button
                      key={type.key}
                      type="button"
                      className={`kyc3-document-box ${
                        activeDocument === type.key ? "active" : ""
                      }`}
                      onClick={() => setActiveDocument(type.key)}
                    >
                      {docIcons[type.key]}

                      <strong>
                        {type.key === "aadhaar" ? "Aadhaar" :
                         type.key === "license" ? "Licence" :
                         type.key === "insurance" ? "Insurance" :
                         type.key === "pollution" ? "Pollution" :
                         type.key.toUpperCase()}
                      </strong>

                      {status === "Approved" ? (
                        <Check size={15} className="kyc3-ok" />
                      ) : status === "Pending" ||
                        status === "Expiring Soon" ? (
                        <Clock3 size={15} className="kyc3-pending" />
                      ) : status === "Missing" ? (
                        <span className="kyc3-missing">—</span>
                      ) : (
                        <X size={15} className="kyc3-error" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* SELECTED DOCUMENT */}
              <div className="kyc3-selected-document">
                <div className="kyc3-document-title">
                  <div>
                    {docIcons[activeType.key]}
                    <strong>{activeType.label}</strong>
                    <span className="kyc3-required">
                      {activeType.required
                        ? "Mandatory"
                        : "Optional"}
                    </span>
                  </div>

                  <Badge value={result} />
                </div>

                {doc.status !== "Missing" ? (
                  <DemoDocumentPreview
                    key={`${selected.id}-${activeType.key}`}
                    type={activeType.key}
                    driver={selected}
                  />
                ) : (
                  <div className="kyc3-no-upload">
                    <FileText size={32} />
                    <strong>Document not uploaded</strong>
                    <p>
                      The driver must upload this document
                      through the Driver App.
                    </p>
                  </div>
                )}

                <div className="kyc3-document-meta">
                  <div>
                    <small>Document Number</small>
                    <strong>
                      {doc.number || "Not Uploaded"}
                    </strong>
                  </div>

                  <div>
                    <small>Uploaded On</small>
                    <strong>
                      {formatDate(doc.uploaded)}
                    </strong>
                  </div>

                  <div>
                    <small>Valid Till</small>
                    <strong>
                      {activeType.expires
                        ? formatDate(doc.expiry)
                        : "—"}
                    </strong>
                  </div>
                </div>

                {doc.reason && (
                  <p className="kyc2-reason">
                    Reason: {doc.reason}
                  </p>
                )}

                {/* VERIFICATION CHECKLIST */}
                {doc.status === "Pending" && (
                  <div className="kyc3-checklist">
                    <h4>Verification Checklist</h4>

                    {checklist.map((label, index) => (
                      <label key={index}>
                        <input
                          type="checkbox"
                          checked={checks[index]}
                          onChange={e => {
                            const key =
                              `${selected.id}-${activeType.key}`;

                            setVerificationChecks(prev => {
                              const previous =
                                prev[key] ||
                                [false, false, false, false];

                              return {
                                ...prev,
                                [key]: previous.map((value, i) =>
                                  i === index
                                    ? e.target.checked
                                    : value
                                )
                              };
                            });
                          }}
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                )}

                {/* DOCUMENT ACTIONS */}
                <div className="kyc3-document-actions">
                  <button
                    type="button"
                    className="kyc3-approve"
                    disabled={!canApprove}
                    onClick={() => {
                      updateDoc(
                        selected.id,
                        activeType.key,
                        "Approved",
                        "Verified using the demo checklist"
                      );

                      setVerificationChecks(prev => ({
                        ...prev,
                        [`${selected.id}-${activeType.key}`]:
                          [false, false, false, false]
                      }));
                    }}
                  >
                    <Check size={15} />
                    Approve Document
                  </button>

                  <button
                    type="button"
                    className="kyc3-reject"
                    disabled={doc.status === "Missing"}
                    onClick={() => {
                      setReason("");
                      setModal({
                        type: "reject",
                        driverId: selected.id,
                        docKey: activeType.key
                      });
                    }}
                  >
                    <X size={15} />
                    Reject Document
                  </button>

                  <button
                    type="button"
                    className="kyc3-resubmit"
                    onClick={() => {
                      openReminder([selected.id]);
                    }}
                  >
                    <RefreshCcw size={15} />
                    Request Resubmission
                  </button>
                </div>

                {["Missing", "Rejected"].includes(doc.status) && (
                  <button
                    type="button"
                    className="kyc3-simulate"
                    onClick={() => {
                      updateDoc(
                        selected.id,
                        activeType.key,
                        "Pending",
                        "Demo document upload received"
                      );
                    }}
                  >
                    Simulate Driver Upload (Demo)
                  </button>
                )}
              </div>
            </>
          )}

          {/* VERIFICATION HISTORY TAB */}
          {drawerTab === "history" && (
            <div className="kyc3-tab-panel">
              <h3>Verification History</h3>
              <p>
                Review actions recorded for this driver.
              </p>

              {allHistory.length ? (
                allHistory.map(entry => (
                  <div
                    key={entry.key}
                    className="kyc3-history-item"
                  >
                    <div>
                      <History size={17} />
                      <strong>{entry.document}</strong>
                    </div>

                    <Badge value={entry.status} />

                    <small>
                      {entry.by} • {entry.time}
                    </small>

                    {entry.note && <p>{entry.note}</p>}
                  </div>
                ))
              ) : (
                <div className="kyc3-empty">
                  <History size={28} />
                  <strong>No verification history yet</strong>
                  <p>
                    Approval and rejection actions will appear here.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* NOTIFICATIONS TAB */}
          {drawerTab === "notifications" && (
            <div className="kyc3-tab-panel">
              <div className="kyc3-notification-heading">
                <div>
                  <h3>Notifications & Reminders</h3>
                  <p>
                    KYC upload reminders recorded for this driver.
                  </p>
                </div>
              </div>

              <button
                type="button"
                className="kyc2-primary"
                onClick={() => openReminder([selected.id])}
              >
                <Send size={15} />
                Prepare Reminder
              </button>

              <div className="kyc2-notification-history">
                {(selected.notifications || []).length ? (
                  selected.notifications.map(item => (
                    <div key={item.id}>
                      <strong>
                        <BellRing size={15} />
                        {item.status}
                      </strong>

                      <small>
                        {item.date} • {item.channel}
                      </small>

                      <p>{item.text}</p>
                    </div>
                  ))
                ) : (
                  <div className="kyc3-empty">
                    <BellRing size={28} />
                    <strong>No reminders recorded</strong>
                    <p>
                      Prepare a reminder to add it to
                      this driver's demo notification history.
                    </p>
                  </div>
                )}
              </div>

              <p className="kyc2-demo-note">
                Demo only. Reminders are saved locally;
                no SMS or push notification is sent.
              </p>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
})()}

      {modal && (
        <div className="kyc2-modal-overlay">
          <div className="kyc2-modal" role="dialog" aria-modal="true">
            <div className="kyc2-modal-head">
              <h3>
                {modal.type === "reject"
                  ? "Reject KYC Document"
                  : "Send Driver Reminder"}
              </h3>
              <button onClick={() => setModal(null)}><X size={19}/></button>
            </div>

            {modal.type === "reject" ? (
              <>
                <p>Provide a reason the driver can use to correct the document.</p>
                <textarea value={reason} rows={5}
                  placeholder="Example: Uploaded image is blurry. Please upload a clear document."
                  onChange={e => setReason(e.target.value)}/>
                <div className="kyc2-modal-actions">
                  <button className="kyc2-outline"
                    onClick={() => setModal(null)}>Cancel</button>
                  <button className="kyc2-danger"
                    disabled={!reason.trim()}
                    onClick={() => {
                      updateDoc(modal.driverId, modal.docKey, "Rejected", reason.trim());
                      setModal(null);
                      setReason("");
                    }}>
                    Confirm Rejection
                  </button>
                </div>
              </>
            ) : (
              <>
                <p>
                  {modal.ids.length} driver(s) selected.
                  This action saves a demo notification to their history.
                </p>
                <label className="kyc2-modal-label">Notification Message</label>
                <textarea value={message} rows={7}
                  onChange={e => setMessage(e.target.value)}/>
                <p className="kyc2-modal-hint">
                  No SMS, WhatsApp or real in-app push notification will be sent.
                </p>
                <div className="kyc2-modal-actions">
                  <button className="kyc2-outline"
                    onClick={() => setModal(null)}>Cancel</button>
                  <button className="kyc2-primary"
                    disabled={!message.trim()}
                    onClick={() => sendDemoNotifications(modal.ids, message)}>
                    <Send size={16}/> Record Demo Notification
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

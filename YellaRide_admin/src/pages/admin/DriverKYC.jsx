
import { useEffect, useMemo, useState } from "react";
import {
  ShieldCheck, ShieldAlert, Clock3, CircleCheck,
  Search, RotateCcw, Download, Eye,
  X, FileText, CalendarDays, MapPin, Phone,
  Bike, CarFront, Check, AlertTriangle,
  History, Send, RefreshCcw, BellRing,
  Users, MessageSquare, ChevronLeft, ChevronRight,
  CheckCheck, ClipboardList, Camera, User, CreditCard
} from "lucide-react";
import "./DriverKYC.css";
import { exportTablePdf } from "../../utils/exportPdf";
import { createDocumentPreviewSvg, createVehiclePhotoSvg } from "../../utils/driverVisuals";

const STORAGE_KEY = "yellaride_kyc_advanced_v2";
const PAGE_SIZE = 6;

/*
  YELLARIDE DRIVER KYC COMPLIANCE RULES
  - Mandatory:
      1. Identity Proof: Aadhaar Card OR PAN Card (any 1 required)
      2. Driving Licence (mandatory)
      3. Vehicle RC (mandatory)
      4. Vehicle Photos (mandatory)
  - Optional:
      5. Vehicle Insurance (optional)
      6. Fitness Certificate (optional)
      7. Vehicle Permit (optional)
      8. PUC Certificate (optional)
*/
const DOC_TYPES = [
  { key: "aadhaar", label: "Aadhaar Card", shortLabel: "Aadhaar", requirement: "either", group: "mandatory" },
  { key: "pan", label: "PAN Card", shortLabel: "PAN", requirement: "either", group: "mandatory" },
  { key: "license", label: "Driving Licence", shortLabel: "Licence", requirement: "mandatory", group: "mandatory", expires: true },
  { key: "rc", label: "Vehicle RC", shortLabel: "RC", requirement: "mandatory", group: "mandatory", expires: true },
  { key: "vehiclePhotos", label: "Vehicle Photos", shortLabel: "Vehicle", requirement: "mandatory", group: "mandatory" },
  { key: "insurance", label: "Vehicle Insurance", shortLabel: "Insurance", requirement: "optional", group: "optional", expires: true },
  { key: "fitness", label: "Fitness Certificate", shortLabel: "Fitness", requirement: "optional", group: "optional", expires: true },
  { key: "permit", label: "Vehicle Permit", shortLabel: "Permit", requirement: "optional", group: "optional", expires: true },
  { key: "pollution", label: "PUC Certificate", shortLabel: "PUC", requirement: "optional", group: "optional", expires: true }
];

const MANDATORY_SINGLE_DOCS = DOC_TYPES.filter(t => t.requirement === "mandatory");
const IDENTITY_PAIR_KEYS = ["aadhaar", "pan"];

const driverNames = [
  ["Ravi Kumar", "Visakhapatnam", "Bike", "Honda Activa 6G", 11, "2026-09-12", "AP31 AB 1234", "Pearl Blue", "#1d4ed8", 2023, "1994-05-14", "O+", "45-12-8, Dwaraka Nagar, Visakhapatnam", "9876540001"],
  ["Kiran Rao", "Gajuwaka", "Auto", "Bajaj RE Compact", 22, "2026-09-18", "AP31 CD 5678", "Yellow & Black", "#eab308", 2022, "1991-11-22", "B+", "12-4-19, Auto Nagar, Gajuwaka", "9876540002"],
  ["Arjun Reddy", "MVP Colony", "Cab", "Maruti Suzuki Dzire", 33, "2026-09-22", "AP39 EF 9012", "Pearl White", "#e2e8f0", 2024, "1993-03-08", "A+", "Sector 4, MVP Colony, Visakhapatnam", "9876540003"],
  ["Suresh Naidu", "Madhurawada", "Bike", "TVS Jupiter", 44, "2026-10-04", "AP31 GH 3456", "Titanium Grey", "#64748b", 2021, "1996-08-19", "AB+", "Plot 18, PM Palem, Madhurawada", "9876540004"],
  ["Manoj Varma", "Seethammadhara", "Auto", "Piaggio Ape Auto DX", 55, "2026-10-10", "AP31 JK 7890", "Forest Green", "#15803d", 2022, "1990-01-27", "O+", "50-21-3, Seethammadhara North", "9876540005"],
  ["Vamsi Krishna", "Visakhapatnam", "Cab", "Hyundai Aura", 66, "2026-10-14", "AP39 LM 2345", "Metallic Silver", "#94a3b8", 2021, "1995-07-03", "B+", "28-9-11, Jagadamba Junction", "9876540006"],
  ["Rahul Sharma", "Gajuwaka", "Bike", "Hero Splendor Plus", 77, "2026-11-02", "AP31 NP 6789", "Matte Black", "#1e293b", 2023, "1997-04-12", "A+", "Near Steel Plant Gate, Gajuwaka", "9876540007"],
  ["Prakash Reddy", "MVP Colony", "Auto", "Mahindra Treo", 82, "2026-11-08", "AP31 QR 4567", "Electric Blue", "#0284c7", 2024, "1992-09-30", "O-", "Sector 8, MVP Colony, Visakhapatnam", "9876540008"],
  ["Ajay Kumar", "Madhurawada", "Cab", "Tata Tigor", 19, "2026-11-15", "AP39 ST 8901", "Crimson Red", "#dc2626", 2024, "1993-12-16", "B+", "Kommadi Main Rd, Madhurawada", "9876540009"],
  ["Naveen Babu", "Visakhapatnam", "Bike", "Suzuki Access 125", 29, "2026-12-01", "AP31 UV 1234", "Pearl White", "#e2e8f0", 2023, "1998-06-25", "A+", "14-6-22, Beach Road, Visakhapatnam", "9876540010"],
  ["Ramesh Yadav", "Seethammadhara", "Auto", "Bajaj RE Diesel", 39, "2026-12-05", "AP31 WX 5678", "Yellow & Black", "#eab308", 2020, "1989-10-09", "O+", "32-8-14, HB Colony, Seethammadhara", "9876540011"],
  ["Sanjay Patel", "Gajuwaka", "Cab", "Maruti Suzuki WagonR", 49, "2026-12-08", "AP39 YZ 9012", "Metallic Silver", "#94a3b8", 2020, "1992-02-18", "AB+", "Old Gajuwaka Main Rd, Visakhapatnam", "9876540012"]
];

// Order: [aadhaar, pan, license, rc, vehiclePhotos, insurance, fitness, permit, pollution]
const seedStatuses = [
  ["Approved", "Missing",  "Approved", "Approved", "Approved", "Approved", "Approved", "Missing",  "Approved"], // Ravi (Aadhaar only -> Verified!)
  ["Missing",  "Approved", "Approved", "Approved", "Approved", "Approved", "Approved", "Approved", "Missing"],  // Kiran (PAN only -> Verified!)
  ["Approved", "Approved", "Approved", "Approved", "Approved", "Approved", "Missing",  "Approved", "Approved"], // Arjun (Both -> Verified)
  ["Approved", "Missing",  "Pending",  "Missing",  "Pending",  "Missing",  "Missing",  "Missing",  "Missing"],  // Suresh (Pending Review)
  ["Approved", "Missing",  "Approved", "Approved", "Approved", "Missing",  "Missing",  "Missing",  "Missing"],  // Manoj (Mandatory only, all optionals missing -> Verified!)
  ["Rejected", "Missing",  "Rejected", "Pending",  "Pending",  "Missing",  "Missing",  "Missing",  "Missing"],  // Vamsi (Rejected)
  ["Missing",  "Approved", "Approved", "Approved", "Approved", "Approved", "Missing",  "Missing",  "Approved"], // Rahul (PAN only, expiring soon -> Verified)
  ["Pending",  "Missing",  "Approved", "Pending",  "Pending",  "Missing",  "Missing",  "Missing",  "Missing"],  // Prakash (Pending Review)
  ["Approved", "Approved", "Approved", "Approved", "Approved", "Approved", "Approved", "Approved", "Approved"], // Ajay (Insurance expired optional, mandatory valid)
  ["Approved", "Missing",  "Missing",  "Missing",  "Pending",  "Missing",  "Missing",  "Missing",  "Missing"],  // Naveen (Missing Licence & RC)
  ["Missing",  "Missing",  "Missing",  "Missing",  "Missing",  "Missing",  "Missing",  "Missing",  "Missing"],  // Ramesh (Awaiting Upload)
  ["Missing",  "Rejected", "Pending",  "Missing",  "Rejected", "Missing",  "Missing",  "Missing",  "Missing"]   // Sanjay (Rejected)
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
    const [
      name, city, vehicle, model, photo, joined,
      plateNumber, vehicleColor, vehicleColorHex, manufactureYear,
      dob, bloodGroup, address, emergencyContact
    ] = row;

    const docs = Object.fromEntries(
      DOC_TYPES.map((type, i) => {
        const status = seedStatuses[index][i];
        const expiryDays =
          index === 6 ? 20 :
          index === 8 && type.key === "insurance" ? -5 :
          index === 5 ? 15 : 240 + i * 25;

        return [type.key, {
          status,
          number: status === "Missing" ? "" :
            type.key === "aadhaar" ? `XXXX XXXX ${4821 + index * 111}` :
            type.key === "pan" ? `ABCDE${1234 + index}F` :
            type.key === "license" ? `DL-AP31-2026-${1001 + index}` :
            type.key === "vehiclePhotos" ? plateNumber :
            type.key === "rc" ? `RC-${plateNumber.replace(/\s+/g, "")}` :
            type.key === "fitness" ? `FC-AP31-${20260 + index}` :
            type.key === "permit" ? `PRM-AP31-${4010 + index}` :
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
      email: `${name.toLowerCase().replace(/\s+/g, ".")}@example.com`,
      city,
      vehicle,
      model,
      plateNumber,
      vehicleColor,
      vehicleColorHex,
      manufactureYear,
      dob,
      gender: "Male",
      bloodGroup,
      address,
      emergencyContact,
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

function getIdentityStatus(driver) {
  const aadhaarType = DOC_TYPES.find(t => t.key === "aadhaar");
  const panType = DOC_TYPES.find(t => t.key === "pan");
  const aRes = documentIssue(driver.docs.aadhaar, aadhaarType);
  const pRes = documentIssue(driver.docs.pan, panType);

  if (aRes === "Approved" || pRes === "Approved") return "Approved";
  if (aRes === "Pending" || pRes === "Pending") return "Pending";
  if (aRes === "Rejected" || pRes === "Rejected") return "Rejected";
  return "Missing";
}

function getUploadedIdentityKey(driver) {
  const aStatus = driver.docs.aadhaar?.status;
  const pStatus = driver.docs.pan?.status;
  if (aStatus === "Approved") return "aadhaar";
  if (pStatus === "Approved") return "pan";
  if (aStatus && aStatus !== "Missing") return "aadhaar";
  if (pStatus && pStatus !== "Missing") return "pan";
  return "aadhaar";
}

function getOverall(driver) {
  const identityRes = getIdentityStatus(driver);
  const mandatoryResults = [
    identityRes,
    ...MANDATORY_SINGLE_DOCS.map(t => documentIssue(driver.docs[t.key], t))
  ];

  if (mandatoryResults.includes("Rejected")) return "Rejected";
  if (mandatoryResults.includes("Expired")) return "Expired";
  if (mandatoryResults.every(s => s === "Approved" || s === "Expiring Soon")) {
    return "Verified";
  }
  if (mandatoryResults.every(s => s === "Missing")) return "Awaiting Upload";
  return "Pending Review";
}

function getMissing(driver) {
  const missing = [];
  if (getIdentityStatus(driver) === "Missing") {
    missing.push({ key: "identity", label: "Aadhaar or PAN (Any 1)" });
  }
  MANDATORY_SINGLE_DOCS.forEach(t => {
    if (driver.docs[t.key].status === "Missing") {
      missing.push(t);
    }
  });
  return missing;
}

function getIssues(driver) {
  const issues = [];
  const idRes = getIdentityStatus(driver);
  if (["Missing", "Rejected"].includes(idRes)) {
    issues.push({ key: "identity", label: "Aadhaar or PAN (Any 1)" });
  }
  MANDATORY_SINGLE_DOCS.forEach(t => {
    const res = documentIssue(driver.docs[t.key], t);
    if (["Missing", "Rejected", "Expired", "Expiring Soon"].includes(res)) {
      issues.push(t);
    }
  });
  // Optional docs only count as an issue if the driver actually uploaded them and they are Rejected/Expired/Expiring Soon
  DOC_TYPES.filter(t => t.requirement === "optional").forEach(t => {
    const doc = driver.docs[t.key];
    if (doc.status === "Missing") return;
    const res = documentIssue(doc, t);
    if (["Rejected", "Expired", "Expiring Soon"].includes(res)) {
      issues.push(t);
    }
  });
  return issues;
}

function getProgress(driver) {
  const total = 1 + MANDATORY_SINGLE_DOCS.length; // 4 mandatory slots: (Aadhaar OR PAN) + Licence + RC + Vehicle Photos
  let approved = getIdentityStatus(driver) === "Approved" ? 1 : 0;
  MANDATORY_SINGLE_DOCS.forEach(t => {
    const res = documentIssue(driver.docs[t.key], t);
    if (res === "Approved" || res === "Expiring Soon") approved += 1;
  });
  return { approved, total };
}

function Badge({ value }) {
  return (
    <span className={`kyc2-badge kyc2-${statusSlug(value)}`}>
      {value}
    </span>
  );
}

function Avatar({ driver, large = false }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const failed = !driver.photo || failedSrc === driver.photo;

  return failed ? (
    <div className={`kyc2-avatar kyc2-fallback ${large ? "large" : ""}`}>
      {driver.name.split(" ").slice(0, 2).map(x => x[0]).join("")}
    </div>
  ) : (
    <img
      className={`kyc2-avatar ${large ? "large" : ""}`}
      src={driver.photo}
      alt={driver.name}
      onError={() => setFailedSrc(driver.photo)}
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
  vehiclePhotos: ["Front View", "Side View", "Back View"],
  insurance: ["Certificate"],
  fitness: ["Certificate"],
  permit: ["Certificate"],
  pollution: ["Certificate"]
};

function DemoDocumentPreview({ type, driver }) {
  const sides = DEMO_DOC_SIDES[type] || ["Front"];
  const [activeSide, setActiveSide] = useState(sides[0]);
  const [zoom, setZoom] = useState(false);

  const image = createDocumentPreviewSvg(type, activeSide, driver);

  return (
    <div className="kyc-preview-section">
      <div className={`kyc-preview-grid ${sides.length === 3 ? "three-up" : ""}`}>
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
              src={createDocumentPreviewSvg(type, side, driver)}
              alt={`${type} ${side} preview`}
            />
            <strong>{type === "vehiclePhotos" ? side : `${side} Side`}</strong>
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
    const seed = createSeed();
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!Array.isArray(saved) || !saved.length) return seed;
      return saved.map(savedDriver => {
        const base = seed.find(item => item.id === savedDriver.id) || seed[0];
        return {
          ...base,
          ...savedDriver,
          docs: {
            ...base.docs,
            ...(savedDriver.docs || {})
          }
        };
      });
    } catch {
      return seed;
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
  const [drawerTab, setDrawerTab] = useState("profile");
  const [activeDocument, setActiveDocument] = useState("aadhaar");
  const [verificationChecks, setVerificationChecks] = useState({});
  const [notice, setNotice] = useState("");
  const [vehicleZoomSrc, setVehicleZoomSrc] = useState(null);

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
      d.name, d.id, d.phone, d.city, d.model, d.vehicle, d.plateNumber, d.vehicleColor
    ].some(v => String(v || "").toLowerCase().includes(q));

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
      const docType = DOC_TYPES.find(t => t.key === key);
      const generatedNumber = old.number || (
        key === "aadhaar" ? `XXXX XXXX ${4821 + Number(d.id.slice(-4))}` :
        key === "pan" ? `ABCDE${d.id.slice(-4)}F` :
        key === "license" ? `DL-AP31-2026-${d.id.slice(-4)}` :
        key === "vehiclePhotos" ? d.plateNumber :
        key === "rc" ? `RC-${String(d.plateNumber || "").replace(/\s+/g, "")}` :
        key === "fitness" ? `FC-AP31-${d.id.slice(-4)}` :
        key === "permit" ? `PRM-AP31-${d.id.slice(-4)}` :
        `${key.toUpperCase()}-${d.id.slice(-4)}`
      );
      const updated = {
        ...old,
        status,
        reason: note,
        number: status === "Pending" ? generatedNumber : old.number,
        uploaded: status === "Pending" ? dateOffset(0) : old.uploaded,
        expiry: status === "Pending" && docType?.expires && !old.expiry ? dateOffset(365) : old.expiry,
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
    const now = new Date().toLocaleString("en-IN");

    setDrivers(prev => prev.map(d => {
      if (!ids.includes(d.id)) return d;
      const text = customText || createMessage(d);
      if (!text.trim()) return d;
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
      "Plate No", "Color", "Year", "KYC Status", "Missing Documents", "Submitted"
    ];
    const rows = filtered.map(d => [
      d.id, d.name, d.phone, d.city, `${d.vehicle} - ${d.model}`,
      d.plateNumber || "-", d.vehicleColor || "-", d.manufactureYear || "-",
      getOverall(d), getMissing(d).map(t => t.label).join(", ") || "None",
      d.submitted || "-"
    ]);

    exportTablePdf({
      filename: "YellaRide_Driver_KYC_Report.pdf",
      title: "Driver KYC Verification Report",
      subtitle: "Driver personal KYC, identity documents, vehicle specifications, and compliance progress",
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

      <div className="kyc2-rule-banner">
        <div className="kyc2-rule-item mandatory">
          <ShieldCheck size={16} />
          <span><strong>Mandatory:</strong> Aadhaar <em>OR</em> PAN (any 1) · Driving Licence · Vehicle RC · Vehicle Photos</span>
        </div>
        <div className="kyc2-rule-item optional">
          <FileText size={16} />
          <span><strong>Optional:</strong> Vehicle Insurance · Fitness Certificate · Permit · PUC</span>
        </div>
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
                        <div>
                          <strong>{d.model}</strong>
                          <small className="kyc2-veh-meta">
                            <span
                              className="kyc2-color-dot"
                              style={{ background: d.vehicleColorHex || "#64748b" }}
                            />
                            {d.vehicle} · {d.vehicleColor || "Standard"} · {d.manufactureYear || 2023}
                          </small>
                          <span className="kyc2-plate-mini">{d.plateNumber}</span>
                        </div>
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
                          onClick={() => {
                            setSelectedId(d.id);
                            setDrawerTab("profile");
                          }}>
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

  const checklist = activeType.key === "vehiclePhotos"
    ? [
        "Front, side & back view photos are clear",
        "Rear number plate in back view matches Vehicle RC",
        "Vehicle color, model & year match details",
        "Vehicle condition meets YellaRide safety standards"
      ]
    : [
        "Front image is clear and readable",
        activeType.key === "pan" ||
        activeType.key === "insurance" ||
        activeType.key === "fitness" ||
        activeType.key === "permit" ||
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
    license: <CreditCard size={19} />,
    rc: <CarFront size={19} />,
    vehiclePhotos: <Camera size={19} />,
    insurance: <ShieldCheck size={19} />,
    fitness: <ClipboardList size={19} />,
    permit: <FileText size={19} />,
    pollution: <FileText size={19} />
  };

  const primaryIdKey = getUploadedIdentityKey(selected);
  const activeIsAlternateSatisfied =
    IDENTITY_PAIR_KEYS.includes(activeType.key) &&
    doc.status === "Missing" &&
    selected.docs[activeType.key === "aadhaar" ? "pan" : "aadhaar"]?.status === "Approved";

  const vehicleAge = selected.manufactureYear
    ? Math.max(0, 2026 - Number(selected.manufactureYear))
    : null;

  const inspectDoc = docKey => {
    setActiveDocument(docKey);
    setDrawerTab("documents");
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

          {/* FOUR MAIN TABS */}
          <div className="kyc3-main-tabs kyc3-tabs-four">
            <button
              type="button"
              className={drawerTab === "profile" ? "active" : ""}
              onClick={() => setDrawerTab("profile")}
            >
              <User size={14} />
              Personal & Vehicle
            </button>

            <button
              type="button"
              className={drawerTab === "documents" ? "active" : ""}
              onClick={() => setDrawerTab("documents")}
            >
              <FileText size={14} />
              Documents ({DOC_TYPES.length})
            </button>

            <button
              type="button"
              className={drawerTab === "history" ? "active" : ""}
              onClick={() => setDrawerTab("history")}
            >
              <History size={14} />
              History
            </button>

            <button
              type="button"
              className={drawerTab === "notifications" ? "active" : ""}
              onClick={() => setDrawerTab("notifications")}
            >
              <BellRing size={14} />
              Alerts ({(selected.notifications || []).length})
            </button>
          </div>

          {/* PERSONAL INFO & VEHICLE DETAILS TAB */}
          {drawerTab === "profile" && (
            <div className="kyc3-profile-tab">
              {/* PERSONAL INFORMATION */}
              <section className="kyc3-info-card">
                <div className="kyc3-info-head">
                  <h4><User size={16} /> Personal Information</h4>
                  <Badge value={getOverall(selected)} />
                </div>

                <div className="kyc3-spec-grid">
                  <div><small>Full Name</small><strong>{selected.name}</strong></div>
                  <div><small>Date of Birth</small><strong>{formatDate(selected.dob)}</strong></div>
                  <div><small>Phone Number</small><strong>+91 {selected.phone}</strong></div>
                  <div><small>Email Address</small><strong>{selected.email}</strong></div>
                  <div><small>Blood Group</small><strong>{selected.bloodGroup || "O+"}</strong></div>
                  <div><small>Emergency Contact</small><strong>+91 {selected.emergencyContact || "9876540000"}</strong></div>
                  <div className="span-2"><small>Residential Address</small><strong>{selected.address || selected.city}</strong></div>
                </div>

                {/* IDENTITY QUICK CARDS (AADHAAR OR PAN + DRIVING LICENCE) */}
                <div className="kyc3-id-quick-grid">
                  {[
                    {
                      key: primaryIdKey,
                      label: primaryIdKey === "pan" ? "PAN Card (ID Proof)" : "Aadhaar Card (ID Proof)"
                    },
                    { key: "license", label: "Driving Licence" }
                  ].map(item => {
                    const dItem = selected.docs[item.key];
                    const dType = DOC_TYPES.find(t => t.key === item.key);
                    const dStatus = documentIssue(dItem, dType);
                    return (
                      <button
                        type="button"
                        key={item.key}
                        className="kyc3-id-quick-card"
                        onClick={() => inspectDoc(item.key)}
                      >
                        <div className="kyc3-id-quick-top">
                          <strong>{item.label}</strong>
                          <Badge value={dStatus} />
                        </div>
                        {dItem.status !== "Missing" ? (
                          <img
                            src={createDocumentPreviewSvg(item.key, "Front", selected)}
                            alt={`${item.label} preview`}
                          />
                        ) : (
                          <div className="kyc3-id-quick-missing">Not Uploaded</div>
                        )}
                        <div className="kyc3-id-quick-foot">
                          <span>{dItem.number || "Awaiting Upload"}</span>
                          <em>Inspect →</em>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* VEHICLE DETAILS & PHOTOS */}
              <section className="kyc3-info-card">
                <div className="kyc3-info-head">
                  <h4><CarFront size={16} /> Vehicle Details & Photos</h4>
                  <span className={`kyc3-plate-chip ${selected.vehicle === "Bike" ? "plate-white" : "plate-yellow"}`}>
                    {selected.plateNumber}
                  </span>
                </div>

                <div className="kyc3-spec-grid">
                  <div>
                    <small>Number Plate</small>
                    <strong>{selected.plateNumber}</strong>
                  </div>
                  <div>
                    <small>Vehicle Type</small>
                    <strong className="kyc3-inline-val">
                      <VehicleIcon type={selected.vehicle} /> {selected.vehicle}
                    </strong>
                  </div>
                  <div>
                    <small>Vehicle Model</small>
                    <strong>{selected.model}</strong>
                  </div>
                  <div>
                    <small>Vehicle Color</small>
                    <strong className="kyc3-inline-val">
                      <span
                        className="kyc2-color-dot large"
                        style={{ background: selected.vehicleColorHex || "#64748b" }}
                      />
                      {selected.vehicleColor || "Standard"}
                    </strong>
                  </div>
                  <div>
                    <small>Manufacture Year</small>
                    <strong>
                      {selected.manufactureYear || 2023}
                      {vehicleAge != null ? ` (${vehicleAge} yrs · Compliant)` : ""}
                    </strong>
                  </div>
                  <div>
                    <small>Vehicle RC (Mandatory)</small>
                    <strong>{selected.docs.rc?.status || "Pending"}</strong>
                  </div>
                  <div className="span-2">
                    <small>Optional Vehicle Compliance (Insurance · Fitness · Permit · PUC)</small>
                    <strong>
                      Insurance: {selected.docs.insurance?.status || "Missing"} · Fitness: {selected.docs.fitness?.status || "Missing"} · Permit: {selected.docs.permit?.status || "Missing"} · PUC: {selected.docs.pollution?.status || "Missing"}
                    </strong>
                  </div>
                  <div className="span-2">
                    <small>Service & Parcel Eligibility</small>
                    <strong>
                      {selected.vehicle === "Bike"
                        ? "Bike · Bike Lite · Parcel Eligible (< 10 kg)"
                        : selected.vehicle === "Auto"
                          ? "Auto · Auto Priority · Shared Autos · Parcel Eligible (10–30 kg)"
                          : "Cab Premium (Passenger Rides Only)"}
                    </strong>
                  </div>
                </div>

                <div className="kyc3-veh-gallery-head">
                  <span><Camera size={14} /> Vehicle Pictures (Click to zoom)</span>
                  <button type="button" onClick={() => inspectDoc("vehiclePhotos")}>
                    Verify Photos →
                  </button>
                </div>

                <div className="kyc3-veh-gallery">
                  {["Front View", "Side View", "Back View"].map(angle => {
                    const src = createVehiclePhotoSvg(selected, angle);
                    return (
                      <button
                        type="button"
                        key={angle}
                        className="kyc3-veh-thumb"
                        onClick={() => setVehicleZoomSrc({ src, label: `${selected.model} — ${angle}` })}
                      >
                        <img src={src} alt={`${selected.model} ${angle}`} />
                        <span>{angle === "Back View" ? "Back View (Plate)" : angle}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* DOCUMENTS TAB */}
          {drawerTab === "documents" && (
            <>
              {/* GROUPED MANDATORY & OPTIONAL DOCUMENT TABS */}
              <div className="kyc3-doc-groups">
                <div className="kyc3-doc-group-label">
                  <span>Mandatory Documents</span>
                  <small>Aadhaar OR PAN (any 1) + Licence + RC + Vehicle Photos</small>
                </div>
                <div className="kyc3-document-nav kyc3-doc-five">
                  {DOC_TYPES.filter(t => t.group === "mandatory").map(type => {
                    const item = selected.docs[type.key];
                    const status = documentIssue(item, type);
                    const altSatisfied =
                      IDENTITY_PAIR_KEYS.includes(type.key) &&
                      item.status === "Missing" &&
                      selected.docs[type.key === "aadhaar" ? "pan" : "aadhaar"]?.status === "Approved";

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
                        <strong>{type.shortLabel}</strong>
                        {status === "Approved" ? (
                          <Check size={15} className="kyc3-ok" />
                        ) : altSatisfied ? (
                          <span className="kyc3-alt-ok">Alt ID</span>
                        ) : status === "Pending" || status === "Expiring Soon" ? (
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

                <div className="kyc3-doc-group-label optional">
                  <span>Optional Documents</span>
                  <small>Insurance · Fitness · Permit · PUC (not required to verify driver)</small>
                </div>
                <div className="kyc3-document-nav kyc3-doc-four">
                  {DOC_TYPES.filter(t => t.group === "optional").map(type => {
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
                        <strong>{type.shortLabel}</strong>
                        {status === "Approved" ? (
                          <Check size={15} className="kyc3-ok" />
                        ) : status === "Pending" || status === "Expiring Soon" ? (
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
              </div>

              {/* SELECTED DOCUMENT */}
              <div className="kyc3-selected-document">
                <div className="kyc3-document-title">
                  <div>
                    {docIcons[activeType.key]}
                    <strong>{activeType.label}</strong>
                    <span className={`kyc3-required ${activeType.requirement}`}>
                      {activeType.requirement === "mandatory"
                        ? "Mandatory"
                        : activeType.requirement === "either"
                          ? "Mandatory (Aadhaar / PAN — Any 1)"
                          : "Optional"}
                    </span>
                  </div>

                  <Badge value={activeIsAlternateSatisfied ? "Not Required" : result} />
                </div>

                {activeIsAlternateSatisfied && (
                  <p className="kyc3-alt-note">
                    Identity proof is already verified via{" "}
                    <strong>{activeType.key === "aadhaar" ? "PAN Card" : "Aadhaar Card"}</strong>.
                    Uploading {activeType.label} is not required.
                  </p>
                )}

                {doc.status !== "Missing" ? (
                  <DemoDocumentPreview
                    key={`${selected.id}-${activeType.key}`}
                    type={activeType.key}
                    driver={selected}
                  />
                ) : (
                  <div className="kyc3-no-upload">
                    <FileText size={32} />
                    <strong>
                      {activeIsAlternateSatisfied
                        ? `Not uploaded (covered by ${activeType.key === "aadhaar" ? "PAN Card" : "Aadhaar Card"})`
                        : activeType.requirement === "optional"
                          ? "Optional document not uploaded"
                          : "Document not uploaded"}
                    </strong>
                    <p>
                      {activeIsAlternateSatisfied
                        ? "This driver chose the alternate identity document, which is already verified."
                        : activeType.requirement === "optional"
                          ? "This document is optional and does not block driver KYC approval."
                          : "The driver must upload this document through the Driver App."}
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

      {vehicleZoomSrc && (
        <div
          className="kyc-preview-lightbox"
          onClick={() => setVehicleZoomSrc(null)}
          role="presentation"
        >
          <div
            className="kyc-preview-lightbox-content"
            onClick={e => e.stopPropagation()}
          >
            <button type="button" onClick={() => setVehicleZoomSrc(null)}>
              Close Preview ✕
            </button>
            <img src={vehicleZoomSrc.src} alt={vehicleZoomSrc.label} />
          </div>
        </div>
      )}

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

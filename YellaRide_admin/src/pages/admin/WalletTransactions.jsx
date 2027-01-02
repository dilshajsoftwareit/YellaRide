import { useEffect, useMemo, useState } from "react";
import {
  Wallet, Plus, Download, RefreshCw, Search, Eye, X,
  Clock3, AlertTriangle, CheckCircle2, TrendingUp,
  CarFront, ShieldCheck, Landmark, Send,
  ChevronLeft, ChevronRight, RotateCcw, LockKeyhole,
  ArrowLeftRight, ArrowRight, Activity,
  History, CircleDollarSign, KeyRound, Ban, FileCheck2
} from "lucide-react";
import "./WalletTransactions.css";
import { exportTablePdf } from "../../utils/exportPdf";
import { readSupport, mutate as mutateSupport } from "../../support/supportStore";
import { recordAdminActivity } from "./activityService";
import { isLiveApiEnabled } from "../../services/api";

/*
  YELLARIDE PLATFORM WALLET — ADMIN FINANCIAL OPERATIONS
  - Authorized Admin role only (no Super Admin role or dependency).
  - Optional future provision: high-value transactions (>= Rs. 1,00,000) can optionally
    trigger Finance Manager secondary verification in the backend policy.
  - Strict Ledger Integrity:
      * Total Wallet Balance = Opening Balance + Completed Credits - Completed Debits.
      * Reserved Funds = Operational Safety Buffer + Active Outgoing (Pending Verification / Processing)
        [Pending Driver Payouts + Pending Passenger Refunds + Pending Withdrawals].
      * Available Balance = max(0, Total Wallet Balance - Reserved Funds) [Zero double-counting].
      * Withdrawable Balance = max(0, Available Balance - Operational Payout Float).
  - Production Integration: Java Spring Boot REST APIs + RazorpayX / Cashfree Payouts + Verified Webhooks.
  - Demo Mode: Clearly labeled simulated OTP and webhook controls; zero real bank transfers initiated.
*/

const STORAGE_KEY = "yellaride_wallet_product_v3";
const PAGE_SIZE = 6;
const OPENING_BALANCE = 34500;
const SAFETY_RESERVE_BUFFER = 5000;
const PAYOUT_FLOAT_PROTECTION = 10000;
const HIGH_VALUE_THRESHOLD = 100000;

const VERIFIED_COMPANY_BANK = {
  id: "COMP-BANK-ICICI-4821",
  holder: "YellaRide Mobility Pvt. Ltd.",
  bankName: "ICICI Bank · Current Account",
  maskedAccount: "•••• •••• 4821",
  ifsc: "ICIC0001482",
  upiHandle: "yellaride.treasury@icici",
  verified: true
};

const VERIFIED_DRIVERS = [
  { id: "DRV-1001", name: "Ravi Kumar", service: "Bike / Parcel", destination: "ravi.kumar@okicici", bankLabel: "UPI Verified · ravi.kumar@okicici", due: 4850 },
  { id: "DRV-1002", name: "Kiran Rao", service: "Auto / Parcel", destination: "HDFC •••• 7104 (HDFC0000412)", bankLabel: "HDFC Bank •••• 7104 (Verified)", due: 5320 },
  { id: "DRV-1003", name: "Arjun Reddy", service: "Cab Premium", destination: "arjun.reddy@ybl", bankLabel: "UPI Verified · arjun.reddy@ybl", due: 7400 },
  { id: "DRV-1005", name: "Manoj Varma", service: "Auto Priority", destination: "SBI •••• 3918 (SBIN0004510)", bankLabel: "SBI •••• 3918 (Verified)", due: 3950 },
  { id: "DRV-1007", name: "Rahul Sharma", service: "Bike Lite / Parcel", destination: "rahul.sharma@okaxis", bankLabel: "UPI Verified · rahul.sharma@okaxis", due: 4120 },
  { id: "DRV-1009", name: "Ajay Kumar", service: "Cab Premium", destination: "ICICI •••• 6209 (ICIC0001482)", bankLabel: "ICICI Bank •••• 6209 (Verified)", due: 6280 }
];

const FUNDING_PURPOSES = [
  "Driver Payouts Float",
  "Passenger Refunds Float",
  "UPI Settlement Gap",
  "Promotional Discounts Budget",
  "Driver Ranking Bonuses"
];

const STATUS_OPTIONS = [
  "Pending Verification",
  "Processing",
  "Completed",
  "Failed",
  "Cancelled"
];

const ACTIVE_OUTGOING_STATUSES = new Set(["Pending Verification", "Processing"]);

// Realistic demo records using the exact 5 production statuses
const DEMO_TRANSACTIONS = [
  ["TXN-78421", "2026-12-22", "Deposit", 35000, "Completed", "ICICI Current •••• 4821", "Platform Wallet", "Driver Payouts Float top-up", "NEFT", "UTR20261222ICIC482101", "RazorpayX Virtual A/C"],
  ["TXN-78420", "2026-12-22", "Payout", 4320, "Completed", "Platform Wallet", "Driver - Ravi Kumar (DRV-1001)", "Ride & parcel earnings settlement", "UPI", "UTR20261222RZP991042", "RazorpayX Payouts"],
  ["TXN-78419", "2026-12-21", "Refund", 280, "Completed", "Platform Wallet", "Passenger - Priya Sharma", "Ride cancellation refund (RF-1101)", "UPI", "UTR20261221RZP881210", "RazorpayX Refunds"],
  ["TXN-78418", "2026-12-21", "Withdrawal", 12000, "Processing", "Platform Wallet", "ICICI Current •••• 4821", "Excess company commission sweep", "IMPS", "PENDING-GATEWAY-UTR", "RazorpayX Payouts"],
  ["TXN-78417", "2026-12-20", "Earning", 14840, "Completed", "Platform Revenue", "Platform Wallet", "Daily ride & parcel commission", "Internal", "LEDGER-COMM-20261220", "YellaRide Ledger"],
  ["TXN-78416", "2026-12-20", "Deposit", 20000, "Completed", "ICICI Current •••• 4821", "Platform Wallet", "UPI Settlement Gap float", "RTGS", "UTR20261220ICIC482109", "Cashfree Virtual A/C"],
  ["TXN-78415", "2026-12-19", "Payout", 5250, "Completed", "Platform Wallet", "Driver - Kiran Rao (DRV-1002)", "Auto & parcel weekly settlement", "IMPS", "UTR20261219CFP771203", "Cashfree Payouts"],
  ["TXN-78414", "2026-12-19", "Refund", 450, "Completed", "Platform Wallet", "Passenger - Arun Kumar", "Fare adjustment refund", "UPI", "UTR20261219RZP712004", "RazorpayX Refunds"],
  ["TXN-78413", "2026-12-18", "Earning", 16120, "Completed", "Platform Revenue", "Platform Wallet", "Ride & parcel commission settlement", "Internal", "LEDGER-COMM-20261218", "YellaRide Ledger"],
  ["TXN-78412", "2026-12-18", "Payout", 3600, "Completed", "Platform Wallet", "Driver - Manoj Varma (DRV-1005)", "Driver earnings payout", "NEFT", "UTR20261218CFP640119", "Cashfree Payouts"],
  ["TXN-78411", "2026-12-17", "Deposit", 25000, "Completed", "ICICI Current •••• 4821", "Platform Wallet", "Driver Ranking Bonuses float", "NEFT", "UTR20261217ICIC482155", "RazorpayX Virtual A/C"],
  ["TXN-78410", "2026-12-17", "Refund", 620, "Pending Verification", "Platform Wallet", "Passenger - Meera Nair", "Duplicate UPI payment refund", "UPI", "AWAITING-WEBHOOK", "RazorpayX Refunds"],
  ["TXN-78409", "2026-12-16", "Withdrawal", 15000, "Completed", "Platform Wallet", "ICICI Current •••• 4821", "Company bank profit sweep", "IMPS", "UTR20261216RZP551298", "RazorpayX Payouts"],
  ["TXN-78408", "2026-12-16", "Earning", 11920, "Completed", "Platform Revenue", "Platform Wallet", "Service commission credits", "Internal", "LEDGER-COMM-20261216", "YellaRide Ledger"],
  ["TXN-78407", "2026-12-15", "Payout", 4200, "Pending Verification", "Platform Wallet", "Driver - Arjun Reddy (DRV-1003)", "Cab Premium ride settlement", "UPI", "AWAITING-WEBHOOK", "RazorpayX Payouts"],
  ["TXN-78406", "2026-12-15", "Payout", 3100, "Failed", "Platform Wallet", "Driver - Rahul Sharma (DRV-1007)", "Beneficiary UPI timeout — funds released", "UPI", "ERR-BANK-TIMEOUT", "RazorpayX Payouts"],
  ["TXN-78405", "2026-12-14", "Withdrawal", 8000, "Cancelled", "Platform Wallet", "ICICI Current •••• 4821", "Cancelled by Admin prior to dispatch", "NEFT", "CANCELLED-BY-ADMIN", "RazorpayX Payouts"],
  ["TXN-78404", "2026-12-14", "Refund", 360, "Processing", "Platform Wallet", "Passenger - Nisha Rao", "Parcel fare dispute refund", "UPI", "PENDING-GATEWAY-UTR", "Cashfree Payouts"]
];

const initialTransactions = DEMO_TRANSACTIONS.map((r, index) => ({
  id: r[0],
  date: r[1],
  time: `${String(9 + (index % 9)).padStart(2, "0")}:30`,
  type: r[2],
  amount: r[3],
  status: r[4],
  from: r[5],
  to: r[6],
  description: r[7],
  method: r[8],
  reference: `YR-REF-${78421 - index}`,
  utr: r[9],
  provider: r[10],
  idempotencyKey: `IDEMP-${r[0]}`,
  simulated: true,
  otpVerified: r[2] !== "Deposit" && r[2] !== "Earning",
  initiatedBy: "Admin User",
  history: [
    {
      status: r[4],
      note: r[4] === "Completed"
        ? `Webhook confirmed · UTR ${r[9]} (Demo Seed)`
        : r[4] === "Processing"
          ? `Dispatched to ${r[10]} · awaiting bank webhook (Demo Seed)`
          : r[4] === "Pending Verification"
            ? "Admin initiated · funds reserved pending verification (Demo Seed)"
            : r[4] === "Failed"
              ? "Gateway failure webhook received · reserved funds released (Demo Seed)"
              : "Cancelled by Admin · reserved funds released (Demo Seed)",
      date: r[1]
    }
  ]
}));

const INR = value =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;

const shortINR = value =>
  `₹${Math.round(value || 0).toLocaleString("en-IN")}`;

const isCredit = type => type === "Deposit" || type === "Earning";

const signedAmount = transaction =>
  (isCredit(transaction.type) ? 1 : -1) * Number(transaction.amount || 0);

const completedAmount = transaction =>
  transaction.status === "Completed" ? signedAmount(transaction) : 0;

const sumAmounts = (items, type, status = "Completed") =>
  items
    .filter(t => t.type === type && t.status === status)
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

const getToday = () => {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0")
  ].join("-");
};

const getNowTime = () =>
  new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });

const formatDate = value => {
  if (!value) return "-";
  const d = new Date(`${value}T00:00:00`);
  return Number.isNaN(d.getTime())
    ? value
    : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

const makeTxnId = () =>
  `TXN-${Date.now().toString().slice(-6)}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;

const makeDemoOtp = () => String(100000 + Math.floor(Math.random() * 900000));

const makeDemoUtr = prefix =>
  `UTR-SIM-${getToday().replaceAll("-", "")}-${prefix}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

function normalizeStatus(status) {
  if (STATUS_OPTIONS.includes(status)) return status;
  if (status === "Pending" || status === "Pending Approval" || status === "Approved") return "Pending Verification";
  if (status === "Rejected") return "Cancelled";
  return "Pending Verification";
}

function loadWallet() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.transactions) && saved.transactions.length) {
      return {
        openingBalance: Number(saved.openingBalance ?? OPENING_BALANCE),
        safetyReserve: Number(saved.safetyReserve ?? SAFETY_RESERVE_BUFFER),
        transactions: saved.transactions.map(t => ({
          ...t,
          status: normalizeStatus(t.status),
          utr: t.utr || "AWAITING-WEBHOOK",
          provider: t.provider || "RazorpayX Payouts",
          simulated: t.simulated ?? true
        }))
      };
    }
  } catch (error) {
    console.warn("Wallet storage error:", error);
  }

  return {
    openingBalance: OPENING_BALANCE,
    safetyReserve: SAFETY_RESERVE_BUFFER,
    transactions: initialTransactions
  };
}

function StatusBadge({ status }) {
  const slug = String(status || "").toLowerCase().replaceAll(" ", "-");
  return <span className={`yw2-status ${slug}`}>{status}</span>;
}

function BalanceCard({ title, amount, subtitle, icon: Icon, tone }) {
  return (
    <article className={`yw2-kpi ${tone}`}>
      <div className="yw2-kpi-icon"><Icon size={22} /></div>
      <div>
        <span>{title}</span>
        <strong>{INR(amount)}</strong>
        <small>{subtitle}</small>
      </div>
    </article>
  );
}

function RevenueChart({ transactions, days }) {
  const data = useMemo(() => {
    const end = new Date();
    end.setHours(0, 0, 0, 0);
    const groups = days === 7 ? 7 : days === 30 ? 6 : 9;
    const bucketSize = Math.ceil(days / groups);

    return Array.from({ length: groups }, (_, index) => {
      const endOffset = (groups - index - 1) * bucketSize;
      const startOffset = Math.min(days - 1, endOffset + bucketSize - 1);

      const bucketStart = new Date(end);
      bucketStart.setDate(end.getDate() - startOffset);
      const bucketEnd = new Date(end);
      bucketEnd.setDate(end.getDate() - endOffset);

      const fmt = d => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
      const startKey = fmt(bucketStart);
      const endKey = fmt(bucketEnd);

      const records = transactions.filter(t => t.status === "Completed" && t.date >= startKey && t.date <= endKey);
      return {
        label: days === 7
          ? bucketEnd.toLocaleDateString("en-IN", { weekday: "short" })
          : `${bucketStart.getDate()}-${bucketEnd.getDate()}`,
        revenue: sumAmounts(records, "Earning"),
        payouts: sumAmounts(records, "Payout")
      };
    });
  }, [transactions, days]);

  const maximum = Math.max(1, ...data.flatMap(item => [item.revenue, item.payouts]));
  const revenueTotal = data.reduce((s, d) => s + d.revenue, 0);
  const payoutTotal = data.reduce((s, d) => s + d.payouts, 0);

  return (
    <div className="yw2-chart">
      <div className="yw2-chart-summary">
        <span className="yw2-blue-dot">Revenue <b>{shortINR(revenueTotal)}</b></span>
        <span className="yw2-teal-dot">Driver Payouts <b>{shortINR(payoutTotal)}</b></span>
      </div>

      <div className="yw2-chart-plot">
        {data.map((item, index) => (
          <div className="yw2-chart-group" key={index}>
            <div className="yw2-chart-pair">
              <div
                className="yw2-bar revenue"
                title={`Revenue: ${INR(item.revenue)}`}
                style={{ height: item.revenue ? `${Math.max(4, (item.revenue / maximum) * 100)}%` : "0%" }}
              />
              <div
                className="yw2-bar payouts"
                title={`Driver Payouts: ${INR(item.payouts)}`}
                style={{ height: item.payouts ? `${Math.max(4, (item.payouts / maximum) * 100)}%` : "0%" }}
              />
            </div>
            <span>{item.label}</span>
          </div>
        ))}
      </div>

      {revenueTotal === 0 && payoutTotal === 0 && (
        <div className="yw2-chart-empty">No completed revenue or payout records in this period.</div>
      )}

      <p className="yw2-chart-caption">Completed transactions only • Last {days} days</p>
    </div>
  );
}

// Strict Blue / Navy / Teal / Slate palette (Zero yellow, zero violet)
function WalletFlow({ transactions, days }) {
  const periodStart = new Date();
  periodStart.setHours(0, 0, 0, 0);
  periodStart.setDate(periodStart.getDate() - days + 1);
  const startKey = [
    periodStart.getFullYear(),
    String(periodStart.getMonth() + 1).padStart(2, "0"),
    String(periodStart.getDate()).padStart(2, "0")
  ].join("-");

  const filtered = transactions.filter(t => t.status === "Completed" && t.date >= startKey);

  const categories = [
    { name: "Deposits", type: "Deposit", color: "#1d4ed8" },
    { name: "Earnings", type: "Earning", color: "#0ea5e9" },
    { name: "Driver Payouts", type: "Payout", color: "#0f766e" },
    { name: "Refunds", type: "Refund", color: "#0284c7" },
    { name: "Withdrawals", type: "Withdrawal", color: "#475569" }
  ].map(item => ({ ...item, amount: sumAmounts(filtered, item.type) }));

  const total = categories.reduce((s, item) => s + item.amount, 0);
  let position = 0;
  const gradient = categories.map(item => {
    const start = position;
    position += total ? (item.amount / total) * 100 : 0;
    return `${item.color} ${start}% ${position}%`;
  }).join(",");

  return (
    <div className="yw2-flow">
      <div className="yw2-donut" style={{ background: total ? `conic-gradient(${gradient})` : "#cbd5e1" }}>
        <div>
          <strong>{shortINR(total)}</strong>
          <small>Total Flow</small>
        </div>
      </div>

      <div className="yw2-flow-legend">
        {categories.map(item => (
          <div key={item.type}>
            <span><i style={{ background: item.color }} />{item.name}</span>
            <strong>{total ? ((item.amount / total) * 100).toFixed(1) : 0}%</strong>
            <small>{shortINR(item.amount)}</small>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function WalletTransactions({ user }) {
  const actorName = user?.name || "Admin User";
  const isAuthorizedAdmin = !user || user.role === "ADMIN";

  const [wallet, setWallet] = useState(loadWallet);
  const [period, setPeriod] = useState(30);
  const [tab, setTab] = useState("All");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState(null);
  const [bannerMsg, setBannerMsg] = useState("");

  // Modal state: "", "Add Funds", "Withdraw", "Driver Payout", "Reconcile"
  const [modal, setModal] = useState("");
  const [modalStep, setModalStep] = useState("form"); // "form" | "confirm"
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("NEFT");
  const [purpose, setPurpose] = useState(FUNDING_PURPOSES[0]);
  const [bankRef, setBankRef] = useState("");
  const [notes, setNotes] = useState("");
  const [selectedDriverId, setSelectedDriverId] = useState(VERIFIED_DRIVERS[0].id);
  const [payoutCategory, setPayoutCategory] = useState("Ride Earnings");
  const [formError, setFormError] = useState("");

  // Simulated OTP / MFA verification state for outgoing transactions
  const [generatedOtp, setGeneratedOtp] = useState("");
  const [enteredOtp, setEnteredOtp] = useState("");
  const [lastSubmissionSig, setLastSubmissionSig] = useState({ sig: "", at: 0 });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(wallet));
    } catch (error) {
      console.warn("Unable to save wallet:", error);
    }
  }, [wallet]);

  // Sync Support-submitted Passenger Refunds awaiting Admin decision
  const [supportRefunds, setSupportRefunds] = useState(() =>
    (readSupport().refunds || []).filter(r => r.status === "Pending Admin")
  );

  useEffect(() => {
    const syncSupport = () => {
      setSupportRefunds((readSupport().refunds || []).filter(r => r.status === "Pending Admin"));
    };
    window.addEventListener("yellaride-support-change", syncSupport);
    window.addEventListener("storage", syncSupport);
    return () => {
      window.removeEventListener("yellaride-support-change", syncSupport);
      window.removeEventListener("storage", syncSupport);
    };
  }, []);

  const transactions = wallet.transactions;

  // 1. Confirmed Total Wallet Balance (Completed entries only)
  const totalWalletBalance = useMemo(
    () => Number(wallet.openingBalance || 0) + transactions.reduce((sum, t) => sum + completedAmount(t), 0),
    [wallet.openingBalance, transactions]
  );

  // 2. Active Outgoing Obligations (Pending Verification + Processing)
  const activeOutgoing = useMemo(
    () => transactions.filter(t => !isCredit(t.type) && ACTIVE_OUTGOING_STATUSES.has(t.status)),
    [transactions]
  );

  const pendingDriverPayoutsList = activeOutgoing.filter(t => t.type === "Payout");
  const pendingRefundsList = activeOutgoing.filter(t => t.type === "Refund");
  const pendingWithdrawalsList = activeOutgoing.filter(t => t.type === "Withdrawal");

  const pendingDriverPayouts = pendingDriverPayoutsList.reduce((s, t) => s + Number(t.amount || 0), 0);
  const pendingPassengerRefunds = pendingRefundsList.reduce((s, t) => s + Number(t.amount || 0), 0);
  const pendingWithdrawals = pendingWithdrawalsList.reduce((s, t) => s + Number(t.amount || 0), 0);
  const activePendingOutflows = pendingDriverPayouts + pendingPassengerRefunds + pendingWithdrawals;

  // 3. Reserved Funds = Safety Reserve Buffer + ALL active pending outgoing obligations (ZERO double-counting!)
  const safetyReserve = Number(wallet.safetyReserve || SAFETY_RESERVE_BUFFER);
  const reservedFunds = safetyReserve + activePendingOutflows;

  // 4. Available Balance = Total Wallet Balance - Reserved Funds
  const availableBalance = Math.max(0, totalWalletBalance - reservedFunds);

  // 5. Withdrawable Balance = Available Balance - Operational Payout Float (protects immediate payouts/refunds)
  const withdrawableBalance = Math.max(0, availableBalance - PAYOUT_FLOAT_PROTECTION);

  const pendingAll = transactions.filter(t => ACTIVE_OUTGOING_STATUSES.has(t.status));
  const completed = transactions.filter(t => t.status === "Completed");
  const failed = transactions.filter(t => t.status === "Failed");
  const cancelled = transactions.filter(t => t.status === "Cancelled");

  const totalCredits = sumAmounts(transactions, "Deposit") + sumAmounts(transactions, "Earning");
  const totalDebits = sumAmounts(transactions, "Payout") + sumAmounts(transactions, "Refund") + sumAmounts(transactions, "Withdrawal");

  // Chronological Ledger Running Balance (Before -> After for Completed transactions only)
  const ledger = useMemo(() => {
    const ordered = [...transactions].reverse();
    let running = Number(wallet.openingBalance || 0);
    const map = {};
    ordered.forEach(t => {
      const before = running;
      const after = t.status === "Completed" ? before + signedAmount(t) : before;
      map[t.id] = { before, after };
      running = after;
    });
    return map;
  }, [transactions, wallet.openingBalance]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter(t => {
      const matchesTab = tab === "All" || t.type === tab;
      const matchesStatus = statusFilter === "All" || t.status === statusFilter;
      const matchesSearch = !q || [t.id, t.from, t.to, t.description, t.reference, t.utr, t.method]
        .some(v => String(v || "").toLowerCase().includes(q));
      return matchesTab && matchesStatus && matchesSearch;
    });
  }, [transactions, tab, statusFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const selected = transactions.find(t => t.id === selectedId) || null;

  const healthScore = useMemo(() => {
    let score = 100;
    if (availableBalance < 25000) score -= 18;
    score -= Math.min(20, pendingAll.length * 3);
    score -= Math.min(18, failed.length * 6);
    return Math.max(45, score);
  }, [availableBalance, pendingAll.length, failed.length]);

  const openActionModal = actionType => {
    if (!isAuthorizedAdmin) {
      setBannerMsg("Access denied: only authorized Admin accounts can manage Platform Wallet transactions.");
      return;
    }
    setModal(actionType);
    setModalStep("form");
    setAmount("");
    setFormError("");
    setEnteredOtp("");
    setGeneratedOtp("");
    setNotes("");
    setBankRef("");
    if (actionType === "Add Funds") {
      setMethod("NEFT");
      setPurpose(FUNDING_PURPOSES[0]);
    } else if (actionType === "Withdraw") {
      setMethod("IMPS");
    } else if (actionType === "Driver Payout") {
      const firstDriver = VERIFIED_DRIVERS[0];
      setSelectedDriverId(firstDriver.id);
      setAmount(String(firstDriver.due));
      setMethod(firstDriver.destination.includes("@") ? "UPI" : "IMPS");
      setPayoutCategory("Ride Earnings");
    }
  };

  const closeModal = () => {
    setModal("");
    setModalStep("form");
    setFormError("");
    setEnteredOtp("");
    setGeneratedOtp("");
  };

  const selectedDriver = VERIFIED_DRIVERS.find(d => d.id === selectedDriverId) || VERIFIED_DRIVERS[0];
  const numericAmount = Number(amount || 0);
  const isOutgoingModal = modal === "Withdraw" || modal === "Driver Payout";

  const proceedToConfirm = e => {
    e.preventDefault();
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError("Enter a valid transaction amount greater than ₹0.");
      return;
    }

    if (modal === "Add Funds" && !bankRef.trim()) {
      setFormError("Enter the company bank transfer reference or UTR number.");
      return;
    }

    if (modal === "Withdraw") {
      if (numericAmount > withdrawableBalance) {
        setFormError(
          `Insufficient withdrawable balance. Maximum withdrawable is ${INR(withdrawableBalance)} (reserved funds and ₹10,000 payout float are protected).`
        );
        return;
      }
    }

    if (modal === "Driver Payout") {
      if (numericAmount > availableBalance) {
        setFormError(
          `Insufficient available balance. Maximum available for driver payouts is ${INR(availableBalance)}.`
        );
        return;
      }
    }

    // Duplicate transaction guard (same type + amount + destination within 60 seconds)
    const destKey = modal === "Driver Payout" ? selectedDriver.id : VERIFIED_COMPANY_BANK.id;
    const sig = `${modal}:${numericAmount}:${destKey}`;
    if (lastSubmissionSig.sig === sig && Date.now() - lastSubmissionSig.at < 60000) {
      setFormError("Duplicate transaction prevented: an identical request was submitted within the last 60 seconds.");
      return;
    }

    setFormError("");
    if (isOutgoingModal) {
      setGeneratedOtp(makeDemoOtp());
      setEnteredOtp("");
    }
    setModalStep("confirm");
  };

  const confirmAndSubmit = e => {
    e.preventDefault();
    if (isOutgoingModal && enteredOtp.trim() !== generatedOtp) {
      setFormError("Invalid 6-digit verification code. Enter the simulated OTP shown above to proceed.");
      return;
    }

    const txnId = makeTxnId();
    const today = getToday();
    const nowTime = getNowTime();
    const idempotencyKey = `IDEMP-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const destKey = modal === "Driver Payout" ? selectedDriver.id : VERIFIED_COMPANY_BANK.id;

    let newTxn;
    if (modal === "Add Funds") {
      newTxn = {
        id: txnId,
        date: today,
        time: nowTime,
        type: "Deposit",
        amount: numericAmount,
        status: "Pending Verification",
        from: `${VERIFIED_COMPANY_BANK.bankName} (${VERIFIED_COMPANY_BANK.maskedAccount})`,
        to: "Platform Wallet",
        description: notes.trim() ? `${purpose} — ${notes.trim()}` : purpose,
        method,
        reference: bankRef.trim().toUpperCase(),
        utr: "AWAITING-BANK-CREDIT-WEBHOOK",
        provider: "RazorpayX Virtual A/C (Demo)",
        idempotencyKey,
        simulated: true,
        otpVerified: false,
        initiatedBy: actorName,
        history: [
          {
            status: "Pending Verification",
            note: `Funding request created from verified company account · Ref ${bankRef.trim().toUpperCase()}. Balance updates after webhook confirmation.`,
            date: `${today} ${nowTime}`
          }
        ]
      };
    } else if (modal === "Withdraw") {
      const highValNote = numericAmount >= HIGH_VALUE_THRESHOLD
        ? " · Eligible for future Finance Manager secondary check"
        : "";
      newTxn = {
        id: txnId,
        date: today,
        time: nowTime,
        type: "Withdrawal",
        amount: numericAmount,
        status: "Pending Verification",
        from: "Platform Wallet",
        to: `${VERIFIED_COMPANY_BANK.holder} (${VERIFIED_COMPANY_BANK.maskedAccount})`,
        description: notes.trim() || "Company bank excess fund withdrawal",
        method,
        reference: `WD-${txnId}`,
        utr: "AWAITING-GATEWAY-WEBHOOK",
        provider: "RazorpayX Payouts (Demo)",
        idempotencyKey,
        simulated: true,
        otpVerified: true,
        initiatedBy: actorName,
        history: [
          {
            status: "Pending Verification",
            note: `Admin OTP verified (simulated demo) · ${INR(numericAmount)} reserved${highValNote}.`,
            date: `${today} ${nowTime}`
          }
        ]
      };
    } else {
      newTxn = {
        id: txnId,
        date: today,
        time: nowTime,
        type: "Payout",
        amount: numericAmount,
        status: "Pending Verification",
        from: "Platform Wallet",
        to: `Driver - ${selectedDriver.name} (${selectedDriver.id}) · ${selectedDriver.destination}`,
        description: notes.trim() ? `${payoutCategory} — ${notes.trim()}` : `${payoutCategory} settlement`,
        method,
        reference: `PO-${selectedDriver.id}-${txnId.slice(-4)}`,
        utr: "AWAITING-GATEWAY-WEBHOOK",
        provider: method === "UPI" ? "RazorpayX Payouts (Demo)" : "Cashfree Payouts (Demo)",
        idempotencyKey,
        simulated: true,
        otpVerified: true,
        initiatedBy: actorName,
        history: [
          {
            status: "Pending Verification",
            note: `Admin OTP verified (simulated demo) · ${INR(numericAmount)} reserved for verified driver destination.`,
            date: `${today} ${nowTime}`
          }
        ]
      };
    }

    setWallet(prev => ({ ...prev, transactions: [newTxn, ...prev.transactions] }));
    setLastSubmissionSig({ sig: `${modal}:${numericAmount}:${destKey}`, at: Date.now() });
    recordAdminActivity(
      `Wallet ${modal} Initiated`,
      "Wallet",
      actorName,
      `${newTxn.id} · ${INR(numericAmount)} · ${newTxn.to} (${newTxn.status})`,
      "admin",
      "Success"
    );
    setBannerMsg(
      `${modal} (${newTxn.id}) created in Pending Verification. Open its details to simulate backend/webhook processing.`
    );
    setSelectedId(newTxn.id);
    closeModal();
  };

  // Simulated Backend / Webhook Status Progression (Clearly Marked Demo Only)
  const transitionTransaction = (txnId, nextStatus) => {
    if (!isAuthorizedAdmin) return;
    const today = getToday();
    const nowTime = getNowTime();
    let updatedRef = "";
    let updatedType = "";
    let updatedAmt = 0;

    setWallet(prev => ({
      ...prev,
      transactions: prev.transactions.map(t => {
        if (t.id !== txnId) return t;
        updatedRef = t.id;
        updatedType = t.type;
        updatedAmt = t.amount;

        let nextUtr = t.utr;
        let note = "";
        if (nextStatus === "Processing") {
          nextUtr = "PENDING-GATEWAY-UTR";
          note = "Simulated backend validation passed · sent to RazorpayX / Cashfree API (Demo).";
        } else if (nextStatus === "Completed") {
          nextUtr = makeDemoUtr(t.type.slice(0, 3).toUpperCase());
          note = isCredit(t.type)
            ? `Simulated bank credit webhook confirmed · UTR ${nextUtr}. Ledger balance credited.`
            : `Simulated payout webhook confirmed · UTR ${nextUtr}. Reserved amount deducted from ledger.`;
        } else if (nextStatus === "Failed") {
          nextUtr = "ERR-SIM-GATEWAY-FAIL";
          note = "Simulated failure webhook received · reserved funds released back to Available Balance.";
        } else if (nextStatus === "Cancelled") {
          nextUtr = "CANCELLED-BY-ADMIN";
          note = `Cancelled by ${actorName} · reserved funds released back to Available Balance.`;
        }

        return {
          ...t,
          status: nextStatus,
          utr: nextUtr,
          history: [...(t.history || []), { status: nextStatus, note, date: `${today} ${nowTime}` }]
        };
      })
    }));

    if (updatedRef) {
      recordAdminActivity(
        `Wallet ${updatedType} → ${nextStatus}`,
        "Wallet",
        actorName,
        `${updatedRef} · ${INR(updatedAmt)} transitioned to ${nextStatus} (Demo Simulation)`,
        "admin",
        nextStatus === "Failed" ? "Failed" : nextStatus === "Cancelled" ? "Warning" : "Success"
      );
      setBannerMsg(`Demo Simulation: ${updatedRef} updated to ${nextStatus}. Ledger and reserved funds recalculated.`);
    }
  };

  // Support Refund Decision (Admin only — reserves funds in Processing until webhook completes)
  const handleSupportRefundDecision = (refundItem, decision) => {
    if (!isAuthorizedAdmin) return;
    if (decision === "Approved" && Number(refundItem.amount || 0) > availableBalance) {
      setBannerMsg(`Cannot approve ${refundItem.id}: amount ${INR(refundItem.amount)} exceeds Available Balance (${INR(availableBalance)}).`);
      return;
    }

    mutateSupport(actorName, `${decision} passenger refund`, refundItem.id, store => {
      const target = (store.refunds || []).find(r => r.id === refundItem.id);
      if (target) {
        target.status = decision;
        target.adminDecisionBy = actorName;
        target.adminDecisionAt = new Date().toLocaleString("en-IN");
      }
    }, refundItem.status, decision);

    if (decision === "Approved") {
      const today = getToday();
      const nowTime = getNowTime();
      const newTxn = {
        id: `TXN-RF${String(refundItem.id || "").replace(/\D/g, "") || "9001"}`,
        date: today,
        time: nowTime,
        type: "Refund",
        amount: Number(refundItem.amount || 0),
        status: "Processing",
        from: "Platform Wallet",
        to: `Passenger - ${refundItem.requester}`,
        description: `${refundItem.reason} (${refundItem.id})`,
        method: refundItem.method || "UPI",
        reference: refundItem.ticketId || refundItem.id,
        utr: "PENDING-GATEWAY-UTR",
        provider: "RazorpayX Refunds (Demo)",
        idempotencyKey: `IDEMP-${refundItem.id}`,
        simulated: true,
        otpVerified: true,
        initiatedBy: actorName,
        history: [
          {
            status: "Processing",
            note: `Approved by ${actorName} · funds reserved and dispatched to refund gateway (Demo).`,
            date: `${today} ${nowTime}`
          }
        ]
      };
      setWallet(prev => ({ ...prev, transactions: [newTxn, ...prev.transactions] }));
      recordAdminActivity("Passenger Refund Approved", "Wallet", actorName, `${refundItem.id} · ${INR(refundItem.amount)} dispatched for processing`, "admin", "Success");
      setBannerMsg(`Refund ${refundItem.id} approved by Admin and queued in Processing (funds reserved pending webhook).`);
    } else {
      recordAdminActivity("Passenger Refund Rejected", "Wallet", actorName, `${refundItem.id} rejected by ${actorName}`, "admin", "Warning");
      setBannerMsg(`Refund ${refundItem.id} marked Rejected and synced to Support.`);
    }
  };

  const exportLedgerPdf = () => {
    exportTablePdf({
      filename: "YellaRide_Platform_Wallet_Ledger.pdf",
      title: "Platform Wallet & Transactions Ledger",
      subtitle: "Verified company bank funding, driver payouts, passenger refunds, and reserved fund reconciliation",
      summary: [
        { label: "Total Wallet Balance", value: INR(totalWalletBalance) },
        { label: "Available Balance", value: INR(availableBalance) },
        { label: "Reserved Funds", value: INR(reservedFunds) },
        { label: "Withdrawable Balance", value: INR(withdrawableBalance) }
      ],
      headers: ["Txn ID", "Date", "Type", "From", "To", "Method", "UTR / Ref", "Amount", "Status"],
      rows: filtered.map(t => [
        t.id, t.date, t.type, t.from, t.to, t.method, t.utr || t.reference,
        `${isCredit(t.type) ? "+" : "-"}Rs. ${Number(t.amount).toLocaleString("en-IN")}`, t.status
      ]),
      landscape: true
    });
  };

  const tabs = [
    ["All", "All Transactions"],
    ["Payout", "Driver Payouts"],
    ["Refund", "Passenger Refunds"],
    ["Deposit", "Company Deposits"],
    ["Withdrawal", "Admin Withdrawals"],
    ["Earning", "Platform Revenue"]
  ];

  const projectedAfterConfirm = modal === "Add Funds"
    ? totalWalletBalance + numericAmount
    : totalWalletBalance; // Outgoing reserves funds first; ledger updates only on webhook completion

  const projectedReserved = isOutgoingModal ? reservedFunds + numericAmount : reservedFunds;
  const projectedAvailable = Math.max(0, totalWalletBalance - projectedReserved);

  return (
    <div className="yw2-page">
      {/* HEADER */}
      <header className="yw2-header">
        <div className="yw2-heading">
          <span className="yw2-heading-icon"><Wallet size={24} /></span>
          <div>
            <h1>Platform Wallet &amp; Transactions</h1>
            <p>
              Authorized Admin financial ledger — verified company bank funding, protected withdrawals, and separate driver payouts.
            </p>
          </div>
        </div>

        <div className="yw2-header-actions">
          <select value={period} onChange={e => setPeriod(Number(e.target.value))} aria-label="Reporting period">
            <option value={7}>Last 7 Days</option>
            <option value={30}>Last 30 Days</option>
            <option value={90}>Last 90 Days</option>
          </select>

          <button type="button" onClick={() => setModal("Reconcile")}>
            <RefreshCw size={15} /> Reconcile
          </button>

          <button type="button" onClick={exportLedgerPdf}>
            <Download size={15} /> Export PDF
          </button>

          <button type="button" className="yw2-primary" onClick={() => openActionModal("Add Funds")}>
            <Plus size={16} /> Add Funds
          </button>
        </div>
      </header>

      {/* DEMO MODE & ROLE GOVERNANCE BANNER */}
      <div className="yw2-gov-banner">
        <div>
          <ShieldCheck size={17} />
          <span>
            <strong>{isLiveApiEnabled() ? "Connected to Backend API" : "Simulated Demo Ledger"}</strong> — Managed by authorized <strong>Admin</strong> role ({actorName}). Real payouts &amp; bank transfers execute exclusively via Java Spring Boot + RazorpayX / Cashfree webhooks.
          </span>
        </div>
        <span className="yw2-bank-pill">
          <Landmark size={13} /> {VERIFIED_COMPANY_BANK.bankName} ({VERIFIED_COMPANY_BANK.maskedAccount}) · Verified
        </span>
      </div>

      {bannerMsg && (
        <div className="yw2-toast-banner" role="status">
          <CheckCircle2 size={17} />
          <span>{bannerMsg}</span>
          <button type="button" onClick={() => setBannerMsg("")} aria-label="Dismiss notice"><X size={15} /></button>
        </div>
      )}

      {/* SIX WALLET BALANCE CARDS (NO DOUBLE-COUNTING) */}
      <section className="yw2-kpis yw2-kpis-six" aria-label="Wallet Balance Summary">
        <BalanceCard
          title="Total Wallet Balance"
          amount={totalWalletBalance}
          subtitle="Confirmed completed ledger balance"
          icon={Wallet}
          tone="navy"
        />
        <BalanceCard
          title="Available Balance"
          amount={availableBalance}
          subtitle="Total Balance − Reserved Funds"
          icon={CheckCircle2}
          tone="blue"
        />
        <BalanceCard
          title="Reserved Funds"
          amount={reservedFunds}
          subtitle={`₹5,000 buffer + ${shortINR(activePendingOutflows)} active outflows`}
          icon={LockKeyhole}
          tone="steel"
        />
        <BalanceCard
          title="Withdrawable Balance"
          amount={withdrawableBalance}
          subtitle="Excess company funds (keeps ₹10K float)"
          icon={Landmark}
          tone="ice"
        />
        <BalanceCard
          title="Pending Driver Payouts"
          amount={pendingDriverPayouts}
          subtitle={`${pendingDriverPayoutsList.length} payout(s) in verification/processing`}
          icon={CarFront}
          tone="blue"
        />
        <BalanceCard
          title="Pending Passenger Refunds"
          amount={pendingPassengerRefunds}
          subtitle={`${pendingRefundsList.length} ledger + ${supportRefunds.length} support queue`}
          icon={RotateCcw}
          tone="steel"
        />
      </section>

      {/* MAIN TWO-COLUMN LAYOUT */}
      <div className="yw2-layout">
        <main className="yw2-main">
          {/* TOP ANALYTICS GRID */}
          <div className="yw2-analytics">
            {/* PLATFORM WALLET HERO CARD */}
            <section className="yw2-wallet-card">
              <div className="yw2-wallet-top">
                <h3><Wallet size={19} /> Platform Wallet</h3>
                <span className="yw2-wallet-badge">Admin Controlled</span>
              </div>

              <strong className="yw2-wallet-amount">{INR(totalWalletBalance)}</strong>
              <span className="yw2-wallet-label">Confirmed Ledger Balance</span>

              <div className="yw2-wallet-divider" />

              <div className="yw2-wallet-row">
                <span>Total Completed Credits</span>
                <strong>{INR(totalCredits)}</strong>
              </div>
              <div className="yw2-wallet-row">
                <span>Total Completed Debits</span>
                <strong>{INR(totalDebits)}</strong>
              </div>
              <div className="yw2-wallet-row">
                <span>Reserved (Buffer + Pending)</span>
                <strong>{INR(reservedFunds)}</strong>
              </div>
              <div className="yw2-wallet-row">
                <span>Withdrawable to Company Bank</span>
                <strong>{INR(withdrawableBalance)}</strong>
              </div>

              <div className="yw2-wallet-actions yw2-actions-three">
                <button type="button" className="primary-btn" onClick={() => openActionModal("Add Funds")}>
                  <Plus size={15} /> Add Funds
                </button>
                <button type="button" onClick={() => openActionModal("Withdraw")}>
                  <ArrowLeftRight size={15} /> Withdraw
                </button>
                <button type="button" className="payout-btn" onClick={() => openActionModal("Driver Payout")}>
                  <Send size={15} /> Driver Payout
                </button>
              </div>
            </section>

            {/* REVENUE VS DRIVER PAYOUTS */}
            <section className="yw2-card">
              <h3><TrendingUp size={18} /> Revenue vs Driver Payouts</h3>
              <RevenueChart transactions={transactions} days={period} />
            </section>

            {/* WALLET FLOW DONUT */}
            <section className="yw2-card">
              <h3><CircleDollarSign size={18} /> Wallet Flow ({period} Days)</h3>
              <WalletFlow transactions={transactions} days={period} />
            </section>
          </div>

          {/* QUICK INSIGHTS + ALERTS & ACTIONS */}
          <div className="yw2-mid-row">
            <section className="yw2-card">
              <h3><Activity size={18} /> Transaction Lifecycle Summary</h3>
              <div className="yw2-insight-grid">
                {[
                  ["Total", transactions.length],
                  ["Completed", completed.length],
                  ["Active", pendingAll.length],
                  ["Failed / Cancel", failed.length + cancelled.length]
                ].map(([label, value]) => (
                  <div key={label}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
            </section>

            <section className="yw2-card yw2-alerts">
              <h3><ShieldCheck size={18} /> Operational Controls</h3>
              <div className="yw2-alert-grid">
                <button type="button" onClick={() => openActionModal("Add Funds")}>
                  <Wallet size={18} />
                  <span>
                    <strong>Float Coverage</strong>
                    <small>{availableBalance < 25000 ? "Top up recommended" : "Float healthy"}</small>
                  </span>
                </button>
                <button type="button" onClick={() => openActionModal("Driver Payout")}>
                  <CarFront size={18} />
                  <span>
                    <strong>Driver Payouts</strong>
                    <small>{pendingDriverPayoutsList.length} active · {shortINR(pendingDriverPayouts)}</small>
                  </span>
                </button>
                <button type="button" onClick={() => { setTab("Refund"); setPage(1); }}>
                  <RotateCcw size={18} />
                  <span>
                    <strong>Passenger Refunds</strong>
                    <small>{pendingRefundsList.length + supportRefunds.length} pending review</small>
                  </span>
                </button>
              </div>
            </section>
          </div>

          {/* SUPPORT REFUND APPROVAL QUEUE (ADMIN ROLE ONLY) */}
          {supportRefunds.length > 0 && (
            <section className="yw2-support-refunds">
              <div className="yw2-support-refunds-head">
                <div>
                  <h3><RotateCcw size={17} /> Pending Passenger Refund Requests from Support ({supportRefunds.length})</h3>
                  <small>Admin approval reserves the refund amount and dispatches it into Processing until gateway webhook confirms.</small>
                </div>
              </div>
              <div className="yw2-support-refunds-list">
                {supportRefunds.slice(0, 5).map(rf => (
                  <div key={rf.id} className="yw2-support-refund-row">
                    <div>
                      <strong>{rf.id} · {rf.requester}</strong>
                      <small>{rf.reason} · Ticket {rf.ticketId} · {rf.method}</small>
                    </div>
                    <span className="yw2-support-refund-amt">{INR(rf.amount)}</span>
                    <div className="yw2-support-refund-actions">
                      <button type="button" className="approve" onClick={() => handleSupportRefundDecision(rf, "Approved")}>
                        Approve &amp; Queue
                      </button>
                      <button type="button" className="reject" onClick={() => handleSupportRefundDecision(rf, "Rejected")}>
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* TRANSACTION LEDGER TABLE */}
          <section className="yw2-table-card">
            <div className="yw2-tabs">
              {tabs.map(([value, label]) => (
                <button
                  type="button"
                  key={value}
                  className={tab === value ? "active" : ""}
                  onClick={() => { setTab(value); setPage(1); }}
                >
                  {label} ({value === "All" ? transactions.length : transactions.filter(t => t.type === value).length})
                </button>
              ))}
            </div>

            <div className="yw2-filters">
              <div className="yw2-search">
                <Search size={17} />
                <input
                  placeholder="Search transaction ID, UTR, driver, passenger, reference..."
                  value={search}
                  onChange={e => { setSearch(e.target.value); setPage(1); }}
                />
              </div>

              <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }} aria-label="Filter transaction status">
                <option value="All">All Status</option>
                {STATUS_OPTIONS.map(st => <option key={st} value={st}>{st}</option>)}
              </select>

              <button type="button" onClick={() => { setSearch(""); setTab("All"); setStatusFilter("All"); setPage(1); }}>
                <RotateCcw size={15} /> Reset
              </button>
            </div>

            <div className="yw2-table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Transaction ID</th>
                    <th>Date &amp; Time</th>
                    <th>Type</th>
                    <th>From / To</th>
                    <th>Description &amp; UTR</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Balance Before → After</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((t, index) => (
                    <tr key={t.id}>
                      <td>{(currentPage - 1) * PAGE_SIZE + index + 1}</td>
                      <td className="yw2-transaction-id">{t.id}</td>
                      <td>
                        <strong>{formatDate(t.date)}</strong>
                        <small>{t.time}</small>
                      </td>
                      <td><span className={`yw2-type ${t.type.toLowerCase()}`}>{t.type}</span></td>
                      <td>
                        <strong>{t.from}</strong>
                        <small>→ {t.to}</small>
                      </td>
                      <td>
                        <strong>{t.description}</strong>
                        <small>{t.utr || t.reference}</small>
                      </td>
                      <td className={isCredit(t.type) ? "yw2-positive" : "yw2-negative"}>
                        {isCredit(t.type) ? "+" : "−"}{INR(t.amount)}
                      </td>
                      <td><StatusBadge status={t.status} /></td>
                      <td className="yw2-balance-history">
                        {shortINR(ledger[t.id]?.before)} → {shortINR(ledger[t.id]?.after)}
                      </td>
                      <td>
                        <button type="button" className="yw2-eye" onClick={() => setSelectedId(t.id)} title="View transaction details">
                          <Eye size={17} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {visible.length === 0 && (
                    <tr><td colSpan={10} className="yw2-empty">No matching transactions found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="yw2-pagination">
              <span>
                Showing {filtered.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0}–{Math.min(currentPage * PAGE_SIZE, filtered.length)} of {filtered.length} transactions
              </span>
              <div>
                <button type="button" disabled={currentPage === 1} onClick={() => setPage(p => Math.max(1, p - 1))} aria-label="Previous page">
                  <ChevronLeft size={16} />
                </button>
                <span>Page {currentPage} of {totalPages}</span>
                <button type="button" disabled={currentPage === totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))} aria-label="Next page">
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </section>
        </main>

        {/* RIGHT SIDEBAR */}
        <aside className="yw2-sidebar">
          <section className="yw2-card">
            <h3><Landmark size={18} /> Verified Company Bank</h3>
            <div className="yw2-company-box">
              <strong>{VERIFIED_COMPANY_BANK.holder}</strong>
              <span>{VERIFIED_COMPANY_BANK.bankName}</span>
              <small>A/C: {VERIFIED_COMPANY_BANK.maskedAccount} · IFSC: {VERIFIED_COMPANY_BANK.ifsc}</small>
              <em className="yw2-verified-chip"><CheckCircle2 size={13} /> Verified Payout &amp; Funding Account</em>
            </div>
            <p className="yw2-side-note">
              Admin withdrawals are strictly locked to this verified company bank account. Personal or unverified accounts are blocked.
            </p>
          </section>

          <section className="yw2-card">
            <h3><CarFront size={18} /> Driver Payouts Overview</h3>
            <div className="yw2-side-row">
              <span>Total Driver Payouts</span>
              <strong>{transactions.filter(t => t.type === "Payout").length}</strong>
            </div>
            <div className="yw2-side-row">
              <span>Completed</span>
              <strong>{completed.filter(t => t.type === "Payout").length}</strong>
            </div>
            <div className="yw2-side-row">
              <span>Active (Reserved)</span>
              <strong>{pendingDriverPayoutsList.length}</strong>
            </div>
            <div className="yw2-side-row">
              <span>Pending Amount</span>
              <strong className="yw2-negative">{INR(pendingDriverPayouts)}</strong>
            </div>
            <button type="button" className="yw2-outline" onClick={() => openActionModal("Driver Payout")}>
              Initiate Driver Payout <ArrowRight size={15} />
            </button>
          </section>

          <section className="yw2-card">
            <h3><ShieldCheck size={18} /> Wallet Health &amp; Governance</h3>
            <div className="yw2-health-heading">
              <strong>{healthScore}%</strong>
              <span>{healthScore >= 85 ? "Healthy" : "Monitor"}</span>
            </div>
            <div className="yw2-health-bar"><div style={{ width: `${healthScore}%` }} /></div>
            <div className="yw2-health-list">
              <p><CheckCircle2 size={15} /> Zero double-counting ledger math</p>
              <p><LockKeyhole size={15} /> OTP/MFA enabled for outgoing flows</p>
              <p><Clock3 size={15} /> {pendingAll.length} transaction(s) awaiting webhook</p>
              <p><AlertTriangle size={15} /> {failed.length} failed · {cancelled.length} cancelled</p>
            </div>
            <small className="yw2-disclaimer">
              Optional future provision: transactions ≥ {shortINR(HIGH_VALUE_THRESHOLD)} can route to Finance Manager secondary verification in backend policy.
            </small>
          </section>
        </aside>
      </div>

      {/* TRANSACTION DETAILS & DEMO WEBHOOK DRAWER */}
      {selected && (
        <div className="yw2-overlay" onMouseDown={e => { if (e.target === e.currentTarget) setSelectedId(null); }}>
          <aside className="yw2-drawer" role="dialog" aria-modal="true" aria-label={`Transaction ${selected.id}`}>
            <div className="yw2-drawer-header">
              <div>
                <h2>Transaction Details</h2>
                <p>{selected.id} · {selected.simulated ? "Simulated Demo Record" : "Live Ledger"}</p>
              </div>
              <button type="button" onClick={() => setSelectedId(null)} aria-label="Close"><X size={20} /></button>
            </div>

            <div className="yw2-drawer-content">
              <div className="yw2-detail-amount">
                <span>{selected.type}</span>
                <strong>{isCredit(selected.type) ? "+" : "−"}{INR(selected.amount)}</strong>
                <StatusBadge status={selected.status} />
              </div>

              {/* WORKFLOW PIPELINE VISUAL */}
              <section className="yw2-detail-section">
                <h3><FileCheck2 size={16} /> Settlement Pipeline</h3>
                <div className="yw2-pipeline">
                  {[
                    ["Initiated", true],
                    ["OTP / MFA", selected.otpVerified || isCredit(selected.type)],
                    ["Gateway API", ["Processing", "Completed", "Failed"].includes(selected.status)],
                    ["Webhook", ["Completed", "Failed"].includes(selected.status)],
                    ["Ledger", selected.status === "Completed"]
                  ].map(([stepLabel, done]) => (
                    <span key={stepLabel} className={done ? "done" : ""}>{stepLabel}</span>
                  ))}
                </div>
              </section>

              {/* SIMULATED DEMO WEBHOOK CONTROLS (ONLY FOR PENDING VERIFICATION / PROCESSING) */}
              {ACTIVE_OUTGOING_STATUSES.has(selected.status) && (
                <section className="yw2-detail-section yw2-sim-box">
                  <h3><RefreshCw size={16} /> Demo Webhook &amp; Lifecycle Controls</h3>
                  <p className="yw2-sim-notice">
                    <strong>SIMULATED DEMO ONLY:</strong> No real money or bank transfer is executed. Use these controls to test how your Java Spring Boot + RazorpayX / Cashfree webhook updates the ledger and reserved funds.
                  </p>
                  <div className="yw2-sim-actions">
                    {selected.status === "Pending Verification" && (
                      <button type="button" className="sim-process" onClick={() => transitionTransaction(selected.id, "Processing")}>
                        Send to Gateway (Processing)
                      </button>
                    )}
                    <button type="button" className="sim-complete" onClick={() => transitionTransaction(selected.id, "Completed")}>
                      <CheckCircle2 size={15} /> Simulate Webhook: Completed
                    </button>
                    <button type="button" className="sim-fail" onClick={() => transitionTransaction(selected.id, "Failed")}>
                      <AlertTriangle size={15} /> Simulate Webhook: Failed
                    </button>
                    <button type="button" className="sim-cancel" onClick={() => transitionTransaction(selected.id, "Cancelled")}>
                      <Ban size={15} /> Cancel &amp; Release Funds
                    </button>
                  </div>
                </section>
              )}

              <section className="yw2-detail-section">
                <h3>Transaction Information</h3>
                {[
                  ["Transaction ID", selected.id],
                  ["Date & Time", `${formatDate(selected.date)} · ${selected.time}`],
                  ["Sender", selected.from],
                  ["Receiver", selected.to],
                  ["Payment Method", selected.method],
                  ["Gateway / Rail", selected.provider || "RazorpayX / Cashfree"],
                  ["Bank Reference", selected.reference],
                  ["UTR Number", selected.utr || "Pending Gateway UTR"],
                  ["Idempotency Key", selected.idempotencyKey || "—"],
                  ["Initiated By", `${selected.initiatedBy || actorName} (Admin)`],
                  ["Balance Before", INR(ledger[selected.id]?.before)],
                  ["Balance After", INR(ledger[selected.id]?.after)]
                ].map(([label, value]) => (
                  <div className="yw2-detail-row" key={label}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}
              </section>

              <section className="yw2-detail-section">
                <h3><History size={16} /> Status History</h3>
                {(selected.history || []).map((item, idx) => (
                  <div className="yw2-history-item" key={idx}>
                    <CheckCircle2 size={16} />
                    <div>
                      <strong>{item.status}</strong>
                      <small>{item.note}</small>
                      {item.date && <small>{item.date}</small>}
                    </div>
                  </div>
                ))}
              </section>
            </div>
          </aside>
        </div>
      )}

      {/* ADD FUNDS / WITHDRAW / DRIVER PAYOUT MODAL */}
      {(modal === "Add Funds" || modal === "Withdraw" || modal === "Driver Payout") && (
        <div className="yw2-modal-overlay" onMouseDown={e => { if (e.target === e.currentTarget) closeModal(); }}>
          <form className="yw2-modal" onSubmit={modalStep === "form" ? proceedToConfirm : confirmAndSubmit}>
            <div className="yw2-modal-header">
              <div>
                <h2>{modal}</h2>
                <small>
                  {modalStep === "form" ? "Step 1 of 2 — Details & Validation" : "Step 2 of 2 — Confirmation & Security Check"}
                </small>
              </div>
              <button type="button" onClick={closeModal} aria-label="Close"><X size={20} /></button>
            </div>

            {modalStep === "form" ? (
              <>
                <div className="yw2-verified-bank-strip">
                  <Landmark size={17} />
                  <div>
                    <strong>
                      {modal === "Add Funds"
                        ? `Source: ${VERIFIED_COMPANY_BANK.holder} (${VERIFIED_COMPANY_BANK.maskedAccount})`
                        : modal === "Withdraw"
                          ? `Locked Destination: ${VERIFIED_COMPANY_BANK.holder} (${VERIFIED_COMPANY_BANK.maskedAccount})`
                          : `Verified Driver Destination: ${selectedDriver.bankLabel}`}
                    </strong>
                    <small>
                      {modal === "Withdraw"
                        ? `IFSC ${VERIFIED_COMPANY_BANK.ifsc} · Personal or unverified bank accounts are strictly blocked.`
                        : modal === "Add Funds"
                          ? `Verified ICICI Current A/C · Balance updates only after funding webhook confirmation.`
                          : `Driver payouts are tracked separately from Admin withdrawals.`}
                    </small>
                  </div>
                </div>

                <div className="yw2-balance-preview">
                  <div><span>Total Wallet Balance</span><strong>{INR(totalWalletBalance)}</strong></div>
                  <div><span>Reserved Funds</span><strong>{INR(reservedFunds)}</strong></div>
                  <div><span>Available Balance</span><strong>{INR(availableBalance)}</strong></div>
                  {modal === "Withdraw" && (
                    <div className="yw2-projected"><span>Max Withdrawable</span><strong>{INR(withdrawableBalance)}</strong></div>
                  )}
                </div>

                {modal === "Driver Payout" && (
                  <>
                    <label>
                      Select Verified Driver
                      <select
                        value={selectedDriverId}
                        onChange={e => {
                          const nextDrv = VERIFIED_DRIVERS.find(d => d.id === e.target.value) || VERIFIED_DRIVERS[0];
                          setSelectedDriverId(nextDrv.id);
                          setAmount(String(nextDrv.due));
                          setMethod(nextDrv.destination.includes("@") ? "UPI" : "IMPS");
                          setFormError("");
                        }}
                      >
                        {VERIFIED_DRIVERS.map(d => (
                          <option key={d.id} value={d.id}>
                            {d.name} ({d.id} · {d.service}) — Due {shortINR(d.due)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Payout Category
                      <select value={payoutCategory} onChange={e => setPayoutCategory(e.target.value)}>
                        <option>Ride Earnings</option>
                        <option>Parcel Earnings</option>
                        <option>Ride &amp; Parcel Settlement</option>
                        <option>Driver Ranking Bonus</option>
                      </select>
                    </label>
                  </>
                )}

                {modal === "Add Funds" && (
                  <label>
                    Funding Purpose
                    <select value={purpose} onChange={e => setPurpose(e.target.value)}>
                      {FUNDING_PURPOSES.map(p => <option key={p}>{p}</option>)}
                    </select>
                  </label>
                )}

                <label>
                  Amount (₹)
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={amount}
                    onChange={e => { setAmount(e.target.value); setFormError(""); }}
                    placeholder={modal === "Withdraw" ? `Max ${Math.floor(withdrawableBalance)}` : "Enter amount in ₹"}
                    required
                  />
                </label>

                <label>
                  Payment Method
                  <select value={method} onChange={e => setMethod(e.target.value)}>
                    {modal === "Add Funds" ? (
                      <>
                        <option value="NEFT">NEFT</option>
                        <option value="IMPS">IMPS</option>
                        <option value="RTGS">RTGS</option>
                        <option value="UPI">UPI</option>
                      </>
                    ) : modal === "Withdraw" ? (
                      <>
                        <option value="IMPS">IMPS (Instant Company Transfer)</option>
                        <option value="NEFT">NEFT</option>
                        <option value="RTGS">RTGS (₹2L+)</option>
                      </>
                    ) : (
                      <>
                        <option value="UPI">UPI (RazorpayX / Cashfree)</option>
                        <option value="IMPS">IMPS Bank Transfer</option>
                        <option value="NEFT">NEFT Bank Transfer</option>
                      </>
                    )}
                  </select>
                </label>

                {modal === "Add Funds" && (
                  <label>
                    Bank Transaction Reference / UTR
                    <input
                      type="text"
                      value={bankRef}
                      onChange={e => { setBankRef(e.target.value); setFormError(""); }}
                      placeholder="e.g. UTR20261223ICIC482199"
                      required
                    />
                  </label>
                )}

                <label>
                  Description / Audit Note {modal === "Add Funds" ? "(Optional)" : ""}
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                    placeholder="Add clear accounting note for Admin activity log..."
                  />
                </label>

                {formError && <p className="yw2-form-error" role="alert">{formError}</p>}

                <div className="yw2-modal-actions">
                  <button type="button" onClick={closeModal}>Cancel</button>
                  <button type="submit" className="yw2-primary">Review &amp; Confirm →</button>
                </div>
              </>
            ) : (
              <>
                <div className="yw2-confirm-summary">
                  <div><span>Action</span><strong>{modal}</strong></div>
                  <div><span>Amount</span><strong>{INR(numericAmount)}</strong></div>
                  <div><span>Payment Rail</span><strong>{method}</strong></div>
                  <div>
                    <span>{modal === "Add Funds" ? "Source Account" : "Verified Destination"}</span>
                    <strong>
                      {modal === "Driver Payout"
                        ? `${selectedDriver.name} (${selectedDriver.destination})`
                        : `${VERIFIED_COMPANY_BANK.holder} (${VERIFIED_COMPANY_BANK.maskedAccount})`}
                    </strong>
                  </div>
                  <div><span>Projected Total Balance (on confirm)</span><strong>{INR(projectedAfterConfirm)}</strong></div>
                  <div><span>Projected Available (while processing)</span><strong>{INR(projectedAvailable)}</strong></div>
                </div>

                {modal === "Withdraw" && numericAmount >= HIGH_VALUE_THRESHOLD && (
                  <div className="yw2-highvalue-note">
                    <ShieldCheck size={16} />
                    <span>High-value transaction (≥ {shortINR(HIGH_VALUE_THRESHOLD)}): optional future backend policy can require Finance Manager confirmation.</span>
                  </div>
                )}

                {isOutgoingModal && (
                  <div className="yw2-otp-box">
                    <div className="yw2-otp-head">
                      <strong><KeyRound size={16} /> Admin OTP / MFA Verification</strong>
                      <span className="yw2-demo-chip">SIMULATED DEMO OTP</span>
                    </div>
                    <p>
                      Demo code for testing: <strong className="yw2-otp-code">{generatedOtp}</strong>
                      <small>In production, this 6-digit MFA code is verified server-side via SMS/Authenticator before calling RazorpayX / Cashfree.</small>
                    </p>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={enteredOtp}
                      onChange={e => { setEnteredOtp(e.target.value.replace(/\D/g, "")); setFormError(""); }}
                      placeholder="Enter 6-digit verification code"
                      required
                    />
                  </div>
                )}

                {formError && <p className="yw2-form-error" role="alert">{formError}</p>}

                <div className="yw2-modal-actions">
                  <button type="button" onClick={() => { setModalStep("form"); setFormError(""); }}>← Back</button>
                  <button type="submit" className="yw2-primary">
                    {isOutgoingModal ? "Verify OTP & Submit Request" : "Submit Funding Request"}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      )}

      {/* RECONCILIATION MODAL */}
      {modal === "Reconcile" && (
        <div className="yw2-modal-overlay" onMouseDown={e => { if (e.target === e.currentTarget) closeModal(); }}>
          <div className="yw2-modal" role="dialog" aria-modal="true" aria-label="Ledger Reconciliation">
            <div className="yw2-modal-header">
              <h2>Ledger Reconciliation Summary</h2>
              <button type="button" onClick={closeModal} aria-label="Close"><X size={20} /></button>
            </div>
            <div className="yw2-reconcile-grid">
              <div><span>Opening Balance</span><strong>{INR(wallet.openingBalance)}</strong></div>
              <div><span>Completed Credits</span><strong className="yw2-positive">+{INR(totalCredits)}</strong></div>
              <div><span>Completed Debits</span><strong className="yw2-negative">−{INR(totalDebits)}</strong></div>
              <div><span>Total Wallet Balance</span><strong>{INR(totalWalletBalance)}</strong></div>
              <div><span>Reserved Funds (Buffer + Active)</span><strong>{INR(reservedFunds)}</strong></div>
              <div><span>Available / Withdrawable</span><strong>{INR(availableBalance)} / {INR(withdrawableBalance)}</strong></div>
            </div>
            <p className="yw2-reconcile-warning">
              Automated bank &amp; UTR reconciliation runs via your Java Spring Boot backend + RazorpayX / Cashfree webhooks. This view validates local demo ledger math with zero double-counting.
            </p>
            <div className="yw2-modal-actions">
              <button type="button" className="yw2-primary" onClick={closeModal}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

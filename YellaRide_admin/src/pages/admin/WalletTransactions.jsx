
import React, { useEffect, useMemo, useState } from "react";
import {
  Wallet, Plus, Download, RefreshCw, Search, Eye, X,
  Clock3, AlertTriangle, CheckCircle2, TrendingUp,
  CarFront, ShieldCheck, Landmark, CreditCard,
  ChevronLeft, ChevronRight, RotateCcw, LockKeyhole,
  CalendarDays, ArrowLeftRight, ArrowRight, Activity,
  History, Receipt, CircleDollarSign, Filter
} from "lucide-react";
import "./WalletTransactions.css";
import { exportTablePdf } from "../../utils/exportPdf";

/*
  YELLARIDE WALLET — FRONTEND INTEGRATION READY

  Data is currently loaded from localStorage.
  Replace load/save with backend API calls when available.

  IMPORTANT:
  - Balance changes only when a transaction is Completed.
  - Add Funds creates a funding request.
  - Withdrawal creates an approval request.
  - Settlement verification must be done by backend.
  - No frontend button can confirm a real payment.
*/

const STORAGE_KEY = "yellaride_wallet_product_v1";
const PAGE_SIZE = 6;
const OPENING_BALANCE = 18400;
const RESERVED_FUNDS = 5000;

const DEMO_TRANSACTIONS = [
  ["TXN-78421","2026-12-14","Deposit",25000,"Completed","ICICI Bank","Platform Wallet","Wallet funding","Bank Transfer"],
  ["TXN-78420","2026-12-14","Payout",4320,"Completed","Platform Wallet","Driver - Ravi Kumar","Ride earnings settlement","UPI"],
  ["TXN-78419","2026-12-13","Refund",280,"Completed","Platform Wallet","Passenger - Priya Sharma","Ride cancellation refund","UPI"],
  ["TXN-78418","2026-12-13","Withdrawal",10000,"Processing","Platform Wallet","Operations Bank","Operations transfer","Bank Transfer"],
  ["TXN-78417","2026-12-13","Earning",6840,"Completed","Platform Revenue","Platform Wallet","Ride commission","Internal"],
  ["TXN-78416","2026-12-12","Deposit",15000,"Completed","HDFC Bank","Platform Wallet","Wallet recharge","Bank Transfer"],
  ["TXN-78415","2026-12-12","Payout",5250,"Completed","Platform Wallet","Driver - Kiran Rao","Driver settlement","UPI"],
  ["TXN-78414","2026-12-11","Refund",450,"Completed","Platform Wallet","Passenger - Arun Kumar","Fare adjustment refund","UPI"],
  ["TXN-78413","2026-12-11","Earning",8120,"Completed","Platform Revenue","Platform Wallet","Ride commission","Internal"],
  ["TXN-78412","2026-12-10","Payout",3600,"Completed","Platform Wallet","Driver - Manoj Varma","Driver payout","Bank Transfer"],
  ["TXN-78411","2026-12-10","Deposit",20000,"Completed","SBI Bank","Platform Wallet","Wallet funding","Bank Transfer"],
  ["TXN-78410","2026-12-09","Refund",620,"Pending","Platform Wallet","Passenger - Meera Nair","Duplicate payment refund","UPI"],
  ["TXN-78409","2026-12-09","Withdrawal",5000,"Completed","Platform Wallet","Business Bank","Operations withdrawal","Bank Transfer"],
  ["TXN-78408","2026-12-08","Earning",4920,"Completed","Platform Revenue","Platform Wallet","Service commission","Internal"],
  ["TXN-78407","2026-12-08","Payout",4200,"Pending","Platform Wallet","Driver - Arjun Reddy","Driver settlement","UPI"],
  ["TXN-78406","2026-12-07","Payout",3100,"Failed","Platform Wallet","Driver - Sai Teja","Driver payout","UPI"],
  ["TXN-78405","2026-12-06","Deposit",12000,"Completed","Axis Bank","Platform Wallet","Wallet funding","Bank Transfer"],
  ["TXN-78404","2026-12-05","Refund",360,"Processing","Platform Wallet","Passenger - Nisha Rao","Fare dispute refund","UPI"]
];

const initialTransactions = DEMO_TRANSACTIONS.map((r, index) => ({
  id: r[0],
  date: r[1],
  time: `${String(9 + index % 9).padStart(2, "0")}:30`,
  type: r[2],
  amount: r[3],
  status: r[4],
  from: r[5],
  to: r[6],
  description: r[7],
  method: r[8],
  reference: `YR-REF-${78421 - index}`,
  initiatedBy: "YellaRide System",
  history: [
    {
      status: r[4],
      note: "Imported transaction record",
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

const isCredit = type =>
  type === "Deposit" || type === "Earning";

const signedAmount = transaction =>
  (isCredit(transaction.type) ? 1 : -1) * transaction.amount;

const completedAmount = transaction =>
  transaction.status === "Completed"
    ? signedAmount(transaction)
    : 0;

const sumAmounts = (items, type, status = "Completed") =>
  items
    .filter(t => t.type === type && t.status === status)
    .reduce((sum, t) => sum + Number(t.amount), 0);

const getToday = () => {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0")
  ].join("-");
};

const formatDate = value => {
  if (!value) return "-";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
};

const newId = () =>
  `TXN-${Date.now()}-${Math.random()
    .toString(36).slice(2, 6).toUpperCase()}`;

function loadWallet() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.transactions)) {
      return saved;
    }
  } catch (error) {
    console.warn("Wallet storage error:", error);
  }

  return {
    openingBalance: OPENING_BALANCE,
    reservedFunds: RESERVED_FUNDS,
    transactions: initialTransactions
  };
}

function StatusBadge({ status }) {
  return (
    <span className={`yw2-status ${status.toLowerCase().replaceAll(" ", "-")}`}>
      {status}
    </span>
  );
}

function KpiCard({ title, amount, count, icon: Icon, tone }) {
  return (
    <article className={`yw2-kpi ${tone}`}>
      <div className="yw2-kpi-icon"><Icon size={24} /></div>
      <div>
        <span>{title}</span>
        <strong>{INR(amount)}</strong>
        <small>{count}</small>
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
      const startOffset = Math.min(
        days - 1,
        endOffset + bucketSize - 1
      );

      const bucketStart = new Date(end);
      bucketStart.setDate(end.getDate() - startOffset);

      const bucketEnd = new Date(end);
      bucketEnd.setDate(end.getDate() - endOffset);

      const startKey = [
        bucketStart.getFullYear(),
        String(bucketStart.getMonth() + 1).padStart(2, "0"),
        String(bucketStart.getDate()).padStart(2, "0")
      ].join("-");

      const endKey = [
        bucketEnd.getFullYear(),
        String(bucketEnd.getMonth() + 1).padStart(2, "0"),
        String(bucketEnd.getDate()).padStart(2, "0")
      ].join("-");

      const records = transactions.filter(t =>
        t.status === "Completed" &&
        t.date >= startKey &&
        t.date <= endKey
      );

      return {
        label: days === 7
          ? bucketEnd.toLocaleDateString("en-IN", { weekday: "short" })
          : `${bucketStart.getDate()}-${bucketEnd.getDate()}`,
        revenue: sumAmounts(records, "Earning"),
        payouts: sumAmounts(records, "Payout")
      };
    });
  }, [transactions, days]);

  const maximum = Math.max(
    1,
    ...data.flatMap(item => [item.revenue, item.payouts])
  );

  const revenueTotal = data.reduce((s, d) => s + d.revenue, 0);
  const payoutTotal = data.reduce((s, d) => s + d.payouts, 0);

  return (
    <div className="yw2-chart">
      <div className="yw2-chart-summary">
        <span className="yw2-blue-dot">
          Revenue <b>{shortINR(revenueTotal)}</b>
        </span>
        <span className="yw2-green-dot">
          Payouts <b>{shortINR(payoutTotal)}</b>
        </span>
      </div>

      <div className="yw2-chart-plot">
        {data.map((item, index) => (
          <div className="yw2-chart-group" key={index}>
            <div className="yw2-chart-pair">
              <div
                className="yw2-bar revenue"
                title={`Revenue: ${INR(item.revenue)}`}
                style={{
                  height: item.revenue
                    ? `${Math.max(3, item.revenue / maximum * 100)}%`
                    : "0%"
                }}
              />
              <div
                className="yw2-bar payouts"
                title={`Payouts: ${INR(item.payouts)}`}
                style={{
                  height: item.payouts
                    ? `${Math.max(3, item.payouts / maximum * 100)}%`
                    : "0%"
                }}
              />
            </div>
            <span>{item.label}</span>
          </div>
        ))}
      </div>

      {revenueTotal === 0 && payoutTotal === 0 && (
        <div className="yw2-chart-empty">
          No completed revenue or payout records in this period.
        </div>
      )}

      <p className="yw2-chart-caption">
        Completed transactions only • Last {days} days
      </p>
    </div>
  );
}

function WalletFlow({ transactions, days }) {
  const periodStart = new Date();
  periodStart.setHours(0, 0, 0, 0);
  periodStart.setDate(periodStart.getDate() - days + 1);

  const startKey = [
    periodStart.getFullYear(),
    String(periodStart.getMonth() + 1).padStart(2, "0"),
    String(periodStart.getDate()).padStart(2, "0")
  ].join("-");

  const filtered = transactions.filter(t =>
    t.status === "Completed" && t.date >= startKey
  );

  const categories = [
    { name: "Deposits", type: "Deposit", color: "#1675ef" },
    { name: "Earnings", type: "Earning", color: "#13b981" },
    { name: "Payouts", type: "Payout", color: "#f59e0b" },
    { name: "Refunds", type: "Refund", color: "#8856ec" },
    { name: "Withdrawals", type: "Withdrawal", color: "#94a3b8" }
  ].map(item => ({
    ...item,
    amount: sumAmounts(filtered, item.type)
  }));

  const total = categories.reduce((s, item) => s + item.amount, 0);

  let position = 0;
  const gradient = categories.map(item => {
    const start = position;
    position += total ? item.amount / total * 100 : 0;
    return `${item.color} ${start}% ${position}%`;
  }).join(",");

  return (
    <div className="yw2-flow">
      <div
        className="yw2-donut"
        style={{
          background: total
            ? `conic-gradient(${gradient})`
            : "#e2e8f0"
        }}
      >
        <div>
          <strong>{shortINR(total)}</strong>
          <small>Total Flow</small>
        </div>
      </div>

      <div className="yw2-flow-legend">
        {categories.map(item => (
          <div key={item.type}>
            <span>
              <i style={{ background: item.color }} />
              {item.name}
            </span>
            <strong>
              {total ? (item.amount / total * 100).toFixed(1) : 0}%
            </strong>
            <small>{shortINR(item.amount)}</small>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function WalletTransactions() {
  const [wallet, setWallet] = useState(loadWallet);
  const [period, setPeriod] = useState(30);
  const [tab, setTab] = useState("All");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState(null);

  const [modal, setModal] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("Bank Transfer");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(wallet));
    } catch (error) {
      console.warn("Unable to save wallet:", error);
    }
  }, [wallet]);

  const transactions = wallet.transactions;

  const balance = useMemo(() =>
    wallet.openingBalance +
    transactions.reduce((sum, t) => sum + completedAmount(t), 0),
    [wallet]
  );

  const pendingStatuses = [
    "Pending",
    "Processing",
    "Pending Approval",
    "Approved"
  ];

  const pending = transactions.filter(t =>
    pendingStatuses.includes(t.status)
  );

  const pendingOutflows = pending
    .filter(t => !isCredit(t.type))
    .reduce((sum, t) => sum + t.amount, 0);

  const reserved = Number(wallet.reservedFunds || 0);

  // Reserved funds and unsettled outgoing requests are excluded.
  const available = balance - reserved - pendingOutflows;

  const driverPending = pending.filter(t => t.type === "Payout");
  const refundPending = pending.filter(t => t.type === "Refund");

  const driverDue = driverPending.reduce((s, t) => s + t.amount, 0);
  const refundDue = refundPending.reduce((s, t) => s + t.amount, 0);

  const pendingTotal = pending.reduce((s, t) => s + t.amount, 0);

  const completed = transactions.filter(t => t.status === "Completed");
  const failed = transactions.filter(t => t.status === "Failed");

  const credits =
    sumAmounts(transactions, "Deposit") +
    sumAmounts(transactions, "Earning");

  const debits =
    sumAmounts(transactions, "Payout") +
    sumAmounts(transactions, "Refund") +
    sumAmounts(transactions, "Withdrawal");

  const ledger = useMemo(() => {
    const ordered = [...transactions].sort((a, b) =>
      a.date.localeCompare(b.date) ||
      a.time.localeCompare(b.time) ||
      a.id.localeCompare(b.id)
    );

    let running = wallet.openingBalance;
    const result = {};

    for (const t of ordered) {
      const before = running;
      running += completedAmount(t);
      result[t.id] = { before, after: running };
    }

    return result;
  }, [transactions, wallet.openingBalance]);

  const filtered = useMemo(() => {
    return transactions
      .filter(t => {
        const matchesTab = tab === "All" || t.type === tab;
        const matchesStatus =
          statusFilter === "All" || t.status === statusFilter;

        const text = [
          t.id, t.type, t.from, t.to,
          t.description, t.reference, t.method
        ].join(" ").toLowerCase();

        return matchesTab &&
          matchesStatus &&
          text.includes(search.toLowerCase());
      })
      .sort((a, b) =>
        b.date.localeCompare(a.date) ||
        b.time.localeCompare(a.time)
      );
  }, [transactions, tab, statusFilter, search]);

  const totalPages = Math.max(
    1, Math.ceil(filtered.length / PAGE_SIZE)
  );

  const currentPage = Math.min(page, totalPages);

  const visible = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const selected = transactions.find(t => t.id === selectedId);

  const enteredAmount = Number(amount) || 0;
  const isAdding = modal === "Add Funds";

  const projectedBalance = isAdding
    ? balance + enteredAmount
    : balance - enteredAmount;

  const projectedAvailable = isAdding
    ? available + enteredAmount
    : available - enteredAmount;

  const openForm = type => {
    setModal(type);
    setAmount("");
    setMethod("Bank Transfer");
    setNotes("");
    setFormError("");
  };

  const createRequest = event => {
    event.preventDefault();

    const value = Number(amount);

    if (!Number.isFinite(value) || value <= 0) {
      setFormError("Enter a valid amount greater than zero.");
      return;
    }

    if (Math.round(value * 100) !== value * 100) {
      setFormError("Amount cannot have more than two decimal places.");
      return;
    }

    if (!isAdding && value > Math.max(0, available)) {
      setFormError("Insufficient available wallet balance.");
      return;
    }

    const timestamp = new Date();

    const transaction = {
      id: newId(),
      date: getToday(),
      time: timestamp.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      }),
      type: isAdding ? "Deposit" : "Withdrawal",
      amount: value,
      status: isAdding ? "Pending" : "Pending Approval",
      from: isAdding ? "Funding Account" : "Platform Wallet",
      to: isAdding ? "Platform Wallet" : "Operations Bank",
      description: notes.trim() || (
        isAdding ? "Wallet funding request" : "Withdrawal request"
      ),
      method,
      reference: `YR-REQ-${Date.now()}`,
      initiatedBy: "Admin User",
      history: [{
        status: isAdding ? "Pending" : "Pending Approval",
        note: "Request created",
        date: timestamp.toISOString()
      }]
    };

    setWallet(prev => ({
      ...prev,
      transactions: [transaction, ...prev.transactions]
    }));

    setModal("");
    setTab("All");
    setStatusFilter("All");
    setPage(1);
    setSelectedId(transaction.id);
  };

  const exportCSV = () => {
    const headers = [
      "Txn ID", "Date", "Type", "Sender",
      "Receiver", "Amount", "Status", "Method",
      "Reference", "Before", "After"
    ];

    const rows = filtered.map(t => [
      t.id, t.date, t.type, t.from, t.to,
      `Rs. ${Number(t.amount || 0).toLocaleString("en-IN")}`,
      t.status, t.method, t.reference,
      ledger[t.id]?.before != null ? `Rs. ${Number(ledger[t.id].before).toLocaleString("en-IN")}` : "-",
      ledger[t.id]?.after != null ? `Rs. ${Number(ledger[t.id].after).toLocaleString("en-IN")}` : "-"
    ]);

    exportTablePdf({
      filename: "YellaRide_Wallet_Transactions.pdf",
      title: "Wallet & Transactions Ledger",
      subtitle: "Platform wallet credits, debits, settlements, and balance reconciliation history",
      summary: [
        { label: "Available Balance", value: `Rs. ${Number(available || 0).toLocaleString("en-IN")}` },
        { label: "Transactions", value: filtered.length },
        { label: "Pending", value: pending.length },
        { label: "Failed", value: failed.length }
      ],
      headers,
      rows,
      landscape: true
    });
  };

  const tabs = [
    ["All", "All Transactions"],
    ["Payout", "Driver Payouts"],
    ["Refund", "Passenger Refunds"],
    ["Deposit", "Deposits"],
    ["Withdrawal", "Withdrawals"],
    ["Earning", "Earnings"]
  ];

  const healthScore = Math.max(0, 100 -
    (available < 50000 ? 15 : 0) -
    (failed.length ? 8 : 0) -
    (pending.length ? 5 : 0)
  );

  return (
    <div className="yw2-page">
      {/* HEADER */}
      <header className="yw2-header">
        <div className="yw2-heading">
          <div className="yw2-heading-icon">
            <Wallet size={25} />
          </div>
          <div>
            <h1>Wallet & Transactions</h1>
            <p>
              Manage platform funds, driver payouts, refunds,
              settlements and transaction history.
            </p>
          </div>
        </div>

        <div className="yw2-header-actions">
          <select
            value={period}
            onChange={e => setPeriod(Number(e.target.value))}
            aria-label="Reporting period"
          >
            <option value={7}>Last 7 Days</option>
            <option value={30}>Last 30 Days</option>
            <option value={90}>Last 90 Days</option>
          </select>

          <button onClick={() => setModal("Reconciliation")}>
            <RefreshCw size={16} /> Reconcile
          </button>

          <button onClick={exportCSV}>
            <Download size={16} /> Export
          </button>

          <button className="yw2-primary" onClick={() => openForm("Add Funds")}>
            <Plus size={17} /> Add Funds
          </button>
        </div>
      </header>

      {/* FINANCIAL KPI CARDS */}
      <div className="yw2-kpis">
        <KpiCard
          title="Available Balance"
          amount={available}
          count="After holds and pending debits"
          icon={Wallet}
          tone="green"
        />
        <KpiCard
          title="Pending Settlements"
          amount={pendingTotal}
          count={`${pending.length} unsettled transactions`}
          icon={Clock3}
          tone="blue"
        />
        <KpiCard
          title="Driver Payables"
          amount={driverDue}
          count={`${driverPending.length} unpaid payouts`}
          icon={CarFront}
          tone="orange"
        />
        <KpiCard
          title="Refund Payables"
          amount={refundDue}
          count={`${refundPending.length} pending refunds`}
          icon={RotateCcw}
          tone="red"
        />
        <KpiCard
          title="Reserved Funds"
          amount={reserved}
          count="Funds held for obligations"
          icon={LockKeyhole}
          tone="purple"
        />
      </div>

      {/* MAIN AREA: TABLE STAYS IN LEFT COLUMN */}
      <div className="yw2-layout">
        <main className="yw2-main">
          <div className="yw2-analytics">
            <section className="yw2-wallet-card">
              <h3><Wallet size={20} /> Platform Wallet</h3>

              <strong className="yw2-wallet-amount">
                {INR(balance)}
              </strong>

              <span className="yw2-wallet-label">
                Ledger Balance
              </span>

              <div className="yw2-wallet-divider" />

              <div className="yw2-wallet-row">
                <span>Total Credits</span>
                <strong>{INR(credits)}</strong>
              </div>

              <div className="yw2-wallet-row">
                <span>Total Debits</span>
                <strong>{INR(debits)}</strong>
              </div>

              <div className="yw2-wallet-row">
                <span>Reserved + Pending Debits</span>
                <strong>{INR(reserved + pendingOutflows)}</strong>
              </div>

              <div className="yw2-wallet-actions">
                <button onClick={() => openForm("Add Funds")}>
                  <Plus size={16} /> Add Funds
                </button>
                <button onClick={() => openForm("Withdraw")}>
                  <ArrowLeftRight size={16} /> Withdraw
                </button>
              </div>
            </section>

            <section className="yw2-card">
              <h3><TrendingUp size={19} /> Revenue vs Payouts</h3>
              <RevenueChart
                transactions={transactions}
                days={period}
              />
            </section>

            <section className="yw2-card">
              <h3>
                <CircleDollarSign size={19} />
                Wallet Flow ({period} Days)
              </h3>
              <WalletFlow
                transactions={transactions}
                days={period}
              />
            </section>
          </div>

          <div className="yw2-insights-row">
            <section className="yw2-card">
              <h3><Activity size={19} /> Quick Insights</h3>
              <div className="yw2-insight-grid">
                {[
                  ["Transactions", transactions.length],
                  ["Completed", completed.length],
                  ["Pending", pending.length],
                  ["Failed", failed.length]
                ].map(([label, value]) => (
                  <div key={label}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
            </section>

            <section className="yw2-card yw2-alerts">
              <h3><AlertTriangle size={19} /> Alerts & Actions</h3>

              <div className="yw2-alert-grid">
                <button onClick={() => openForm("Add Funds")}>
                  <Wallet size={18} />
                  <span>
                    <strong>Wallet Balance</strong>
                    <small>
                      {available < 50000
                        ? "Below ₹50,000 threshold"
                        : "Balance sufficient"}
                    </small>
                  </span>
                </button>

                <button onClick={() => {
                  setTab("Payout");
                  setPage(1);
                }}>
                  <CarFront size={18} />
                  <span>
                    <strong>{driverPending.length} Driver Payouts</strong>
                    <small>{INR(driverDue)} pending</small>
                  </span>
                </button>

                <button onClick={() => {
                  setTab("Refund");
                  setPage(1);
                }}>
                  <RotateCcw size={18} />
                  <span>
                    <strong>{refundPending.length} Refunds</strong>
                    <small>{INR(refundDue)} pending</small>
                  </span>
                </button>
              </div>
            </section>
          </div>

          {/* TRANSACTION TABLE — NO EMPTY GAP */}
          <section className="yw2-table-card">
            <div className="yw2-tabs">
              {tabs.map(([value, label]) => (
                <button
                  key={value}
                  className={tab === value ? "active" : ""}
                  onClick={() => {
                    setTab(value);
                    setPage(1);
                  }}
                >
                  {label} (
                  {value === "All"
                    ? transactions.length
                    : transactions.filter(t => t.type === value).length}
                  )
                </button>
              ))}
            </div>

            <div className="yw2-filters">
              <div className="yw2-search">
                <Search size={17} />
                <input
                  placeholder="Search transaction, driver, passenger, reference..."
                  value={search}
                  onChange={e => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
              </div>

              <select
                value={statusFilter}
                onChange={e => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="All">All Status</option>
                <option>Completed</option>
                <option>Pending</option>
                <option>Processing</option>
                <option>Pending Approval</option>
                <option>Approved</option>
                <option>Failed</option>
                <option>Rejected</option>
              </select>

              <button onClick={() => {
                setSearch("");
                setTab("All");
                setStatusFilter("All");
                setPage(1);
              }}>
                <RotateCcw size={15} /> Reset
              </button>
            </div>

            <div className="yw2-table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Transaction ID</th>
                    <th>Date & Time</th>
                    <th>Type</th>
                    <th>From / To</th>
                    <th>Description</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Balance Before → After</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {visible.map((t, index) => (
                    <tr key={t.id}>
                      <td>
                        {(currentPage - 1) * PAGE_SIZE + index + 1}
                      </td>

                      <td className="yw2-transaction-id">{t.id}</td>

                      <td>
                        <strong>{formatDate(t.date)}</strong>
                        <small>{t.time}</small>
                      </td>

                      <td>
                        <span className={`yw2-type ${t.type.toLowerCase()}`}>
                          {t.type}
                        </span>
                      </td>

                      <td>
                        <strong>{t.from}</strong>
                        <small>→ {t.to}</small>
                      </td>

                      <td>{t.description}</td>

                      <td className={
                        isCredit(t.type) ? "yw2-positive" : "yw2-negative"
                      }>
                        {isCredit(t.type) ? "+" : "−"}{INR(t.amount)}
                      </td>

                      <td><StatusBadge status={t.status} /></td>

                      <td className="yw2-balance-history">
                        {shortINR(ledger[t.id]?.before)}
                        {" → "}
                        {shortINR(ledger[t.id]?.after)}
                      </td>

                      <td>
                        <button
                          className="yw2-eye"
                          onClick={() => setSelectedId(t.id)}
                          title="View transaction"
                        >
                          <Eye size={17} />
                        </button>
                      </td>
                    </tr>
                  ))}

                  {visible.length === 0 && (
                    <tr>
                      <td colSpan={10} className="yw2-empty">
                        No matching transactions found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="yw2-pagination">
              <span>
                Showing {filtered.length
                  ? (currentPage - 1) * PAGE_SIZE + 1
                  : 0}–{Math.min(currentPage * PAGE_SIZE, filtered.length)}
                {" "}of {filtered.length} transactions
              </span>

              <div>
                <button
                  disabled={currentPage === 1}
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                >
                  <ChevronLeft size={16} />
                </button>

                <span>Page {currentPage} of {totalPages}</span>

                <button
                  disabled={currentPage === totalPages}
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </section>
        </main>

        {/* RIGHT SIDE */}
        <aside className="yw2-sidebar">
          <section className="yw2-card">
            <h3><CarFront size={19} /> Driver Payouts Overview</h3>

            <div className="yw2-side-row">
              <span>Total Driver Payouts</span>
              <strong>
                {transactions.filter(t => t.type === "Payout").length}
              </strong>
            </div>

            <div className="yw2-side-row">
              <span>Completed</span>
              <strong>
                {completed.filter(t => t.type === "Payout").length}
              </strong>
            </div>

            <div className="yw2-side-row">
              <span>Pending</span>
              <strong>{driverPending.length}</strong>
            </div>

            <div className="yw2-side-row">
              <span>Due Amount</span>
              <strong className="yw2-negative">{INR(driverDue)}</strong>
            </div>

            <button className="yw2-outline" onClick={() => {
              setTab("Payout");
              setPage(1);
            }}>
              View Driver Payouts <ArrowRight size={16} />
            </button>
          </section>

          <section className="yw2-card">
            <h3><Landmark size={19} /> Recent Settlements</h3>

            {[...completed]
              .sort((a, b) => b.date.localeCompare(a.date))
              .slice(0, 4)
              .map(t => (
                <button
                  key={t.id}
                  className="yw2-settlement"
                  onClick={() => setSelectedId(t.id)}
                >
                  <CheckCircle2 size={18} />
                  <span>
                    <strong>{t.description}</strong>
                    <small>{formatDate(t.date)}</small>
                  </span>
                  <b className={
                    isCredit(t.type) ? "yw2-positive" : "yw2-negative"
                  }>
                    {isCredit(t.type) ? "+" : "−"}
                    {shortINR(t.amount)}
                  </b>
                </button>
              ))}
          </section>

          <section className="yw2-card">
            <h3><ShieldCheck size={19} /> Wallet Health</h3>

            <div className="yw2-health-heading">
              <strong>{healthScore}%</strong>
              <span>{healthScore >= 85 ? "Healthy" : "Attention"}</span>
            </div>

            <div className="yw2-health-bar">
              <div style={{ width: `${healthScore}%` }} />
            </div>

            <div className="yw2-health-list">
              <p><CheckCircle2 size={16} /> Ledger balance calculated</p>
              <p><Clock3 size={16} /> {pending.length} unsettled transactions</p>
              <p><AlertTriangle size={16} /> {failed.length} failed transactions</p>
            </div>

            <small className="yw2-disclaimer">
              Operational indicator only. Bank reconciliation requires backend verification.
            </small>
          </section>
        </aside>
      </div>

      {/* TRANSACTION DETAILS */}
      {selected && (
        <div
          className="yw2-overlay"
          onMouseDown={e => {
            if (e.target === e.currentTarget) setSelectedId(null);
          }}
        >
          <aside className="yw2-drawer">
            <div className="yw2-drawer-header">
              <div>
                <h2>Transaction Details</h2>
                <p>{selected.id}</p>
              </div>
              <button onClick={() => setSelectedId(null)}>
                <X size={21} />
              </button>
            </div>

            <div className="yw2-drawer-content">
              <div className="yw2-detail-amount">
                <span>{selected.type}</span>
                <strong>{INR(selected.amount)}</strong>
                <StatusBadge status={selected.status} />
              </div>

              <section className="yw2-detail-section">
                <h3>Transaction Information</h3>

                {[
                  ["Transaction ID", selected.id],
                  ["Date", formatDate(selected.date)],
                  ["Time", selected.time],
                  ["Sender", selected.from],
                  ["Receiver", selected.to],
                  ["Method", selected.method],
                  ["Reference", selected.reference],
                  ["Description", selected.description],
                  ["Initiated By", selected.initiatedBy],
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
                <h3><History size={17} /> Status History</h3>

                {(selected.history || []).map((item, index) => (
                  <div className="yw2-history-item" key={index}>
                    <CheckCircle2 size={17} />
                    <div>
                      <strong>{item.status}</strong>
                      <small>{item.note}</small>
                    </div>
                  </div>
                ))}
              </section>

              <p className="yw2-drawer-note">
                Financial status updates must be confirmed by the backend
                or payment provider. This frontend does not simulate a
                successful bank transfer.
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* ADD FUNDS / WITHDRAW MODAL */}
      {(modal === "Add Funds" || modal === "Withdraw") && (
        <div className="yw2-modal-overlay">
          <form className="yw2-modal" onSubmit={createRequest}>
            <div className="yw2-modal-header">
              <h2>{modal}</h2>
              <button type="button" onClick={() => setModal("")}>
                <X size={21} />
              </button>
            </div>

            <p>
              {isAdding
                ? "Create a wallet funding request."
                : "Create a withdrawal request for approval."}
            </p>

            <div className="yw2-balance-preview">
              <div>
                <span>Current Ledger Balance</span>
                <strong>{INR(balance)}</strong>
              </div>

              <div>
                <span>Available Balance</span>
                <strong>{INR(available)}</strong>
              </div>

              <div>
                <span>{isAdding ? "Funds to Add" : "Withdrawal Amount"}</span>
                <strong>{INR(enteredAmount)}</strong>
              </div>

              <div className="yw2-projected">
                <span>Projected Ledger Balance</span>
                <strong>{INR(projectedBalance)}</strong>
              </div>

              <div className="yw2-projected">
                <span>Projected Available Balance</span>
                <strong>{INR(projectedAvailable)}</strong>
              </div>
            </div>

            <label>
              Amount (₹)
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={e => {
                  setAmount(e.target.value);
                  setFormError("");
                }}
                placeholder="Enter amount"
                required
              />
            </label>

            <label>
              Payment Method
              <select
                value={method}
                onChange={e => setMethod(e.target.value)}
              >
                <option>Bank Transfer</option>
                <option>UPI</option>
                <option>NEFT</option>
                <option>IMPS</option>
              </select>
            </label>

            <label>
              Description
              <textarea
                rows={3}
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Enter transaction description"
              />
            </label>

            {formError && (
              <p className="yw2-form-error">{formError}</p>
            )}

            <div className="yw2-modal-actions">
              <button type="button" onClick={() => setModal("")}>
                Cancel
              </button>
              <button type="submit">
                {isAdding ? "Create Funding Request" : "Request Withdrawal"}
              </button>
            </div>

            <small>
              The projected balance is a preview only. The actual
              balance changes after verified settlement.
            </small>
          </form>
        </div>
      )}

      {/* RECONCILIATION */}
      {modal === "Reconciliation" && (
        <div className="yw2-modal-overlay">
          <div className="yw2-modal">
            <div className="yw2-modal-header">
              <h2>Settlement Reconciliation</h2>
              <button onClick={() => setModal("")}>
                <X size={21} />
              </button>
            </div>

            <p>Internal ledger overview</p>

            <div className="yw2-reconcile-grid">
              <div>
                <span>Ledger Balance</span>
                <strong>{INR(balance)}</strong>
              </div>
              <div>
                <span>Completed Transactions</span>
                <strong>{completed.length}</strong>
              </div>
              <div>
                <span>Pending Transactions</span>
                <strong>{pending.length}</strong>
              </div>
              <div>
                <span>Failed Transactions</span>
                <strong>{failed.length}</strong>
              </div>
            </div>

            <p className="yw2-reconcile-warning">
              External bank and payment-provider settlement records are
              required before reconciliation can be confirmed.
            </p>

            <button
              className="yw2-close-review"
              onClick={() => setModal("")}
            >
              Close Review
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

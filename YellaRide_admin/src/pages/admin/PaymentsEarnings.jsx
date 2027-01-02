
import { useEffect, useMemo, useState } from "react";
import {
  Wallet, IndianRupee, Users, CreditCard, Download,
  Search, Eye, X, ChevronLeft, ChevronRight, RefreshCw,
  TrendingUp, AlertTriangle, CheckCircle2, Clock3,
  CircleX, BarChart3, ShieldCheck, ArrowRight,
  Receipt, Send
} from "lucide-react";
import "./PaymentsEarnings.css";
import { exportTablePdf } from "../../utils/exportPdf";
import { readActivePricing, calculateLiveRideFare } from "../../utils/pricingStore";

const STORAGE_KEY = "yellaride_payments_final_v2";
const PAGE_SIZE = 6;

const INR = n =>
  `₹${Number(n || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2
  })}`;

const compact = n =>
  n >= 100000
    ? `₹${(n / 100000).toFixed(2)}L`
    : n >= 1000
      ? `₹${(n / 1000).toFixed(1)}K`
      : INR(n);

function localDate(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() - offset);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0")
  ].join("-");
}

function displayDate(date) {
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

const drivers = [
  { id: "DRV-1001", name: "Ravi Kumar", city: "Visakhapatnam", vehicle: "Bike" },
  { id: "DRV-1002", name: "Kiran Rao", city: "Visakhapatnam", vehicle: "Auto" },
  { id: "DRV-1003", name: "Mahesh S", city: "Hyderabad", vehicle: "Cab" },
  { id: "DRV-1004", name: "Suresh R", city: "Hyderabad", vehicle: "Bike" },
  { id: "DRV-1005", name: "Arun Naidu", city: "Vijayawada", vehicle: "Auto" },
  { id: "DRV-1006", name: "Vamsi Krishna", city: "Vijayawada", vehicle: "Cab" }
];

const passengers = [
  "Priya Sharma", "Ananya Reddy", "Arun Kumar",
  "Meera Nair", "Rahul Varma", "Divya Sree",
  "Sneha Patel", "Aditya Rao", "Pooja Singh"
];

const methods = [
  { name: "UPI", color: "#0876f9" },
  { name: "Wallet", color: "#10aa66" },
  { name: "Cash", color: "#ef951b" }
];

function generateSeed() {
  return Array.from({ length: 75 }, (_, i) => {
    const driver = drivers[i % drivers.length];
    const base = 110 + (i * 53) % 550;
    const distance = 45 + (i * 31) % 220;
    const surge = i % 8 === 0 ? 65 : 0;
    const discount = i % 9 === 0 ? 35 : 0;
    const taxableFare = base + distance + surge - discount;
    const tax = Math.round(taxableFare * 0.05);
    const fare = taxableFare + tax;
    const commission = Math.round(taxableFare * 0.2);
    const earnings = taxableFare - commission;

    const paymentStatus =
      i % 19 === 0 ? "Failed" :
      i % 13 === 0 ? "Pending" :
      "Completed";

    const payoutStatus =
      paymentStatus !== "Completed" ? "Not Eligible" :
      i % 9 === 0 ? "Processing" :
      i % 6 === 0 ? "Pending" :
      "Completed";

    return {
      id: `TXN-${78421 - i}`,
      rideId: `YR-${3001 + i}`,
      date: localDate(i % 42),
      time: `${String(8 + i % 12).padStart(2, "0")}:${String(i * 7 % 60).padStart(2, "0")}`,
      driverId: driver.id,
      driver: driver.name,
      passenger: passengers[i % passengers.length],
      city: driver.city,
      vehicle: driver.vehicle,
      method: methods[i % methods.length].name,
      base,
      distance,
      surge,
      discount,
      tax,
      fare,
      commission,
      earnings,
      paymentStatus,
      payoutStatus,
      paymentReference: `PG-${50001 + i}`,
      payoutReference: payoutStatus === "Completed"
        ? `SET-${60001 + i}` : "",
      payoutRequestId: "",
      history: [
        {
          action: "Ride fare calculated",
          date: localDate(i % 42)
        },
        {
          action: `Payment ${paymentStatus.toLowerCase()}`,
          date: localDate(i % 42)
        }
      ]
    };
  });
}

function loadRecords() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(saved)) return saved;
  } catch (e) {
    console.warn("Unable to read saved payments", e);
  }
  return generateSeed();
}

function Status({ value }) {
  const tone =
    value === "Completed" ? "success" :
    value === "Failed" ? "danger" :
    value === "Processing" ? "purple" :
    value === "Pending" ? "warning" : "neutral";

  return <span className={`pe-status ${tone}`}>{value}</span>;
}

function KPI({ title, value, detail, icon: Icon, tone }) {
  return (
    <div className={`pe-kpi ${tone}`}>
      <div className="pe-kpi-icon"><Icon size={25} /></div>
      <div className="pe-kpi-body">
        <span>{title}</span>
        <strong>{value}</strong>
        <small>{detail}</small>
      </div>
    </div>
  );
}

function RevenueChart({ records, mode, setMode, days }) {
  const data = useMemo(() => {
    const groups = days === 7 ? 7 : days === 30 ? 10 : 12;
    const step = Math.ceil(days / groups);

    return Array.from({ length: groups }, (_, index) => {
      const fromOffset = Math.min(
        days - 1,
        (groups - index) * step - 1
      );
      const toOffset = (groups - index - 1) * step;
      const from = localDate(fromOffset);
      const to = localDate(toOffset);

      const subset = records.filter(r =>
        r.paymentStatus === "Completed" &&
        r.date >= from &&
        r.date <= to
      );

      return {
        label: days === 7
          ? new Date(`${to}T12:00:00`).toLocaleDateString("en-IN", {
              weekday: "short"
            })
          : `${new Date(`${to}T12:00:00`).getDate()}`,
        revenue: subset.reduce((s, r) => s + r.fare, 0),
        platform: subset.reduce((s, r) => s + r.commission, 0),
        payouts: subset.reduce((s, r) =>
          s + (r.payoutStatus === "Completed" ? r.earnings : 0), 0
        )
      };
    });
  }, [records, days]);

  const field =
    mode === "Revenue" ? "revenue" :
    mode === "Platform" ? "platform" : "payouts";

  const max = Math.max(1, ...data.map(d => d[field]));
  const total = data.reduce((s, d) => s + d[field], 0);

  return (
    <section className="pe-panel pe-graph-panel">
      <div className="pe-panel-heading">
        <h3><BarChart3 size={19} /> Earnings Analytics</h3>
        <div className="pe-chart-switch">
          {["Revenue", "Platform", "Payouts"].map(item => (
            <button
              key={item}
              className={mode === item ? "active" : ""}
              onClick={() => setMode(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div className="pe-chart-total">
        <span>{mode === "Revenue" ? "Collected Revenue" :
          mode === "Platform" ? "Platform Commission" : "Completed Payouts"}</span>
        <strong>{INR(total)}</strong>
      </div>

      <div className="pe-chart-area">
        {data.map((item, index) => (
          <div className="pe-chart-column" key={index}>
            <div className="pe-chart-track">
              <div
                className={`pe-chart-bar ${field}`}
                style={{
                  height: item[field]
                    ? `${Math.max(3, item[field] / max * 100)}%`
                    : "0%"
                }}
                title={`${item.label}: ${INR(item[field])}`}
              />
            </div>
            <span>{item.label}</span>
          </div>
        ))}
      </div>
      <p className="pe-chart-caption">
        Calculated from transaction records for the selected period
      </p>
    </section>
  );
}

function Distribution({ records }) {
  const paid = records.filter(r => r.paymentStatus === "Completed");
  const total = paid.reduce((s, r) => s + r.fare, 0);
  const platform = paid.reduce((s, r) => s + r.commission, 0);
  const driver = paid.reduce((s, r) => s + r.earnings, 0);
  const tax = paid.reduce((s, r) => s + r.tax, 0);

  const items = [
    { name: "Driver Earnings", value: driver, color: "#0876f9" },
    { name: "Platform Commission", value: platform, color: "#0cba69" },
    { name: "Taxes & Charges", value: tax, color: "#8656e9" }
  ];

  let position = 0;
  const gradient = items.map(item => {
    const start = position;
    position += total ? item.value / total * 100 : 0;
    return `${item.color} ${start}% ${position}%`;
  }).join(",");

  return (
    <section className="pe-panel">
      <h3><ShieldCheck size={19} /> Earnings Distribution</h3>
      <div className="pe-distribution">
        <div
          className="pe-donut"
          style={{
            background: total
              ? `conic-gradient(${gradient})`
              : "#e5eaf2"
          }}
        >
          <div>
            <strong>{compact(total)}</strong>
            <small>Total Revenue</small>
          </div>
        </div>
        <div className="pe-legend">
          {items.map(item => (
            <div key={item.name}>
              <span>
                <i style={{ background: item.color }} />
                {item.name}
              </span>
              <strong>
                {total ? (item.value / total * 100).toFixed(1) : "0.0"}%
              </strong>
              <small>{INR(item.value)}</small>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function PaymentMethods({ records }) {
  const paid = records.filter(r => r.paymentStatus === "Completed");
  const total = paid.reduce((s, r) => s + r.fare, 0);

  return (
    <section className="pe-panel">
      <h3><CreditCard size={19} /> Payment Methods</h3>
      <div className="pe-methods">
        {methods.map(method => {
          const amount = paid
            .filter(r => r.method === method.name)
            .reduce((s, r) => s + r.fare, 0);
          const percentage = total ? amount / total * 100 : 0;

          return (
            <div className="pe-method" key={method.name}>
              <div className="pe-method-top">
                <span>
                  <i style={{ background: method.color }} />
                  {method.name}
                </span>
                <strong>{percentage.toFixed(1)}%</strong>
              </div>
              <div className="pe-progress">
                <div style={{
                  width: `${percentage}%`,
                  background: method.color
                }} />
              </div>
              <small>{INR(amount)}</small>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Insights({ records }) {
  const paid = records.filter(r => r.paymentStatus === "Completed").length;
  const pending = records.filter(r => r.paymentStatus === "Pending").length;
  const failed = records.filter(r => r.paymentStatus === "Failed").length;

  const items = [
    { label: "Total Transactions", value: records.length, icon: Receipt, tone: "blue" },
    { label: "Completed", value: paid, icon: CheckCircle2, tone: "green" },
    { label: "Pending", value: pending, icon: Clock3, tone: "orange" },
    { label: "Failed", value: failed, icon: CircleX, tone: "red" }
  ];

  return (
    <section className="pe-panel">
      <h3><TrendingUp size={19} /> Quick Insights</h3>
      <div className="pe-insight-grid">
        {items.map(item => (
          <div className={`pe-insight ${item.tone}`} key={item.label}>
            <item.icon size={20} />
            <div>
              <span>{item.label}</span>
              <strong>{item.value.toLocaleString("en-IN")}</strong>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Alerts({ records, onFilter, onPayouts }) {
  const pending = records.filter(r => r.paymentStatus === "Pending");
  const failed = records.filter(r => r.paymentStatus === "Failed");
  const due = records.filter(r =>
    r.paymentStatus === "Completed" &&
    r.payoutStatus !== "Completed"
  );

  const pendingAmount = pending.reduce((s, r) => s + r.fare, 0);
  const dueAmount = due.reduce((s, r) => s + r.earnings, 0);

  return (
    <section className="pe-panel">
      <h3><AlertTriangle size={19} /> Alerts & Actions</h3>
      <div className="pe-alert-grid">
        <button className="pe-alert orange" onClick={() => onFilter("Pending")}>
          <Clock3 size={21} />
          <span>
            <strong>{pending.length} Pending Payments</strong>
            <small>{INR(pendingAmount)} awaiting confirmation</small>
          </span>
          <ArrowRight size={17} />
        </button>

        <button className="pe-alert purple" onClick={onPayouts}>
          <Users size={21} />
          <span>
            <strong>{due.length} Unsettled Ride Earnings</strong>
            <small>{INR(dueAmount)} not yet settled</small>
          </span>
          <ArrowRight size={17} />
        </button>

        <button className="pe-alert red" onClick={() => onFilter("Failed")}>
          <CircleX size={21} />
          <span>
            <strong>{failed.length} Failed Payments</strong>
            <small>Review failed transactions</small>
          </span>
          <ArrowRight size={17} />
        </button>
      </div>
    </section>
  );
}

export default function PaymentsEarnings() {
  const [records, setRecords] = useState(loadRecords);
  const [days, setDays] = useState(30);
  const [city, setCity] = useState("All");
  const [mode, setMode] = useState("Revenue");
  const [tab, setTab] = useState("Transactions");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [method, setMethod] = useState("All");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [request, setRequest] = useState(null);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [activePricing, setActivePricing] = useState(readActivePricing);

  useEffect(() => {
    const syncPricing = () => setActivePricing(readActivePricing());
    window.addEventListener("yellaride-pricing-change", syncPricing);
    window.addEventListener("storage", syncPricing);
    return () => {
      window.removeEventListener("yellaride-pricing-change", syncPricing);
      window.removeEventListener("storage", syncPricing);
    };
  }, []);

  const simulateNewRidePayment = () => {
    const idx = records.length;
    const drv = drivers[idx % drivers.length];
    const pax = passengers[idx % passengers.length];
    const payMethod = methods[idx % methods.length].name;
    const distanceKm = 4 + (idx % 7);
    const durationMin = 10 + (idx % 12);
    const calc = calculateLiveRideFare(drv.vehicle, distanceKm, durationMin);
    const nowTime = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });
    const txnId = `TXN-${Date.now().toString().slice(-5)}`;
    const rideId = `YR-${4100 + (idx % 900)}`;

    const newRecord = {
      id: txnId,
      rideId,
      date: localDate(0),
      time: nowTime,
      driverId: drv.id,
      driver: drv.name,
      passenger: pax,
      city: drv.city,
      vehicle: drv.vehicle,
      method: payMethod,
      base: calc.base,
      distance: calc.distance,
      surge: 0,
      discount: 0,
      tax: calc.tax,
      fare: calc.fare,
      commission: calc.commission,
      earnings: calc.earnings,
      paymentStatus: "Completed",
      payoutStatus: "Pending",
      paymentReference: `PG-LIVE-${Date.now().toString().slice(-5)}`,
      payoutReference: "",
      payoutRequestId: "",
      history: [
        {
          action: `Calculated from Active Pricing (${calc.vehicleKey}: Base ₹${calc.base}, Comm ${calc.commissionPct}%, GST ${calc.gstPct}%)`,
          date: localDate(0)
        },
        {
          action: `Payment completed via ${payMethod}`,
          date: localDate(0)
        }
      ]
    };

    setRecords(prev => [newRecord, ...prev]);
    setPage(1);
    setMessage(
      `Simulated new ${calc.vehicleKey} ride (${rideId}) using Active Pricing: Fare ${INR(calc.fare)} (Commission ${calc.commissionPct}% = ${INR(calc.commission)}, GST ${calc.gstPct}% = ${INR(calc.tax)}).`
    );
  };

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch (e) {
      console.warn("Unable to save payment data", e);
    }
  }, [records]);

  const report = useMemo(() => records.filter(r =>
    r.date >= localDate(days - 1) &&
    (city === "All" || r.city === city)
  ), [records, days, city]);

  const paid = useMemo(
    () => report.filter(r => r.paymentStatus === "Completed"),
    [report]
  );
  const revenue = paid.reduce((s, r) => s + r.fare, 0);
  const commission = paid.reduce((s, r) => s + r.commission, 0);
  const driverEarnings = paid.reduce((s, r) => s + r.earnings, 0);
  const completedPayouts = paid
    .filter(r => r.payoutStatus === "Completed")
    .reduce((s, r) => s + r.earnings, 0);

  const driverRows = useMemo(() => drivers
    .filter(d => city === "All" || d.city === city)
    .map(d => {
      const rides = paid.filter(r => r.driverId === d.id);
      return {
        ...d,
        rides: rides.length,
        gross: rides.reduce((s, r) => s + r.fare, 0),
        commission: rides.reduce((s, r) => s + r.commission, 0),
        earnings: rides.reduce((s, r) => s + r.earnings, 0),
        payout: rides
          .filter(r => r.payoutStatus === "Completed")
          .reduce((s, r) => s + r.earnings, 0),
        pending: rides
          .filter(r => r.payoutStatus !== "Completed")
          .reduce((s, r) => s + r.earnings, 0)
      };
    }), [paid, city]);

  const filteredTransactions = useMemo(() => report
    .filter(r => {
      const q = search.trim().toLowerCase();
      const matches = [
        r.id, r.rideId, r.passenger, r.driver, r.city
      ].join(" ").toLowerCase().includes(q);

      return matches &&
        (status === "All" || r.paymentStatus === status ||
          r.payoutStatus === status) &&
        (method === "All" || r.method === method);
    })
    .sort((a, b) =>
      b.date.localeCompare(a.date) ||
      b.time.localeCompare(a.time)
    ), [report, search, status, method]);

  const filteredDrivers = driverRows.filter(d =>
    [d.name, d.id, d.city].join(" ")
      .toLowerCase().includes(search.toLowerCase())
  );

  const rows = tab === "Transactions"
    ? filteredTransactions : filteredDrivers;

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visible = rows.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const openFilter = value => {
    setTab("Transactions");
    setStatus(value);
    setPage(1);
    document.getElementById("pe-records")?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  };

  const openPayouts = () => {
    setTab("Drivers");
    setStatus("All");
    setPage(1);
    document.getElementById("pe-records")?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  };

  const exportCSV = () => {
    const header = [
      "Transaction ID", "Ride ID", "Date", "Passenger",
      "Driver", "City", "Method", "Fare",
      "Tax", "Commission", "Earnings",
      "Payment", "Payout"
    ];

    const rows = filteredTransactions.map(r => [
      r.id, r.rideId, r.date, r.passenger, r.driver,
      r.city, r.method, `Rs. ${r.fare}`, `Rs. ${r.tax}`, `Rs. ${r.commission}`,
      `Rs. ${r.earnings}`, r.paymentStatus, r.payoutStatus
    ]);

    const totalRev = filteredTransactions
      .filter(r => r.paymentStatus === "Completed")
      .reduce((sum, r) => sum + Number(r.fare || 0), 0);
    const totalComm = filteredTransactions
      .filter(r => r.paymentStatus === "Completed")
      .reduce((sum, r) => sum + Number(r.commission || 0), 0);
    const totalPayout = filteredTransactions
      .filter(r => r.payoutStatus === "Settled" || r.payoutStatus === "Completed")
      .reduce((sum, r) => sum + Number(r.earnings || 0), 0);

    exportTablePdf({
      filename: "YellaRide_Payments_Earnings.pdf",
      title: "Payments & Earnings Report",
      subtitle: "Platform revenue, commissions, driver payouts, and payment transaction ledger",
      summary: [
        { label: "Total Revenue", value: `Rs. ${totalRev.toLocaleString("en-IN")}` },
        { label: "Platform Earnings", value: `Rs. ${totalComm.toLocaleString("en-IN")}` },
        { label: "Settled Payouts", value: `Rs. ${totalPayout.toLocaleString("en-IN")}` },
        { label: "Transactions", value: filteredTransactions.length }
      ],
      headers: header,
      rows,
      landscape: true
    });
  };

  const requestSettlement = () => {
    if (!request) return;

    const id = request.id;
    const requestId = `REQ-${Date.now()}`;

    setRecords(previous => previous.map(r =>
      r.id === id &&
      r.paymentStatus === "Completed" &&
      r.payoutStatus === "Pending"
        ? {
            ...r,
            payoutStatus: "Processing",
            payoutRequestId: requestId,
            history: [
              ...(r.history || []),
              {
                action: `Settlement requested: ${note.trim() || "Awaiting approval"}`,
                date: localDate()
              }
            ]
          }
        : r
    ));

    setSelected(previous =>
      previous?.id === id
        ? {
            ...previous,
            payoutStatus: "Processing",
            payoutRequestId: requestId
          }
        : previous
    );

    setMessage("Settlement request recorded. Payment is not yet completed.");
    setRequest(null);
    setNote("");
  };

  return (
    <div className="pe-page">
      <header className="pe-header">
        <div className="pe-title">
          <div className="pe-title-icon">
            <Wallet size={25} />
          </div>
          <div>
            <h1>Payments & Earnings</h1>
            <p>Track platform revenue, driver payouts and payment transactions.</p>
          </div>
        </div>

        <div className="pe-header-actions">
          <select
            aria-label="Reporting period"
            value={days}
            onChange={e => {
              setDays(Number(e.target.value));
              setPage(1);
            }}
          >
            <option value={7}>Last 7 Days</option>
            <option value={30}>Last 30 Days</option>
            <option value={90}>Last 90 Days</option>
          </select>

          <select
            aria-label="City"
            value={city}
            onChange={e => {
              setCity(e.target.value);
              setPage(1);
            }}
          >
            <option value="All">All Cities</option>
            <option>Visakhapatnam</option>
            <option>Hyderabad</option>
            <option>Vijayawada</option>
          </select>

          <button className="pe-export" onClick={exportCSV}>
            <Download size={16} /> Export
          </button>
        </div>
      </header>

      <div className="pe-pricing-strip">
        <div className="pe-pricing-info">
          <ShieldCheck size={16} />
          <span>
            <strong>Active Pricing Applied (Future Rides):</strong>{" "}
            Bike ₹{activePricing.vehicles.Bike?.base} base ({activePricing.vehicles.Bike?.commission}% comm) ·
            Auto ₹{activePricing.vehicles.Auto?.base} base ({activePricing.vehicles.Auto?.commission}% comm) ·
            Cab ₹{activePricing.vehicles["Cab Premium"]?.base} base ({activePricing.vehicles["Cab Premium"]?.commission}% comm) ·
            GST {activePricing.other?.gst ?? 18}%.{" "}
            <em>Past completed payments remain locked.</em>
          </span>
        </div>
        <button type="button" className="pe-sim-ride-btn" onClick={simulateNewRidePayment}>
          + Simulate New Ride Payment
        </button>
      </div>

      {message && (
        <div className="pe-message">
          <CheckCircle2 size={17} />
          <span>{message}</span>
          <button onClick={() => setMessage("")}>
            <X size={16} />
          </button>
        </div>
      )}

      <div className="pe-kpis">
        <KPI
          title="Total Revenue"
          value={INR(revenue)}
          detail={`${paid.length} successful ride payments`}
          icon={IndianRupee}
          tone="blue"
        />
        <KPI
          title="Platform Earnings"
          value={INR(commission)}
          detail="Commission from completed payments"
          icon={Wallet}
          tone="green"
        />
        <KPI
          title="Driver Payouts"
          value={INR(completedPayouts)}
          detail="Confirmed settled payouts"
          icon={Users}
          tone="purple"
        />
        <KPI
          title="Total Transactions"
          value={report.length.toLocaleString("en-IN")}
          detail="All payment statuses"
          icon={CreditCard}
          tone="orange"
        />
      </div>

      {/* ROW 1: ALL ANALYTICS */}
      <div className="pe-analytics-grid">
        <RevenueChart
          records={report}
          mode={mode}
          setMode={setMode}
          days={days}
        />
        <Distribution records={report} />
        <PaymentMethods records={report} />
      </div>

      {/* ROW 2: INSIGHTS DIRECTLY BELOW GRAPHS */}
      <div className="pe-insights-row">
        <Insights records={report} />
        <Alerts
          records={report}
          onFilter={openFilter}
          onPayouts={openPayouts}
        />
      </div>

      {/* ROW 3: TABLES */}
      <div className="pe-tables-grid" id="pe-records">
        <section className="pe-panel pe-history-panel">
          <div className="pe-panel-heading">
            <h3><Receipt size={19} /> Transaction History</h3>
            <button
              className="pe-text-button"
              onClick={() => {
                setTab("Transactions");
                setPage(1);
              }}
            >
              View All <ArrowRight size={16} />
            </button>
          </div>

          <div className="pe-table-controls">
            <div className="pe-tabs">
              <button
                className={tab === "Transactions" ? "active" : ""}
                onClick={() => { setTab("Transactions"); setPage(1); }}
              >
                Transactions
              </button>
              <button
                className={tab === "Drivers" ? "active" : ""}
                onClick={() => { setTab("Drivers"); setPage(1); }}
              >
                Driver Payouts
              </button>
            </div>

            <div className="pe-filter-row">
              <label className="pe-search">
                <Search size={16} />
                <input
                  value={search}
                  onChange={e => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search ID, ride, driver, passenger..."
                />
              </label>

              {tab === "Transactions" && (
                <>
                  <select
                    aria-label="Payment status"
                    value={status}
                    onChange={e => {
                      setStatus(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="All">All Status</option>
                    <option>Completed</option>
                    <option>Pending</option>
                    <option>Failed</option>
                    <option>Processing</option>
                  </select>

                  <select
                    aria-label="Payment method"
                    value={method}
                    onChange={e => {
                      setMethod(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="All">All Methods</option>
                    {methods.map(m =>
                      <option key={m.name}>{m.name}</option>
                    )}
                  </select>
                </>
              )}

              <button
                className="pe-reset"
                title="Reset filters"
                onClick={() => {
                  setSearch("");
                  setStatus("All");
                  setMethod("All");
                  setPage(1);
                }}
              >
                <RefreshCw size={16} />
              </button>
            </div>
          </div>

          <div className="pe-table-scroll">
            {tab === "Transactions" ? (
              <table>
                <thead>
                  <tr>
                    <th>Txn ID</th>
                    <th>Date & Time</th>
                    <th>Ride ID</th>
                    <th>Passenger</th>
                    <th>Driver</th>
                    <th>Amount</th>
                    <th>Method</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map(r => (
                    <tr key={r.id}>
                      <td className="pe-link">{r.id}</td>
                      <td>
                        <strong>{displayDate(r.date)}</strong>
                        <small>{r.time}</small>
                      </td>
                      <td className="pe-link">{r.rideId}</td>
                      <td><strong>{r.passenger}</strong><small>Passenger</small></td>
                      <td><strong>{r.driver}</strong><small>Driver</small></td>
                      <td className="pe-money">{INR(r.fare)}</td>
                      <td>{r.method}</td>
                      <td><Status value={r.paymentStatus} /></td>
                      <td>
                        <button
                          className="pe-eye"
                          onClick={() => setSelected(r)}
                          title="View transaction"
                        >
                          <Eye size={17} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Driver</th>
                    <th>Rides</th>
                    <th>Gross</th>
                    <th>Commission</th>
                    <th>Net Earnings</th>
                    <th>Settled</th>
                    <th>Unsettled</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map(d => (
                    <tr key={d.id}>
                      <td>
                        <strong className="pe-link">{d.name}</strong>
                        <small>{d.id} • {d.vehicle}</small>
                      </td>
                      <td>{d.rides}</td>
                      <td>{INR(d.gross)}</td>
                      <td>{INR(d.commission)}</td>
                      <td className="pe-money">{INR(d.earnings)}</td>
                      <td className="pe-positive">{INR(d.payout)}</td>
                      <td className="pe-negative">{INR(d.pending)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {visible.length === 0 && (
              <div className="pe-empty">No matching records found.</div>
            )}
          </div>

          <div className="pe-pagination">
            <span>
              Showing {rows.length
                ? (currentPage - 1) * PAGE_SIZE + 1 : 0}
              –{Math.min(currentPage * PAGE_SIZE, rows.length)}
              {" "}of {rows.length}
            </span>
            <div>
              <button
                disabled={currentPage === 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
              >
                <ChevronLeft size={16} />
              </button>
              <span>{currentPage} / {totalPages}</span>
              <button
                disabled={currentPage === totalPages}
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </section>

        <section className="pe-panel pe-driver-panel">
          <div className="pe-panel-heading">
            <h3><Users size={19} /> Driver Payouts</h3>
            <button className="pe-text-button" onClick={openPayouts}>
              View All <ArrowRight size={16} />
            </button>
          </div>

          <div className="pe-table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Driver</th>
                  <th>Rides</th>
                  <th>Earnings</th>
                  <th>Commission</th>
                  <th>Settled</th>
                </tr>
              </thead>
              <tbody>
                {[...driverRows]
                  .sort((a, b) => b.earnings - a.earnings)
                  .slice(0, 6)
                  .map(d => (
                    <tr key={d.id}>
                      <td>
                        <div className="pe-driver-name">
                          <span className="pe-avatar">
                            {d.name.split(" ").map(x => x[0]).slice(0, 2).join("")}
                          </span>
                          <div>
                            <strong>{d.name}</strong>
                            <small>{d.vehicle}</small>
                          </div>
                        </div>
                      </td>
                      <td>{d.rides}</td>
                      <td>{INR(d.earnings)}</td>
                      <td>{INR(d.commission)}</td>
                      <td className="pe-positive">{INR(d.payout)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          <div className="pe-payout-footer">
            <div>
              <span>Unsettled Driver Earnings</span>
              <strong>{INR(driverEarnings - completedPayouts)}</strong>
            </div>
            <button onClick={openPayouts}>
              View Payout Details <ArrowRight size={15} />
            </button>
          </div>
        </section>
      </div>

      {/* TRANSACTION DETAILS DRAWER */}
      {selected && (
        <div
          className="pe-overlay"
          onMouseDown={e => {
            if (e.target === e.currentTarget) setSelected(null);
          }}
        >
          <aside className="pe-drawer">
            <div className="pe-drawer-heading">
              <div>
                <h2>Transaction Details</h2>
                <p>{selected.id} • {selected.rideId}</p>
              </div>
              <button onClick={() => setSelected(null)}>
                <X size={20} />
              </button>
            </div>

            <div className="pe-drawer-body">
              <div className="pe-detail-hero">
                <span>Total Fare</span>
                <strong>{INR(selected.fare)}</strong>
                <Status value={selected.paymentStatus} />
              </div>

              <div className="pe-detail-card">
                <h3>Transaction Information</h3>
                {[
                  ["Passenger", selected.passenger],
                  ["Driver", selected.driver],
                  ["City", selected.city],
                  ["Vehicle", selected.vehicle],
                  ["Date", displayDate(selected.date)],
                  ["Time", selected.time],
                  ["Payment Method", selected.method],
                  ["Payment Reference", selected.paymentReference]
                ].map(([label, value]) => (
                  <div className="pe-detail-line" key={label}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>

              <div className="pe-detail-card">
                <h3>Fare & Earnings Breakdown</h3>
                {[
                  ["Base Fare", selected.base],
                  ["Distance Fare", selected.distance],
                  ["Surge", selected.surge],
                  ["Discount", -selected.discount],
                  ["Taxes", selected.tax],
                  ["Total Fare", selected.fare],
                  ["Platform Commission", selected.commission],
                  ["Driver Earnings", selected.earnings]
                ].map(([label, value]) => (
                  <div className="pe-detail-line" key={label}>
                    <span>{label}</span>
                    <strong>{INR(value)}</strong>
                  </div>
                ))}
              </div>

              <div className="pe-detail-card">
                <h3>Settlement</h3>
                <div className="pe-detail-line">
                  <span>Payout Status</span>
                  <Status value={selected.payoutStatus} />
                </div>
                <div className="pe-detail-line">
                  <span>Settlement Reference</span>
                  <strong>{selected.payoutReference || "Not available"}</strong>
                </div>
                {selected.payoutRequestId && (
                  <div className="pe-detail-line">
                    <span>Request ID</span>
                    <strong>{selected.payoutRequestId}</strong>
                  </div>
                )}
              </div>

              <div className="pe-detail-card">
                <h3>Activity History</h3>
                {(selected.history || []).map((h, i) => (
                  <div className="pe-history" key={i}>
                    <CheckCircle2 size={16} />
                    <div>
                      <strong>{h.action}</strong>
                      <small>{displayDate(h.date)}</small>
                    </div>
                  </div>
                ))}
              </div>

              {selected.paymentStatus === "Completed" &&
                selected.payoutStatus === "Pending" && (
                  <button
                    className="pe-primary-action"
                    onClick={() => {
                      setRequest(selected);
                      setNote("");
                    }}
                  >
                    <Send size={16} /> Request Settlement
                  </button>
                )}

              <p className="pe-product-note">
                Financial confirmations must be supplied by verified
                backend and payment-provider services.
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* SETTLEMENT REQUEST */}
      {request && (
        <div className="pe-modal-overlay">
          <div className="pe-modal">
            <div className="pe-modal-heading">
              <h2>Request Driver Settlement</h2>
              <button onClick={() => setRequest(null)}>
                <X size={19} />
              </button>
            </div>
            <p>
              Driver: <strong>{request.driver}</strong>
            </p>
            <div className="pe-modal-amount">
              <span>Requested Amount</span>
              <strong>{INR(request.earnings)}</strong>
            </div>
            <label>
              Settlement Note
              <textarea
                rows={3}
                value={note}
                onChange={e => setNote(e.target.value)}
                placeholder="Optional settlement notes"
              />
            </label>
            <div className="pe-modal-actions">
              <button onClick={() => setRequest(null)}>Cancel</button>
              <button onClick={requestSettlement}>
                Submit Request
              </button>
            </div>
            <small>
              A request is recorded locally. No real transfer occurs.
            </small>
          </div>
        </div>
      )}
    </div>
  );
}


import React, { useEffect, useMemo, useState } from "react";
import {
  MessageSquareMore, UsersRound, ThumbsUp, Meh, ThumbsDown,
  Star, TrendingUp, Tag, Download, Plus, Search, CalendarDays,
  Filter, Eye, Check, Trash2, X, Send, ChevronLeft,
  ChevronRight, CarFront, UserRound, RotateCcw, MessageCircle,
  Clock3
} from "lucide-react";
import "./AppFeedback.css";
import { exportTablePdf } from "../../utils/exportPdf";

const KEY = "yellaride_app_feedback_v1";
const PER_PAGE = 5;

const topics = [
  "App Performance", "Driver Experience", "Fare & Pricing",
  "Booking & ETA", "Support & Resolution"
];

const seed = [
  ["Passenger","Arun Kumar","YR-2009",5,"Excellent experience! The booking was quick and the driver was very polite.","App Performance","2026-12-14","10:24 AM",11],
  ["Driver","Ravi Kumar","",4,"App is good, but the driver payout section can be more clear.","Fare & Pricing","2026-12-14","09:48 AM",12],
  ["Passenger","Priya Sharma","YR-2008",5,"Very smooth ride and accurate ETA. Loved the experience!","Booking & ETA","2026-12-13","08:15 PM",12],
  ["Driver","Kiran Rao","",2,"Occasionally the app takes time to update ride requests.","App Performance","2026-12-13","06:30 PM",15],
  ["Passenger","Sneha Patel","YR-2007",4,"Good service overall. Please add more payment options like wallets.","Fare & Pricing","2026-12-12","11:05 AM",47],
  ["Driver","Arjun Reddy","",5,"Ride allocation is fast and the navigation works well.","Driver Experience","2026-12-12","09:10 AM",32],
  ["Passenger","Divya Reddy","YR-2010",3,"The pickup location marker sometimes moves unexpectedly.","Booking & ETA","2026-12-11","03:40 PM",44],
  ["Driver","Suresh Naidu","",1,"Payout history is difficult to understand. Please improve it.","Fare & Pricing","2026-12-11","01:20 PM",21],
  ["Passenger","Rahul Verma","YR-2011",5,"Clean interface, easy booking and helpful support team.","Support & Resolution","2026-12-10","07:35 PM",60],
  ["Driver","Manoj Varma","",4,"I like the driver app. Trip alerts could be louder.","Driver Experience","2026-12-10","04:18 PM",54],
  ["Passenger","Meera Nair","YR-2012",2,"The app showed an incorrect fare after the trip.","Fare & Pricing","2026-12-09","10:15 AM",48],
  ["Driver","Vamsi Krishna","",3,"Navigation is fine but the app sometimes freezes.","App Performance","2026-12-09","08:42 AM",22],
  ["Passenger","Anjali Rao","YR-2013",5,"Booking is simple and my ride arrived on time.","Booking & ETA","2026-12-08","08:20 PM",49],
  ["Driver","Rahul Sharma","",5,"Earnings are displayed clearly and ride requests are timely.","Driver Experience","2026-12-08","02:55 PM",30],
  ["Passenger","Nikhil Kumar","YR-2014",4,"Good service. I would like better cancellation notifications.","Support & Resolution","2026-12-07","06:10 PM",59],
  ["Driver","Prakash Reddy","",2,"Support response time needs improvement.","Support & Resolution","2026-12-07","12:30 PM",57],
  ["Passenger","Pooja Singh","YR-2015",5,"Very easy to use and the driver was friendly.","Driver Experience","2026-12-06","05:35 PM",45],
  ["Driver","Ajay Kumar","",4,"The new dashboard is easier to use than before.","App Performance","2026-12-06","09:05 AM",33],
  ["Passenger","Sanjana Das","YR-2016",3,"Fare estimates should be more accurate during busy hours.","Fare & Pricing","2026-12-05","04:50 PM",46],
  ["Driver","Naveen Babu","",5,"Notifications and pickup details are working well.","Booking & ETA","2026-12-05","11:40 AM",51]
];

const makeSeed = () => seed.map((r, i) => ({
  id: `REV-${String(1001 + i)}`,
  userType: r[0],
  name: r[1],
  rideId: r[2],
  rating: r[3],
  feedback: r[4],
  topic: r[5],
  date: r[6],
  time: r[7],
  photo: `https://randomuser.me/api/portraits/${r[0] === "Driver" ? "men" : i % 3 === 0 ? "men" : "women"}/${r[8]}.jpg`,
  phone: `98765${String(10001 + i)}`,
  status: "Open",
  replies: []
}));

const dateLabel = value => {
  if (!value) return "—";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", {
    day: "numeric", month: "short", year: "numeric"
  });
};

const sentiment = rating =>
  rating >= 4 ? "Positive" : rating === 3 ? "Neutral" : "Negative";

function Stars({ rating, size = 15 }) {
  return (
    <span className="afr-stars" aria-label={`${rating} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} size={size}
          fill={i < rating ? "#f6ae0b" : "none"}
          stroke={i < rating ? "#f6ae0b" : "#b9c3d3"}
          strokeWidth={2.2}
        />
      ))}
    </span>
  );
}

function Avatar({ item, large = false }) {
  const [error, setError] = useState(false);
  useEffect(() => setError(false), [item.photo]);

  return error ? (
    <span className={`afr-avatar afr-avatar-fallback ${large ? "large" : ""}`}>
      {item.name.split(" ").map(x => x[0]).slice(0, 2).join("")}
    </span>
  ) : (
    <img
      className={`afr-avatar ${large ? "large" : ""}`}
      src={item.photo}
      alt={`${item.name} profile`}
      onError={() => setError(true)}
    />
  );
}

function TrendChart({ data }) {
  const width = 480, height = 125;
  const max = Math.max(4, ...data.map(d => d.count));
  const coords = data.map((d, i) => ({
    x: 32 + i * (width - 54) / 6,
    y: 12 + (1 - d.count / max) * (height - 38)
  }));
  const line = coords.map(p => `${p.x},${p.y}`).join(" ");
  const area = `32,${height - 25} ${line} ${coords[6].x},${height - 25}`;

  return (
    <svg className="afr-trend-svg" viewBox={`0 0 ${width} ${height}`}
      role="img" aria-label="Reviews trend over the last seven days">
      {[0, .25, .5, .75, 1].map((v, i) => (
        <g key={i}>
          <line x1="32" x2={width - 15}
            y1={12 + v * (height - 38)}
            y2={12 + v * (height - 38)}
            stroke="#e7edf6" />
          <text x="23" y={16 + v * (height - 38)}
            textAnchor="end" fontSize="10" fill="#6b7890">
            {Math.round(max * (1 - v))}
          </text>
        </g>
      ))}
      <polygon points={area} fill="#dcecff" opacity=".75"/>
      <polyline points={line} fill="none" stroke="#0874ed"
        strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      {coords.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r="4.2"
            fill="#fff" stroke="#0874ed" strokeWidth="2.4"/>
          <text x={p.x} y={height - 7} fontSize="10"
            textAnchor="middle" fill="#53647d">
            {data[i].day}
          </text>
        </g>
      ))}
    </svg>
  );
}

export default function AppFeedback() {
  const [reviews, setReviews] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(saved) ? saved : makeSeed();
    } catch {
      return makeSeed();
    }
  });
  const [tab, setTab] = useState("All");
  const [search, setSearch] = useState("");
  const [ratingFilter, setRatingFilter] = useState("All");
  const [sentimentFilter, setSentimentFilter] = useState("All");
  const [dateFilter, setDateFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState(null);
  const [modal, setModal] = useState("");
  const [reply, setReply] = useState("");
  const [draft, setDraft] = useState({
    userType: "Passenger", name: "", rideId: "",
    rating: 5, topic: topics[0], feedback: ""
  });

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(reviews));
    } catch (e) {
      console.warn("Unable to save demo reviews", e);
    }
  }, [reviews]);

  const selected = reviews.find(r => r.id === selectedId);

  const stats = useMemo(() => {
    const count = reviews.length;
    const positive = reviews.filter(r => r.rating >= 4).length;
    const neutral = reviews.filter(r => r.rating === 3).length;
    const negative = reviews.filter(r => r.rating <= 2).length;
    return {
      count, positive, neutral, negative,
      average: count
        ? (reviews.reduce((sum, r) => sum + r.rating, 0) / count).toFixed(1)
        : "0.0",
      passengers: reviews.filter(r => r.userType === "Passenger").length,
      drivers: reviews.filter(r => r.userType === "Driver").length
    };
  }, [reviews]);

  const filtered = useMemo(() => reviews.filter(r => {
    const q = search.trim().toLowerCase();
    const days = dateFilter === "7" ? 7 : dateFilter === "30" ? 30 : null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const age = (today - new Date(`${r.date}T00:00:00`)) / 86400000;
    return (
      (tab === "All" || r.userType === tab) &&
      [r.name, r.id, r.rideId, r.phone, r.feedback, r.topic]
        .some(x => String(x).toLowerCase().includes(q)) &&
      (ratingFilter === "All" || r.rating === Number(ratingFilter)) &&
      (sentimentFilter === "All" ||
        sentiment(r.rating) === sentimentFilter) &&
      (days === null || (age >= 0 && age < days))
    );
  }), [reviews, tab, search, ratingFilter, sentimentFilter, dateFilter]);

  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const currentPage = Math.min(page, pages);
  const visible = filtered.slice(
    (currentPage - 1) * PER_PAGE, currentPage * PER_PAGE
  );

  const ratings = [5, 4, 3, 2, 1].map(stars => ({
    stars,
    count: reviews.filter(r => r.rating === stars).length
  }));

  const topicData = topics.map(name => ({
    name,
    count: reviews.filter(r => r.topic === name).length
  })).sort((a, b) => b.count - a.count);

  const trend = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (6 - i));
    const iso = [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0")
    ].join("-");
    return {
      day: d.toLocaleDateString("en-GB", { weekday: "short" }),
      count: reviews.filter(r => r.date === iso).length
    };
  });

  const updateReview = (id, changes) =>
    setReviews(prev => prev.map(r =>
      r.id === id ? { ...r, ...changes } : r
    ));

  const exportCSV = () => {
    const headers = [
      "Review ID", "User Type", "Name", "Ride ID", "Rating",
      "Topic", "Feedback", "Date", "Status"
    ];
    const rows = filtered.map(r => [
      r.id, r.userType, r.name, r.rideId || "-", `${r.rating}/5`,
      r.topic, r.feedback, r.date, r.status
    ]);
    exportTablePdf({
      filename: "YellaRide_App_Feedback.pdf",
      title: "App Feedback & Reviews Report",
      subtitle: "Passenger and driver ratings, review comments, and resolution status",
      summary: [
        { label: "Exported Reviews", value: filtered.length },
        { label: "Positive (4-5 Star)", value: filtered.filter(r => Number(r.rating) >= 4).length },
        { label: "Negative (1-2 Star)", value: filtered.filter(r => Number(r.rating) <= 2).length }
      ],
      headers,
      rows,
      landscape: true
    });
  };

  const addFeedback = e => {
    e.preventDefault();
    if (!draft.name.trim() || !draft.feedback.trim()) return;
    const now = new Date();
    const date = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0")
    ].join("-");
    const id = `REV-${Date.now()}`;
    setReviews(prev => [{
      ...draft,
      id,
      name: draft.name.trim(),
      feedback: draft.feedback.trim(),
      rideId: draft.userType === "Driver" ? "" : draft.rideId,
      rating: Number(draft.rating),
      date,
      time: now.toLocaleTimeString("en-IN", {
        hour: "2-digit", minute: "2-digit"
      }),
      phone: "—",
      photo: "",
      status: "Open",
      replies: []
    }, ...prev]);
    setModal("");
    setTab("All");
    setPage(1);
    setDraft({
      userType: "Passenger", name: "", rideId: "",
      rating: 5, topic: topics[0], feedback: ""
    });
  };

  const saveReply = () => {
    if (!selected || !reply.trim()) return;
    updateReview(selected.id, {
      status: "In Progress",
      replies: [
        ...(selected.replies || []),
        {
          text: reply.trim(),
          by: "Admin User",
          date: new Date().toLocaleString("en-IN")
        }
      ]
    });
    setReply("");
  };

  return (
    <div className="afr-page">
      <div className="afr-heading">
        <div className="afr-title-group">
          <div className="afr-title-icon"><MessageSquareMore size={26}/></div>
          <div>
            <h1>App Feedback & Reviews</h1>
            <p>Manage app reviews, user feedback and service suggestions from passengers and drivers.</p>
          </div>
        </div>
        <div className="afr-heading-actions">
          <button className="afr-btn-outline" onClick={exportCSV}>
            <Download size={16}/> Export
          </button>
          <button className="afr-btn-primary" onClick={() => setModal("add")}>
            <Plus size={17}/> Add Feedback
          </button>
        </div>
      </div>

      <div className="afr-kpis">
        {[
          ["Total Reviews", stats.count, UsersRound, "blue",
            `${stats.passengers} passengers · ${stats.drivers} drivers`],
          ["Positive", stats.positive, ThumbsUp, "green",
            `${stats.count ? (stats.positive / stats.count * 100).toFixed(1) : 0}% of total`],
          ["Neutral", stats.neutral, Meh, "orange",
            `${stats.count ? (stats.neutral / stats.count * 100).toFixed(1) : 0}% of total`],
          ["Negative", stats.negative, ThumbsDown, "red",
            `${stats.count ? (stats.negative / stats.count * 100).toFixed(1) : 0}% of total`]
        ].map(([label, value, Icon, tone, note]) => (
          <div className="afr-kpi" key={label}>
            <div className={`afr-kpi-icon ${tone}`}><Icon size={23}/></div>
            <div>
              <h3>{label}</h3>
              <strong>{value}</strong>
              <small>{note}</small>
            </div>
          </div>
        ))}
      </div>

      <div className="afr-analytics">
        <section className="afr-panel afr-rating-panel">
          <h3><Star size={19}/> Average Rating</h3>
          <div className="afr-rating-body">
            <div className="afr-rating-score">
              <div><strong>{stats.average}</strong><span> / 5</span></div>
              <Stars rating={Math.round(Number(stats.average))} size={21}/>
              <small>Based on {stats.count} reviews</small>
            </div>
            <div className="afr-rating-bars">
              {ratings.map(item => (
                <div className="afr-rating-line" key={item.stars}>
                  <span>{item.stars} <Star size={11} fill="#f6ae0b" stroke="#f6ae0b"/></span>
                  <div className="afr-track">
                    <span style={{
                      width: `${stats.count ? item.count / stats.count * 100 : 0}%`
                    }}/>
                  </div>
                  <small>{stats.count
                    ? Math.round(item.count / stats.count * 100) : 0}% ({item.count})</small>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="afr-panel">
          <h3><TrendingUp size={19}/> Reviews Trend (Last 7 Days)</h3>
          <TrendChart data={trend}/>
        </section>

        <section className="afr-panel afr-topics">
          <h3><Tag size={19}/> Top Feedback Topics</h3>
          {topicData.map(t => (
            <div className="afr-topic-line" key={t.name}>
              <span>{t.name}</span>
              <div className="afr-track">
                <span style={{
                  width: `${stats.count ? t.count / stats.count * 100 : 0}%`
                }}/>
              </div>
              <small>{stats.count
                ? Math.round(t.count / stats.count * 100) : 0}%</small>
            </div>
          ))}
        </section>
      </div>

      <div className="afr-review-card">
        <div className="afr-toolbar">
          <div className="afr-tabs">
            {[
              ["All", `All Reviews (${stats.count})`, UsersRound],
              ["Passenger", `Passenger Reviews (${stats.passengers})`, UserRound],
              ["Driver", `Driver Reviews (${stats.drivers})`, CarFront]
            ].map(([value, label, Icon]) => (
              <button key={value}
                className={tab === value ? "active" : ""}
                onClick={() => { setTab(value); setPage(1); }}>
                <Icon size={15}/>{label}
              </button>
            ))}
          </div>

          <div className="afr-selects">
            <label>
              <CalendarDays size={15}/>
              <select value={dateFilter}
                onChange={e => { setDateFilter(e.target.value); setPage(1); }}>
                <option value="All">All Dates</option>
                <option value="7">Last 7 Days</option>
                <option value="30">Last 30 Days</option>
              </select>
            </label>
            <label>
              <Star size={15}/>
              <select value={ratingFilter}
                onChange={e => { setRatingFilter(e.target.value); setPage(1); }}>
                <option value="All">All Ratings</option>
                {[5,4,3,2,1].map(n => (
                  <option key={n} value={n}>{n} Stars</option>
                ))}
              </select>
            </label>
            <label>
              <Filter size={15}/>
              <select value={sentimentFilter}
                onChange={e => { setSentimentFilter(e.target.value); setPage(1); }}>
                <option value="All">All Sentiments</option>
                <option>Positive</option>
                <option>Neutral</option>
                <option>Negative</option>
              </select>
            </label>
          </div>
        </div>

        <div className="afr-search-row">
          <Search size={17}/>
          <input
            placeholder="Search by name, phone, review or ride ID..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
          />
          <button title="Reset filters" onClick={() => {
            setSearch(""); setRatingFilter("All");
            setSentimentFilter("All"); setDateFilter("All");
            setTab("All"); setPage(1);
          }}><RotateCcw size={16}/></button>
        </div>

        <div className="afr-table-wrap">
          <table className="afr-table">
            <thead>
              <tr>
                <th>#</th>
                <th>User Type</th>
                <th>Name</th>
                <th>Ride ID</th>
                <th>Rating</th>
                <th>Review / Feedback</th>
                <th>Date & Time</th>
                <th>Sentiment</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r, i) => (
                <tr key={r.id}>
                  <td>{(currentPage - 1) * PER_PAGE + i + 1}</td>
                  <td>
                    <span className={`afr-type ${r.userType.toLowerCase()}`}>
                      {r.userType === "Passenger"
                        ? <UserRound size={14}/>
                        : <CarFront size={14}/>}
                      {r.userType}
                    </span>
                  </td>
                  <td>
                    <div className="afr-person">
                      <Avatar item={r}/>
                      <div>
                        <strong>{r.name}</strong>
                        <small>{r.id}</small>
                      </div>
                    </div>
                  </td>
                  <td>{r.rideId || "—"}</td>
                  <td><Stars rating={r.rating}/></td>
                  <td className="afr-feedback-text">{r.feedback}</td>
                  <td>
                    <div className="afr-date">
                      <CalendarDays size={13}/>
                      <span>{dateLabel(r.date)}<small>{r.time}</small></span>
                    </div>
                  </td>
                  <td>
                    <span className={`afr-sentiment ${sentiment(r.rating).toLowerCase()}`}>
                      {sentiment(r.rating)}
                    </span>
                  </td>
                  <td>
                    <div className="afr-row-actions">
                      <button title="View details" onClick={() => setSelectedId(r.id)}>
                        <Eye size={17}/>
                      </button>
                      <button title="Mark resolved"
                        disabled={r.status === "Resolved"}
                        onClick={() => updateReview(r.id, { status: "Resolved" })}>
                        <Check size={17}/>
                      </button>
                      <button title="Delete review" onClick={() => {
                        if (window.confirm(`Delete review ${r.id}?`)) {
                          setReviews(prev => prev.filter(x => x.id !== r.id));
                        }
                      }}>
                        <Trash2 size={16}/>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!visible.length && (
                <tr><td colSpan={9} className="afr-empty">
                  No reviews match your filters.
                </td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="afr-pagination">
          <span>
            Showing {filtered.length ? (currentPage - 1) * PER_PAGE + 1 : 0}
            {" to "}{Math.min(currentPage * PER_PAGE, filtered.length)}
            {" of "}{filtered.length} reviews
          </span>
          <div>
            <button disabled={currentPage === 1}
              onClick={() => setPage(1)}>«</button>
            <button disabled={currentPage === 1}
              onClick={() => setPage(p => Math.max(1, p - 1))}>
              <ChevronLeft size={15}/>
            </button>
            {Array.from({length: pages}, (_, i) => i + 1)
              .filter(n => pages <= 7 || Math.abs(n - currentPage) <= 2 ||
                n === 1 || n === pages)
              .map(n => (
                <button key={n} className={n === currentPage ? "active" : ""}
                  onClick={() => setPage(n)}>{n}</button>
              ))}
            <button disabled={currentPage === pages}
              onClick={() => setPage(p => Math.min(pages, p + 1))}>
              <ChevronRight size={15}/>
            </button>
            <button disabled={currentPage === pages}
              onClick={() => setPage(pages)}>»</button>
          </div>
        </div>
      </div>

      {selected && (
        <div className="afr-overlay"
          onMouseDown={e => {
            if (e.target === e.currentTarget) setSelectedId(null);
          }}>
          <aside className="afr-drawer" role="dialog" aria-modal="true">
            <div className="afr-drawer-head">
              <div><h2>Review Details</h2><p>{selected.id}</p></div>
              <button onClick={() => setSelectedId(null)}><X size={20}/></button>
            </div>
            <div className="afr-drawer-body">
              <div className="afr-profile-card">
                <Avatar item={selected} large/>
                <div>
                  <h3>{selected.name}</h3>
                  <span className={`afr-type ${selected.userType.toLowerCase()}`}>
                    {selected.userType}
                  </span>
                  <p>{selected.phone}</p>
                </div>
              </div>

              <div className="afr-detail-grid">
                <div><small>Rating</small><Stars rating={selected.rating}/></div>
                <div><small>Sentiment</small>
                  <span className={`afr-sentiment ${sentiment(selected.rating).toLowerCase()}`}>
                    {sentiment(selected.rating)}
                  </span>
                </div>
                <div><small>Ride ID</small><strong>{selected.rideId || "Not applicable"}</strong></div>
                <div><small>Status</small><strong>{selected.status}</strong></div>
                <div><small>Submitted</small><strong>{dateLabel(selected.date)}</strong></div>
                <div><small>Topic</small><strong>{selected.topic}</strong></div>
              </div>

              <section className="afr-detail-section">
                <h3><MessageCircle size={17}/> Full Feedback</h3>
                <p>{selected.feedback}</p>
              </section>

              <section className="afr-detail-section">
                <h3><Clock3 size={17}/> Admin Response History</h3>
                {(selected.replies || []).length ? (
                  selected.replies.map((r, i) => (
                    <div className="afr-reply-item" key={i}>
                      <strong>{r.by}</strong><small>{r.date}</small>
                      <p>{r.text}</p>
                    </div>
                  ))
                ) : <p>No responses recorded yet.</p>}
              </section>

              <section className="afr-detail-section">
                <h3>Write Admin Reply</h3>
                <textarea rows={4} value={reply}
                  placeholder="Write a response to this feedback..."
                  onChange={e => setReply(e.target.value)}/>
                <button className="afr-btn-primary"
                  disabled={!reply.trim()} onClick={saveReply}>
                  <Send size={15}/> Save Demo Reply
                </button>
                <small className="afr-demo-note">
                  Replies are stored in this frontend demo; they are not sent to users.
                </small>
              </section>

              <button className="afr-btn-resolve"
                disabled={selected.status === "Resolved"}
                onClick={() => updateReview(selected.id, {status:"Resolved"})}>
                <Check size={17}/>
                {selected.status === "Resolved" ? "Resolved" : "Mark as Resolved"}
              </button>
            </div>
          </aside>
        </div>
      )}

      {modal === "add" && (
        <div className="afr-modal-overlay">
          <form className="afr-modal" onSubmit={addFeedback}>
            <div className="afr-modal-title">
              <h2>Add Demo Feedback</h2>
              <button type="button" onClick={() => setModal("")}>
                <X size={19}/>
              </button>
            </div>
            <p>Create a sample passenger or driver review.</p>
            <label>User Type
              <select value={draft.userType}
                onChange={e => setDraft(p => ({
                  ...p, userType: e.target.value
                }))}>
                <option>Passenger</option>
                <option>Driver</option>
              </select>
            </label>
            <label>Name
              <input required value={draft.name}
                onChange={e => setDraft(p => ({...p, name:e.target.value}))}/>
            </label>
            {draft.userType === "Passenger" && (
              <label>Ride ID (optional)
                <input value={draft.rideId}
                  onChange={e => setDraft(p => ({...p, rideId:e.target.value}))}/>
              </label>
            )}
            <label>Rating
              <select value={draft.rating}
                onChange={e => setDraft(p => ({...p, rating:Number(e.target.value)}))}>
                {[5,4,3,2,1].map(n => <option key={n} value={n}>{n} Stars</option>)}
              </select>
            </label>
            <label>Topic
              <select value={draft.topic}
                onChange={e => setDraft(p => ({...p, topic:e.target.value}))}>
                {topics.map(t => <option key={t}>{t}</option>)}
              </select>
            </label>
            <label>Feedback
              <textarea required rows={4} value={draft.feedback}
                onChange={e => setDraft(p => ({...p, feedback:e.target.value}))}/>
            </label>
            <div className="afr-modal-buttons">
              <button type="button" className="afr-btn-outline"
                onClick={() => setModal("")}>Cancel</button>
              <button className="afr-btn-primary" type="submit">Add Feedback</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

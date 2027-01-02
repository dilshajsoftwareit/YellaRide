
import { useState, useEffect, useRef } from "react";
import {
  LayoutDashboard, Users, Package, CarFront, FileCheck2,
  MessageSquare, Wallet, Coins, SlidersHorizontal,
  Settings, ShieldCheck, History, Menu, X,
  Bell, LogOut, ChevronRight, Eye, Headset, Send
} from "lucide-react";

import "./AdminLayout.css";
import {readStore, saveStore} from "../components/workspace/Workspace.jsx";
import { useWorkspaceTheme, useWorkspaceLanguage } from "../config/workspacePrefs";
import { useDomTranslator } from "../config/useDomTranslator";

const adminPages = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "passengers", label: "Passengers", icon: Users },
  { id: "parcels", label: "Parcel Delivery", icon: Package },
  { id: "drivers", label: "Drivers", icon: CarFront },
  { id: "driver-kyc", label: "Driver KYC", icon: FileCheck2 },
  { id: "feedback", label: "App Feedback & Reviews", icon: MessageSquare },
  { id: "wallet", label: "Wallet & Transactions", icon: Wallet },
  { id: "payments", label: "Payments & Earnings", icon: Coins },
  { id: "pricing", label: "Pricing & Configuration", icon: SlidersHorizontal },
  { id: "settings", label: "Settings", icon: Settings },
  { id: "permissions", label: "Permissions", icon: ShieldCheck },
  { id: "activity", label: "Activity Log", icon: History }
];

export default function AdminLayout({
  children,
  activePage = "overview",
  onNavigate,
  onLogout,
  onWorkspace
}) {
  const shellRef = useRef(null);
  const contentRef = useRef(null);
  const navRef = useRef(null);
  const { resolved: adminTheme } = useWorkspaceTheme("admin");
  const { lang: adminLang } = useWorkspaceLanguage("admin");
  useDomTranslator(shellRef, adminLang);
  const [profile, setProfile] = useState(() => {try{return JSON.parse(localStorage.getItem('yellaride_admin_settings_v1')||'{}')}catch{return {}}});
  useEffect(()=>{const sync=()=>{try{setProfile(JSON.parse(localStorage.getItem('yellaride_admin_settings_v1')||'{}'))}catch{return;}};window.addEventListener('yellaride-settings-changed',sync);window.addEventListener('storage',sync);return ()=>{window.removeEventListener('yellaride-settings-changed',sync);window.removeEventListener('storage',sync)}},[]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationTab, setNotificationTab] = useState("Received");
  const [notificationData, setNotificationData] = useState(readStore);
  const [recipient, setRecipient] = useState("OPERATIONS");
  const [message, setMessage] = useState("");
  useEffect(() => {
    const sync = () => setNotificationData(readStore());
    window.addEventListener("storage", sync);
    window.addEventListener("yellaride-workspace-change", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("yellaride-workspace-change", sync);
    };
  }, []);
  const incoming = notificationData.notifications.filter(n => n.to === "ADMIN");
  const outgoing = notificationData.notifications.filter(n => n.from === "ADMIN");
  const unread = incoming.filter(n => !n.read).length;
  const markRead = id => {
    const store = readStore();
    store.notifications = store.notifications.map(n => n.id === id && n.to === "ADMIN" ? {...n, read:true} : n);
    saveStore(store);
  };
  const sendNotification = e => {
    e.preventDefault();
    if (!message.trim()) return;
    const store = readStore();
    store.notifications.unshift({id:`NTF-${Date.now()}`,from:"ADMIN",to:recipient,title:"Admin notification",body:message.trim(),ref:"",at:new Date().toLocaleString("en-IN"),read:false});
    store.audit.unshift({description:`Admin notification sent to ${recipient}`,by:"ADMIN",at:new Date().toLocaleString("en-IN")});
    saveStore(store);
    setMessage("");
    setNotificationTab("Sent");
  };

  const currentPage =
    adminPages.find((page) => page.id === activePage) || adminPages[0];

 
  const scrollToTop = (smooth = false) => {
    const content = contentRef.current || document.getElementById("admin-content");
    if (content) {
      if (smooth && typeof content.scrollTo === "function") {
        content.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        content.scrollTop = 0;
      }
    }
    if (typeof window.scrollTo === "function") {
      window.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" });
    }
    if (!smooth) {
      if (document.documentElement) document.documentElement.scrollTop = 0;
      if (document.body) document.body.scrollTop = 0;
    }
  };

  useEffect(() => {
    scrollToTop(false);
  }, [activePage]);


  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";

    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  const navigate = (pageId, fromBrand = false) => {
    const samePage = pageId === activePage;
    onNavigate?.(pageId);
    setMobileOpen(false);
    scrollToTop(samePage);
    if (fromBrand && navRef.current) {
      navRef.current.scrollTo?.({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <div ref={shellRef} data-theme={adminTheme} className={`admin-shell ${collapsed ? "sidebar-collapsed" : ""}`}>
      {mobileOpen && (
        <button
          type="button"
          className="admin-backdrop"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside className={`admin-sidebar ${mobileOpen ? "mobile-open" : ""}`}>
        <div className="admin-sidebar-brand">
          <button
            type="button"
            className="admin-brand-link"
            onClick={() => navigate("overview", true)}
            title="Go to Overview"
          >
            <span className="admin-brand-logo">Y</span>

            <span className="admin-brand-copy">
              <strong>YellaRide</strong>
              <small>Admin Panel</small>
            </span>
          </button>

          <button
            type="button"
            className="admin-mobile-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X size={21} />
          </button>
        </div>

        <nav ref={navRef} className="admin-sidebar-nav" aria-label="Admin navigation">
          <div className="admin-nav-heading">Administration</div>

          {adminPages.map((page) => {
            const Icon = page.icon;

            return (
              <button
                type="button"
                key={page.id}
                title={page.label}
                aria-current={activePage === page.id ? "page" : undefined}
                className={`admin-nav-item ${
                  activePage === page.id ? "active" : ""
                }`}
                onClick={() => navigate(page.id)}
              >
                <Icon size={19} strokeWidth={2} />
                <span>{page.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="admin-workspace-switch">
          <button type="button" title="View Operations (read-only)" onClick={() => onWorkspace?.("operations")}><Eye size={19}/><span className="admin-workspace-label">View Operations <small>Read-only</small></span></button>
          <button type="button" title="View Support (read-only)" onClick={() => onWorkspace?.("support")}><Headset size={19}/><span className="admin-workspace-label">View Support <small>Read-only</small></span></button>
        </div>

        <div className="admin-sidebar-footer">
          <span>YellaRide Admin</span>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button
              type="button"
              className="admin-icon-button admin-menu-toggle"
              aria-label="Toggle navigation"
              onClick={() => {
                if (window.innerWidth <= 900) {
                  setMobileOpen(true);
                } else {
                  setCollapsed((prev) => !prev);
                }
              }}
            >
              <Menu size={22} />
            </button>

            <div className="admin-page-identity">
              <strong>{currentPage.label}</strong>

              <div className="admin-breadcrumb">
                YellaRide <ChevronRight size={12} />
                Administration <ChevronRight size={12} />
                <span>{currentPage.label}</span>
              </div>
            </div>
          </div>

          <div className="admin-topbar-right">
            <button
              type="button"
              className="admin-icon-button admin-notification-button"
              aria-label="Notifications"
              title="Notifications"
              aria-expanded={notificationsOpen}
              onClick={() => setNotificationsOpen(v => !v)}
            >
              <Bell size={20} />
              {unread > 0 && <span className="admin-notification-count">{unread > 99 ? "99+" : unread}</span>}
            </button>

            <div className="admin-profile">
              <span className="admin-avatar">{profile.photo?<img src={profile.photo} alt="Admin" style={{width:"100%",height:"100%",objectFit:"cover",borderRadius:"50%"}}/>:(profile.name||"Admin User").charAt(0).toUpperCase()}</span>

              <div className="admin-profile-text">
                <strong>{profile.name||"Admin User"}</strong>
                <small>Admin</small>
              </div>
            </div>

            <button
              type="button"
              className="admin-logout"
              onClick={onLogout}
            >
              <LogOut size={17} />
              <span>Logout</span>
            </button>
          </div>
        </header>

        {notificationsOpen && <div className="admin-notification-popover" role="dialog" aria-label="Admin notifications">
          <div className="admin-notification-header"><strong>Notifications</strong><button type="button" onClick={() => setNotificationsOpen(false)} aria-label="Close notifications"><X size={18}/></button></div>
          <div className="admin-notification-tabs">{["Received","Sent","Compose"].map(t => <button type="button" key={t} className={notificationTab === t ? "active" : ""} onClick={() => setNotificationTab(t)}>{t}</button>)}</div>
          {notificationTab === "Compose" ? <form className="admin-notification-form" onSubmit={sendNotification}>
            <label>Recipient<select value={recipient} onChange={e => setRecipient(e.target.value)}><option value="OPERATIONS">Operations</option><option value="SUPPORT">Support</option><option value="PASSENGER">Passenger (simulated)</option><option value="DRIVER">Driver (simulated)</option></select></label>
            <label>Message<textarea value={message} onChange={e => setMessage(e.target.value)} placeholder="Write your notification..." rows={4} required /></label>
            <button type="submit"><Send size={15}/> Send Notification</button>
          </form> : <div className="admin-notification-list">{(notificationTab === "Received" ? incoming : outgoing).length === 0 && <p>No {notificationTab.toLowerCase()} notifications yet.</p>}{(notificationTab === "Received" ? incoming : outgoing).map(n => <div key={n.id} className={`admin-notification-item ${!n.read && notificationTab === "Received" ? "unread" : ""}`}><strong>{n.title}</strong><small>{notificationTab === "Received" ? `From ${n.from}` : `To ${n.to}`} · {n.at}</small><p>{n.body}</p><div>{notificationTab === "Received" && !n.read ? <button onClick={() => markRead(n.id)}>Mark as read</button> : <span>{notificationTab === "Sent" ? (["DRIVER","PASSENGER"].includes(n.to) ? "Simulated sent" : "Sent") : "Read"}</span>}</div></div>)}</div>}
        </div>}
        <main ref={contentRef} className="admin-content" id="admin-content">
          {children}
        </main>
      </div>
    </div>
  );
}

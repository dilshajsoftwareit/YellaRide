import { Fragment, useEffect, useRef, useState } from 'react';
import {
  Send, Bell, Menu, X, LogOut, ChevronRight, ArrowLeft, Eye
} from 'lucide-react';
import { OPERATIONS_MENU } from '../config/navigation';
import { readStore, saveStore } from '../components/workspace/Workspace.jsx';
import { useWorkspaceTheme, useWorkspaceLanguage } from '../config/workspacePrefs';
import { useDomTranslator } from '../config/useDomTranslator';
import WorkspaceTopControls from '../components/common/WorkspaceTopControls';
import './OperationsLayout.css';

export default function OperationsLayout({
  children,
  activePage = 'Operations Overview',
  setActivePage,
  user,
  onLogout,
  onBack,
  readOnly = false
}) {
  const shellRef = useRef(null);
  const contentRef = useRef(null);
  const navRef = useRef(null);
  const { preference: themePref, resolved: opsTheme, setPreference: setThemePref } = useWorkspaceTheme('operations');
  const { lang: opsLang, setLanguage: setOpsLang } = useWorkspaceLanguage('operations');
  useDomTranslator(shellRef, opsLang);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationTab, setNotificationTab] = useState('Received');
  const [notificationData, setNotificationData] = useState(readStore);
  const [recipient, setRecipient] = useState('ADMIN');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const sync = () => setNotificationData(readStore());
    window.addEventListener('storage', sync);
    window.addEventListener('yellaride-workspace-change', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('yellaride-workspace-change', sync);
    };
  }, []);

  const scrollToTop = (smooth = false) => {
    const content = contentRef.current || document.getElementById('operations-content');
    if (content) {
      if (smooth && typeof content.scrollTo === 'function') {
        content.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        content.scrollTop = 0;
      }
    }
    if (typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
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
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  const incoming = (notificationData.notifications || []).filter(n => n.to === 'OPERATIONS');
  const outgoing = (notificationData.notifications || []).filter(n => n.from === 'OPERATIONS');
  const unread = incoming.filter(n => !n.read).length;

  const markRead = id => {
    if (readOnly) return;
    const store = readStore();
    store.notifications = store.notifications.map(n =>
      n.id === id && n.to === 'OPERATIONS' ? { ...n, read: true } : n
    );
    saveStore(store);
  };

  const sendNotification = e => {
    e.preventDefault();
    if (readOnly || !message.trim()) return;
    const store = readStore();
    store.notifications.unshift({
      id: `NTF-${Date.now()}`,
      from: 'OPERATIONS',
      to: recipient,
      title: 'Operations notification',
      body: message.trim(),
      ref: '',
      at: new Date().toLocaleString('en-IN'),
      read: false
    });
    store.audit.unshift({
      description: `Operations notification sent to ${recipient}`,
      by: 'OPERATIONS',
      at: new Date().toLocaleString('en-IN')
    });
    saveStore(store);
    setMessage('');
    setNotificationTab('Sent');
  };

  const currentItem = OPERATIONS_MENU.find(item => item.name === activePage) || OPERATIONS_MENU[0];
  const displayTitle = currentItem.name === 'DemandRadar' ? 'Demand Radar' : currentItem.name;
  const actorName = user?.name || (readOnly ? 'Admin (Read-Only)' : 'Operations Manager');

  const navigate = (page, fromBrand = false) => {
    const samePage = page === activePage;
    setActivePage?.(page);
    setMobileOpen(false);
    scrollToTop(samePage);
    if (fromBrand && navRef.current) {
      navRef.current.scrollTo?.({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div ref={shellRef} data-theme={opsTheme} className={`ops-shell operations-workspace ${collapsed ? 'sidebar-collapsed' : ''}`}>
      {mobileOpen && (
        <button
          type="button"
          className="ops-backdrop"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside className={`ops-sidebar ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="ops-sidebar-brand">
          <button
            type="button"
            className="ops-brand-link"
            onClick={() => navigate('Operations Overview', true)}
            title="Go to Operations Overview"
          >
            <span className="ops-brand-logo">Y</span>
            <span className="ops-brand-copy">
              <strong>YellaRide</strong>
              <small>Operations Panel</small>
            </span>
          </button>

          <button
            type="button"
            className="ops-mobile-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X size={21} />
          </button>
        </div>

        <nav ref={navRef} className="ops-sidebar-nav" aria-label="Operations navigation">
          {OPERATIONS_MENU.map((item, idx) => {
            const Icon = item.icon;
            const showGroup = item.section && item.section !== OPERATIONS_MENU[idx - 1]?.section;
            return (
              <Fragment key={item.name}>
                {showGroup && <div className="ops-nav-heading">{item.section}</div>}
                <button
                  type="button"
                  title={item.name === 'DemandRadar' ? 'Demand Radar' : item.name}
                  aria-current={activePage === item.name ? 'page' : undefined}
                  className={`ops-nav-item ${activePage === item.name ? 'active' : ''}`}
                  onClick={() => navigate(item.name)}
                >
                  <Icon size={18} strokeWidth={2} />
                  <span>{item.label || item.name}</span>
                </button>
              </Fragment>
            );
          })}
        </nav>

        {readOnly && onBack && (
          <div className="ops-workspace-switch">
            <button type="button" onClick={onBack} title="Return to Admin Panel">
              <ArrowLeft size={18} />
              <span className="ops-workspace-label">
                Back to Admin
                <small>Exit read-only view</small>
              </span>
            </button>
          </div>
        )}

        <div className="ops-sidebar-footer">
          <span>YellaRide Operations</span>
        </div>
      </aside>

      <div className="ops-main">
        <header className="ops-topbar">
          <div className="ops-topbar-left">
            <button
              type="button"
              className="ops-icon-button ops-menu-toggle"
              aria-label="Toggle navigation"
              onClick={() => {
                if (window.innerWidth <= 900) {
                  setMobileOpen(true);
                } else {
                  setCollapsed(prev => !prev);
                }
              }}
            >
              <Menu size={22} />
            </button>

            <div className="ops-page-identity">
              <strong>{displayTitle}</strong>
              <div className="ops-breadcrumb">
                YellaRide <ChevronRight size={12} />
                Operations <ChevronRight size={12} />
                <span>{displayTitle}</span>
              </div>
            </div>
          </div>

          <div className="ops-topbar-right">
            {readOnly && (
              <span className="ops-readonly-pill">
                <Eye size={14} /> Admin Read-Only
              </span>
            )}

            <button
              type="button"
              className="ops-icon-button ops-notification-button"
              aria-label="Notifications"
              title="Notifications"
              aria-expanded={notificationsOpen}
              onClick={() => setNotificationsOpen(v => !v)}
            >
              <Bell size={20} />
              {unread > 0 && (
                <span className="ops-notification-count">{unread > 99 ? '99+' : unread}</span>
              )}
            </button>

            <div className="ops-profile">
              <span className="ops-avatar">{actorName.charAt(0).toUpperCase()}</span>
              <div className="ops-profile-text">
                <strong>{actorName}</strong>
                <small>{readOnly ? 'Admin Viewer' : 'Operations'}</small>
              </div>
            </div>

            <WorkspaceTopControls
              themePreference={themePref}
              resolvedTheme={opsTheme}
              onThemeChange={setThemePref}
              language={opsLang}
              onLanguageChange={setOpsLang}
            />

            {readOnly && onBack ? (
              <button type="button" className="ops-back-btn" onClick={onBack}>
                <ArrowLeft size={16} />
                <span>Back to Admin</span>
              </button>
            ) : (
              <button type="button" className="ops-logout" onClick={onLogout}>
                <LogOut size={17} />
                <span>Logout</span>
              </button>
            )}
          </div>
        </header>

        {notificationsOpen && (
          <div className="ops-notification-popover" role="dialog" aria-label="Operations notifications">
            <div className="ops-notification-header">
              <strong>Notifications</strong>
              <button type="button" onClick={() => setNotificationsOpen(false)} aria-label="Close notifications">
                <X size={18} />
              </button>
            </div>
            <div className="ops-notification-tabs">
              {['Received', 'Sent', ...(readOnly ? [] : ['Compose'])].map(t => (
                <button
                  type="button"
                  key={t}
                  className={notificationTab === t ? 'active' : ''}
                  onClick={() => setNotificationTab(t)}
                >
                  {t}
                </button>
              ))}
            </div>
            {notificationTab === 'Compose' && !readOnly ? (
              <form className="ops-notification-form" onSubmit={sendNotification}>
                <label>
                  Recipient
                  <select value={recipient} onChange={e => setRecipient(e.target.value)}>
                    <option value="ADMIN">Admin</option>
                    <option value="SUPPORT">Support</option>
                    <option value="DRIVER">Driver (simulated)</option>
                    <option value="PASSENGER">Passenger (simulated)</option>
                  </select>
                </label>
                <label>
                  Message
                  <textarea
                    value={message}
                    onChange={e => setMessage(e.target.value)}
                    placeholder="Write your notification..."
                    rows={4}
                    required
                  />
                </label>
                <button type="submit">
                  <Send size={15} /> Send Notification
                </button>
              </form>
            ) : (
              <div className="ops-notification-list">
                {(notificationTab === 'Received' ? incoming : outgoing).length === 0 && (
                  <p>No {notificationTab.toLowerCase()} notifications yet.</p>
                )}
                {(notificationTab === 'Received' ? incoming : outgoing).map(n => (
                  <div
                    key={n.id}
                    className={`ops-notification-item ${!n.read && notificationTab === 'Received' ? 'unread' : ''}`}
                  >
                    <strong>{n.title}</strong>
                    <small>
                      {notificationTab === 'Received' ? `From ${n.from}` : `To ${n.to}`} · {n.at}
                    </small>
                    <p>{n.body}</p>
                    <div>
                      {notificationTab === 'Received' && !n.read && !readOnly ? (
                        <button type="button" onClick={() => markRead(n.id)}>
                          Mark as read
                        </button>
                      ) : (
                        <span>{notificationTab === 'Sent' ? 'Sent' : 'Read'}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <main ref={contentRef} className="ops-content" id="operations-content">
          {readOnly && (
            <div className="ops-readonly-banner">
              <Eye size={16} />
              <span>
                Admin Read-Only Mode — you can inspect all live operations data, maps, and reports; editing actions are disabled.
              </span>
            </div>
          )}
          <div className={readOnly ? 'ops-readonly-scope' : ''}>{children}</div>
        </main>
      </div>
    </div>
  );
}

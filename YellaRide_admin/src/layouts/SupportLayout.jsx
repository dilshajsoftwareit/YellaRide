import { Fragment, useEffect, useRef, useState } from 'react';
import {
  Menu, X, Bell, LogOut, ArrowLeft, Send, ChevronRight, Eye
} from 'lucide-react';
import { SUPPORT_MENU } from '../config/navigation';
import { readSupport, mutate, sendToAdmin } from '../support/supportStore';
import { useWorkspaceTheme, useWorkspaceLanguage } from '../config/workspacePrefs';
import { useDomTranslator } from '../config/useDomTranslator';
import WorkspaceTopControls from '../components/common/WorkspaceTopControls';
import './SupportLayout.css';

export default function SupportLayout({
  children,
  activePage = 'overview',
  onNavigate,
  onLogout,
  onBack,
  readOnly = false,
  actor = 'Support Agent'
}) {
  const shellRef = useRef(null);
  const contentRef = useRef(null);
  const navRef = useRef(null);
  const { preference: themePref, resolved: spTheme, setPreference: setThemePref } = useWorkspaceTheme('support');
  const { lang: spLang, setLanguage: setSpLang } = useWorkspaceLanguage('support');
  useDomTranslator(shellRef, spLang);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationTab, setNotificationTab] = useState('Received');
  const [data, setData] = useState(readSupport);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const sync = () => setData(readSupport());
    window.addEventListener('yellaride-support-change', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('yellaride-support-change', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const scrollToTop = (smooth = false) => {
    const content = contentRef.current || document.getElementById('support-content');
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

  const currentItem = SUPPORT_MENU.find(item => item.id === activePage) || SUPPORT_MENU[0];
  const incoming = (data.notifications || []).filter(n => n.to === 'SUPPORT');
  const outgoing = (data.notifications || []).filter(n => n.from === 'SUPPORT');
  const unread = incoming.filter(n => !n.read).length;

  const navigate = (pageId, fromBrand = false) => {
    const samePage = pageId === activePage;
    onNavigate?.(pageId);
    setMobileOpen(false);
    scrollToTop(samePage);
    if (fromBrand && navRef.current) {
      navRef.current.scrollTo?.({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSendAdmin = e => {
    e.preventDefault();
    if (readOnly || !message.trim()) return;
    sendToAdmin(actor, 'Support team message', message.trim(), 'GENERAL');
    setMessage('');
    setNotificationTab('Sent');
  };

  return (
    <div ref={shellRef} data-theme={spTheme} className={`sp-shell ${collapsed ? 'sidebar-collapsed' : ''}`}>
      {mobileOpen && (
        <button
          type="button"
          className="sp-backdrop"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside className={`sp-sidebar ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="sp-sidebar-brand">
          <button
            type="button"
            className="sp-brand-link"
            onClick={() => navigate('overview', true)}
            title="Go to Support Overview"
          >
            <span className="sp-brand-logo">Y</span>
            <span className="sp-brand-copy">
              <strong>YellaRide</strong>
              <small>Support Panel</small>
            </span>
          </button>

          <button
            type="button"
            className="sp-mobile-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X size={21} />
          </button>
        </div>

        <nav ref={navRef} className="sp-sidebar-nav" aria-label="Support navigation">
          {SUPPORT_MENU.map((item, idx) => {
            const Icon = item.icon;
            const showGroup = item.section && item.section !== SUPPORT_MENU[idx - 1]?.section;
            return (
              <Fragment key={item.id}>
                {showGroup && <div className="sp-nav-heading">{item.section}</div>}
                <button
                  type="button"
                  title={item.label}
                  aria-current={activePage === item.id ? 'page' : undefined}
                  className={`sp-nav-item ${activePage === item.id ? 'active' : ''}`}
                  onClick={() => navigate(item.id)}
                >
                  <Icon size={18} strokeWidth={2} />
                  <span>{item.label}</span>
                </button>
              </Fragment>
            );
          })}
        </nav>

        {readOnly && onBack && (
          <div className="sp-workspace-switch">
            <button type="button" onClick={onBack} title="Return to Admin Panel">
              <ArrowLeft size={18} />
              <span className="sp-workspace-label">
                Back to Admin
                <small>Exit read-only view</small>
              </span>
            </button>
          </div>
        )}

        <div className="sp-sidebar-footer">
          <span>YellaRide Support</span>
        </div>
      </aside>

      <div className="sp-main">
        <header className="sp-topbar">
          <div className="sp-topbar-left">
            <button
              type="button"
              className="sp-icon-button"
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

            <div className="sp-page-identity">
              <strong>{currentItem.label}</strong>
              <div className="sp-breadcrumb">
                YellaRide <ChevronRight size={12} />
                Support Center <ChevronRight size={12} />
                <span>{currentItem.label}</span>
              </div>
            </div>
          </div>

          <div className="sp-topbar-right">
            {readOnly && (
              <span className="sp-readonly-pill">
                <Eye size={14} /> Admin Read-Only
              </span>
            )}

            <button
              type="button"
              className="sp-icon-button"
              aria-label="Notifications"
              title="Notifications"
              aria-expanded={notificationsOpen}
              onClick={() => setNotificationsOpen(v => !v)}
            >
              <Bell size={20} />
              {unread > 0 && (
                <span className="sp-notification-count">{unread > 99 ? '99+' : unread}</span>
              )}
            </button>

            <div className="sp-profile">
              <span className="sp-avatar">{actor.charAt(0).toUpperCase()}</span>
              <div className="sp-profile-text">
                <strong>{actor}</strong>
                <small>{readOnly ? 'Admin Viewer' : 'Support Team'}</small>
              </div>
            </div>

            <WorkspaceTopControls
              themePreference={themePref}
              resolvedTheme={spTheme}
              onThemeChange={setThemePref}
              language={spLang}
              onLanguageChange={setSpLang}
            />

            {readOnly && onBack ? (
              <button type="button" className="sp-back-btn" onClick={onBack}>
                <ArrowLeft size={16} />
                <span>Back to Admin</span>
              </button>
            ) : (
              <button type="button" className="sp-logout" onClick={onLogout}>
                <LogOut size={17} />
                <span>Logout</span>
              </button>
            )}
          </div>
        </header>

        {notificationsOpen && (
          <div className="sp-notification-popover" role="dialog" aria-label="Support notifications">
            <div className="sp-notification-header">
              <strong>Notifications</strong>
              <button type="button" onClick={() => setNotificationsOpen(false)} aria-label="Close notifications">
                <X size={18} />
              </button>
            </div>
            <div className="sp-notification-tabs">
              {['Received', 'Sent', ...(readOnly ? [] : ['Message Admin'])].map(t => (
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
            {notificationTab === 'Message Admin' && !readOnly ? (
              <form className="sp-notification-form" onSubmit={handleSendAdmin}>
                <label>
                  Message to Admin
                  <textarea
                    value={message}
                    onChange={e => setMessage(e.target.value)}
                    placeholder="Write your escalation or update for Admin..."
                    rows={4}
                    required
                  />
                </label>
                <button type="submit">
                  <Send size={15} /> Send to Admin
                </button>
              </form>
            ) : (
              <div className="sp-notification-list">
                {(notificationTab === 'Received' ? incoming : outgoing).length === 0 && (
                  <p>No {notificationTab.toLowerCase()} notifications yet.</p>
                )}
                {(notificationTab === 'Received' ? incoming : outgoing).slice(0, 20).map(n => (
                  <div
                    key={n.id}
                    className={`sp-notification-item ${!n.read && notificationTab === 'Received' ? 'unread' : ''}`}
                  >
                    <strong>{n.title}</strong>
                    <small>
                      {notificationTab === 'Received' ? `From ${n.from}` : `To ${n.to}`} · {n.at}
                    </small>
                    <p>{n.body}</p>
                    <div>
                      {notificationTab === 'Received' && !n.read && !readOnly ? (
                        <button
                          type="button"
                          onClick={() =>
                            mutate(actor, 'Read notification', n.id, s => {
                              const x = s.notifications.find(item => item.id === n.id);
                              if (x) x.read = true;
                            })
                          }
                        >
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

        <main ref={contentRef} className="sp-content" id="support-content">
          {children}
        </main>
      </div>
    </div>
  );
}

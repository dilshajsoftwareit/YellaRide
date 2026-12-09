// src/layouts/WorkspaceShell.jsx
import { Fragment, useState } from 'react';
import { LogOut, Menu, X } from 'lucide-react';
import { hasPageAccess } from '../config/rolePermissions';
import { ROLE_LABELS } from '../config/auth';
import Logo from './Logo';
import './AdminLayout.css';
import './referenceTheme.css';

export default function WorkspaceShell({
  className = '',
  panelName,
  sectionLabel,
  workspaceName,
  menu,
  activePage,
  setActivePage,
  currentRole,
  user,
  onLogout,
  children
}) {
  const [navOpen, setNavOpen] = useState(false);


const handleLogoClick = () => {
  const homePage =
    workspaceName === 'Administration'
      ? 'Overview'
      : workspaceName === 'Operations'
      ? 'Operations Overview'
      : 'Support Overview';

  console.log('Logo clicked:', workspaceName, homePage);

  setActivePage(homePage);
  setNavOpen(false);
};


  const initial = (user?.name || '?').charAt(0).toUpperCase();
  const visibleMenu = menu.filter((item) => hasPageAccess(currentRole, item.name));

  return (
    <div className={`workspace-layout ${className} ${navOpen ? 'nav-open' : ''}`}>

      {/* Dark layer behind the sidebar on phones */}
      <div className="ws-backdrop" onClick={() => setNavOpen(false)} />

      <aside className="workspace-sidebar">

        <button className="ws-close" aria-label="Close menu" onClick={() => setNavOpen(false)}>
          <X size={18} />
        </button>

        
<button
  type="button"
  className="workspace-brand"
  onClick={handleLogoClick}
  aria-label={`Go to ${workspaceName} home`}
  title={`Go to ${workspaceName} Overview`}
  style={{
    width: '100%',
    border: 'none',
    textAlign: 'left',
    cursor: 'pointer',
    font: 'inherit',
    color: 'inherit'
  }}
>
  <div className="workspace-brand-icon">
    <Logo size={42} />
  </div>

  <div>
    <h2>YellaRide</h2>
    <span>{panelName}</span>
  </div>
</button>


        <div className="workspace-menu">
          {!visibleMenu[0]?.section && <p className="workspace-section-label">{sectionLabel}</p>}

          {visibleMenu.map((item, index) => {
            const Icon = item.icon;
            // Optional group heading: shown when an item has a "section" and it differs from the previous item
            const heading = item.section && item.section !== visibleMenu[index - 1]?.section ? item.section : null;

            return (
              <Fragment key={item.name}>
                {heading && <p className="workspace-section-label ws-group-label">{heading}</p>}
                <button
                  className={`workspace-menu-item ${activePage === item.name ? 'active' : ''}`}
                  onClick={() => {
                    setActivePage(item.name);
                    setNavOpen(false);
                  }}
                >
                  <Icon size={17} />
                  <span>{item.label || item.name}</span>
                </button>
              </Fragment>
            );
          })}
        </div>

      </aside>

      <main className="workspace-main">

        <header className="workspace-header">
          <div className="ws-title">
            <button className="ws-burger" aria-label="Open menu" onClick={() => setNavOpen(true)}>
              <Menu size={20} />
            </button>

            <div>
              <h3>{activePage === 'DemandRadar' ? 'Demand Radar' : activePage}</h3>
              <p>YellaRide / {workspaceName} / {activePage === 'DemandRadar' ? 'Demand Radar' : activePage}</p>
            </div>
          </div>

          <div className="ws-user">
            <div className="ws-user-avatar">{initial}</div>

            <div className="ws-user-text">
              <strong>{user?.name}</strong>
              <span>{ROLE_LABELS[currentRole]}</span>
            </div>

            <button className="ws-logout" onClick={onLogout} aria-label="Log out">
              <LogOut size={16} />
              <span>Log out</span>
            </button>
          </div>
        </header>

        <section className="workspace-content">
          {children}
        </section>

      </main>

    </div>
  );
}
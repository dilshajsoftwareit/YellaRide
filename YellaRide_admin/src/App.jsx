import { useEffect, useState } from 'react';

import Login from './pages/Login';
import AdminLayout from './layouts/AdminLayout';
import OperationsLayout from './layouts/OperationsLayout';
import SupportLayout from './layouts/SupportLayout';
import { OPERATIONS_MENU, SUPPORT_MENU } from './config/navigation';
import { authApi, clearAuthToken } from './services/api';

// ADMIN PAGES (untouched from admin_perfect)
import Overview from './pages/admin/Overview';
import Drivers from './pages/admin/Drivers';
import Passengers from './pages/admin/Passengers';
import ParcelDelivery from './pages/admin/ParcelDelivery';
import DriverKYC from './pages/admin/DriverKYC';
import AppFeedback from './pages/admin/AppFeedback';
import WalletTransactions from './pages/admin/WalletTransactions';
import PaymentsEarnings from './pages/admin/PaymentsEarnings';
import PricingConfiguration from './pages/admin/PricingConfiguration';
import Settings from './pages/admin/Settings';
import Permissions from './pages/admin/Permissions';
import ActivityLog from './pages/admin/ActivityLog';

// OPERATIONS PAGES
import OperationsPages from './pages/operations/OperationsPages';
import AIDriverMatching from './pages/operations/AIDriverMatching';
import DocumentExpiry from './pages/operations/DocumentExpiry';
import { initialPassengers, initialDrivers, initialRideRecords } from './data/demoData';

// SUPPORT PAGES
import SupportPages from './support/SupportPages';

const ADMIN_PAGES = {
  overview: Overview,
  drivers: Drivers,
  passengers: Passengers,
  parcels: ParcelDelivery,
  'driver-kyc': DriverKYC,
  feedback: AppFeedback,
  wallet: WalletTransactions,
  payments: PaymentsEarnings,
  pricing: PricingConfiguration,
  settings: Settings,
  permissions: Permissions,
  activity: ActivityLog
};

const VALID_OPS_PAGES = new Set(OPERATIONS_MENU.map(item => item.name));
const VALID_SUPPORT_PAGES = new Set(SUPPORT_MENU.map(item => item.id));

const SESSION_KEY = 'yellaride_user';
const OPS_STORE_PREFIX = 'yellaride_ops_clean_';

function isAdminRole(role) {
  return ['ADMIN', 'SUPER_ADMIN'].includes(role);
}

function defaultWorkspaceForRole(role) {
  if (isAdminRole(role)) return 'admin';
  if (role === 'OPERATIONS_MANAGER') return 'operations';
  if (role === 'SUPPORT_AGENT') return 'support';
  return null;
}

function savedUser() {
  try {
    const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
    const account = raw ? JSON.parse(raw) : null;
    return account && defaultWorkspaceForRole(account.role) ? account : null;
  } catch {
    return null;
  }
}

function loadStored(name, fallback) {
  try {
    const parsed = JSON.parse(localStorage.getItem(OPS_STORE_PREFIX + name));
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function parseInitialState(account) {
  if (!account) {
    return {
      workspace: 'admin',
      adminPage: 'overview',
      opsPage: 'Operations Overview',
      supportPage: 'overview'
    };
  }

  const baseWs = defaultWorkspaceForRole(account.role);
  const hash = decodeURIComponent(window.location.hash.slice(1));
  const [prefix, ...rest] = hash.split('/');
  const sub = rest.join('/');

  const state = {
    workspace: baseWs,
    adminPage: 'overview',
    opsPage: 'Operations Overview',
    supportPage: 'overview'
  };

  if (prefix === 'admin' && isAdminRole(account.role) && Object.prototype.hasOwnProperty.call(ADMIN_PAGES, sub)) {
    state.workspace = 'admin';
    state.adminPage = sub;
  } else if (prefix === 'operations' && (isAdminRole(account.role) || account.role === 'OPERATIONS_MANAGER') && VALID_OPS_PAGES.has(sub)) {
    state.workspace = 'operations';
    state.opsPage = sub;
  } else if (prefix === 'support' && (isAdminRole(account.role) || account.role === 'SUPPORT_AGENT') && VALID_SUPPORT_PAGES.has(sub)) {
    state.workspace = 'support';
    state.supportPage = sub;
  } else if (isAdminRole(account.role) && Object.prototype.hasOwnProperty.call(ADMIN_PAGES, hash)) {
    state.workspace = 'admin';
    state.adminPage = hash;
  }

  return state;
}

export default function App() {
  const [user, setUser] = useState(savedUser);
  const initial = parseInitialState(savedUser());

  const [viewWorkspace, setViewWorkspace] = useState(initial.workspace);
  const [adminPage, setAdminPage] = useState(initial.adminPage);
  const [opsPage, setOpsPage] = useState(initial.opsPage);
  const [supportPage, setSupportPage] = useState(initial.supportPage);

  // Operations shared data
  const [rides, setRides] = useState(() => loadStored('rides', initialRideRecords));
  const [drivers] = useState(() => loadStored('drivers', initialDrivers));
  const [passengers] = useState(() => loadStored('passengers', initialPassengers));
  const [rideHistory, setRideHistory] = useState(() => loadStored('rideHistory', {}));

  useEffect(() => {
    try {
      localStorage.setItem(OPS_STORE_PREFIX + 'rides', JSON.stringify(rides));
    } catch {
      // ignore storage quota errors in demo mode
    }
  }, [rides]);

  useEffect(() => {
    try {
      localStorage.setItem(OPS_STORE_PREFIX + 'rideHistory', JSON.stringify(rideHistory));
    } catch {
      // ignore storage quota errors in demo mode
    }
  }, [rideHistory]);

  // Sync URL hash
  useEffect(() => {
    if (!user) return;
    const targetPage =
      viewWorkspace === 'admin'
        ? adminPage
        : viewWorkspace === 'operations'
          ? opsPage
          : supportPage;
    const nextHash = `#${viewWorkspace}/${encodeURIComponent(targetPage)}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
  }, [user, viewWorkspace, adminPage, opsPage, supportPage]);

  // Browser back/forward support
  useEffect(() => {
    const onHashChange = () => {
      if (!user) return;
      const next = parseInitialState(user);
      setViewWorkspace(next.workspace);
      if (next.workspace === 'admin') setAdminPage(next.adminPage);
      if (next.workspace === 'operations') setOpsPage(next.opsPage);
      if (next.workspace === 'support') setSupportPage(next.supportPage);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [user]);

  const addRideHistory = (rideId, action) => {
    setRideHistory(prev => ({
      ...prev,
      [rideId]: [
        {
          action,
          by: user?.name || user?.username || 'Operations Manager',
          date: new Date().toLocaleString('en-IN'),
          at: Date.now()
        },
        ...(prev[rideId] || [])
      ]
    }));
  };

  const handleLogin = account => {
    const ws = defaultWorkspaceForRole(account?.role);
    if (!account || !ws) return;

    const normalized = {
      ...account,
      name:
        account.name ||
        (ws === 'admin'
          ? 'Admin User'
          : ws === 'operations'
            ? 'Operations Manager'
            : 'Support Agent')
    };

    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    const storage = account.keepSignedIn ? localStorage : sessionStorage;
    storage.setItem(SESSION_KEY, JSON.stringify(normalized));

    setUser(normalized);
    setViewWorkspace(ws);
    setAdminPage('overview');
    setOpsPage('Operations Overview');
    setSupportPage('overview');
  };

  const handleLogout = () => {
    authApi.logout().catch(() => {});
    clearAuthToken();
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    setUser(null);
    setViewWorkspace('admin');
    setAdminPage('overview');
    setOpsPage('Operations Overview');
    setSupportPage('overview');
    window.location.hash = '';
  };

  useEffect(() => {
    const onUnauthorized = () => {
      clearAuthToken();
      localStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(SESSION_KEY);
      setUser(null);
      window.location.hash = '';
    };
    window.addEventListener('yellaride:unauthorized', onUnauthorized);
    return () => window.removeEventListener('yellaride:unauthorized', onUnauthorized);
  }, []);

  const navigateAdmin = page => {
    if (isAdminRole(user?.role) && Object.prototype.hasOwnProperty.call(ADMIN_PAGES, page)) {
      setAdminPage(page);
      setViewWorkspace('admin');
    }
  };

  const switchWorkspace = target => {
    if (!isAdminRole(user?.role)) return;
    if (!['admin', 'operations', 'support'].includes(target)) return;
    setViewWorkspace(target);
    if (target === 'admin') setAdminPage('overview');
    if (target === 'operations') setOpsPage('Operations Overview');
    if (target === 'support') setSupportPage('overview');
  };

  if (!user) {
    return <Login onLogin={handleLogin} />;
  }

  const adminReadOnly = isAdminRole(user.role);

  // OPERATIONS WORKSPACE (Native for OPERATIONS_MANAGER, Read-Only for ADMIN)
  if (viewWorkspace === 'operations' && (user.role === 'OPERATIONS_MANAGER' || adminReadOnly)) {
    const currentOps = VALID_OPS_PAGES.has(opsPage) ? opsPage : 'Operations Overview';
    return (
      <OperationsLayout
        activePage={currentOps}
        setActivePage={setOpsPage}
        user={user}
        readOnly={adminReadOnly}
        onBack={adminReadOnly ? () => switchWorkspace('admin') : undefined}
        onLogout={handleLogout}
      >
        {currentOps === 'AI Driver Matching Monitor' ? (
          <AIDriverMatching />
        ) : currentOps === 'Document Expiry' ? (
          <DocumentExpiry />
        ) : (
          <OperationsPages
            page={currentOps}
            setActivePage={setOpsPage}
            rideRecords={rides}
            setRideRecords={setRides}
            drivers={drivers}
            passengers={passengers}
            user={user}
            rideHistory={rideHistory}
            addRideHistory={addRideHistory}
            readOnly={adminReadOnly}
          />
        )}
      </OperationsLayout>
    );
  }

  // SUPPORT WORKSPACE (Native for SUPPORT_AGENT, Read-Only for ADMIN)
  if (viewWorkspace === 'support' && (user.role === 'SUPPORT_AGENT' || adminReadOnly)) {
    const currentSupport = VALID_SUPPORT_PAGES.has(supportPage) ? supportPage : 'overview';
    return (
      <SupportLayout
        activePage={currentSupport}
        onNavigate={setSupportPage}
        onLogout={handleLogout}
        onBack={adminReadOnly ? () => switchWorkspace('admin') : undefined}
        readOnly={adminReadOnly}
        actor={adminReadOnly ? 'Admin Viewer' : user.name || 'Support Agent'}
      >
        <SupportPages
          page={currentSupport}
          readOnly={adminReadOnly}
          actor={adminReadOnly ? 'Admin Viewer' : user.name || 'Support Agent'}
          navigate={setSupportPage}
        />
      </SupportLayout>
    );
  }

  // ADMIN WORKSPACE (100% preserved from admin_perfect)
  const activeAdminPage = Object.prototype.hasOwnProperty.call(ADMIN_PAGES, adminPage)
    ? adminPage
    : 'overview';
  const AdminComponent = ADMIN_PAGES[activeAdminPage];

  return (
    <AdminLayout
      activePage={activeAdminPage}
      onNavigate={navigateAdmin}
      onLogout={handleLogout}
      onWorkspace={switchWorkspace}
    >
      <div className="dashboard-body">
        <AdminComponent
          user={user}
          currentUser={user}
          setActivePage={navigateAdmin}
          onNavigate={navigateAdmin}
        />
      </div>
    </AdminLayout>
  );
}

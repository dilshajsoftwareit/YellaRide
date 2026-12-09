import { useEffect, useState } from 'react';

import { hasPageAccess, OPERATIONS_PAGES } from './config/rolePermissions';
import { ROLE_WORKSPACE, HOME_PAGE, getSessionAccount } from './config/auth';

import Login from './pages/Login';

import Overview from './pages/admin/Overview';
import DriversPage from './pages/admin/DriversPage';
import PassengersPage from './pages/admin/PassengersPage';
import Permissions from './pages/admin/Permissions';
import ActivityLog from './pages/admin/ActivityLog';
import AdminSettings from './pages/admin/AdminSettings';
import PricingPage from './pricing/PricingPage';
import PaymentsEarnings from './pages/admin/PaymentsEarnings';
import WalletTransactions from './pages/admin/WalletTransactions';
import DriverKYC from './pages/admin/DriverKYC';
import { initialKYC } from './pages/admin/kycData';
import usePersistedStatus from './pages/admin/usePersistedStatus';

import OperationsPages from './pages/operations/OperationsPages';
import SupportHub from './pages/support/SupportHub';
import AIDriverMatching from './pages/operations/AIDriverMatching';
import DocumentExpiry from './pages/operations/DocumentExpiry';

import { initialPassengers, initialDrivers, initialRideRecords } from './data/demoData';

import './App.css';
import { logAction } from './config/audit';

import AdminLayout from './layouts/AdminLayout';
import OperationsLayout from './layouts/OperationsLayout';
import SupportLayout from './layouts/SupportLayout';

// Operations pages that have their own component (not handled by OperationsPages)
const EXTRA_OPS_PAGES = ['AI Driver Matching Monitor', 'Document Expiry'];

const SESSION_KEY = 'yellaride_user';

/* ---------- Session helpers ---------- */

// Reads the saved login and checks it against the staff list.
// Returns null if the person was removed, disabled, or the saved data is broken.
function readSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
    const saved = raw ? JSON.parse(raw) : null;
    if (!saved || !ROLE_WORKSPACE[saved.role]) return null;
    return getSessionAccount(saved.username);
  } catch {
    return null;
  }
}

function saveSession(account, remember) {
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
  (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify(account));
}

function clearSession() {
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
}

// The page in the address bar, if this person is allowed to open it. Otherwise their home page.
function startPage(account) {
  if (!account) return 'Overview';
  const fromHash = decodeURIComponent(window.location.hash.slice(1));
  return hasPageAccess(account.role, fromHash) ? fromHash : HOME_PAGE[account.role];
}

function restoreStatuses(initialItems, storageKey) {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));

    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) {
      return initialItems;
    }

    return initialItems.map((item) =>
      Object.prototype.hasOwnProperty.call(saved, item.id)
        ? { ...item, status: saved[item.id] }
        : item
    );
  } catch {
    return initialItems;
  }
}

/* ---------- App ---------- */

function App() {
  const [user, setUser] = useState(readSession);
  const [activePage, setActivePage] = useState(() => startPage(readSession()));

  // The page to show: if the current one is not allowed, use the home page (no "Access Denied" flash)
  const page = user && hasPageAccess(user.role, activePage) ? activePage : HOME_PAGE[user?.role];

  // Keep the address bar in step with the page
  useEffect(() => {
    if (user && page) window.location.hash = encodeURIComponent(page);
  }, [page, user]);

  // Browser back/forward: only accept pages this person may open
  useEffect(() => {
    const handleHashChange = () => {
      const target = decodeURIComponent(window.location.hash.slice(1));
      if (user && hasPageAccess(user.role, target)) setActivePage(target);
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [user]);

  // When the tab gets focus again (or another tab changes the staff list), check this account.
  // If an Admin disabled the person, sign them out. If their role changed, move them to the new panel.
  useEffect(() => {
    if (!user) return undefined;

    function recheck() {
      const fresh = getSessionAccount(user.username);

      if (!fresh) {
        handleLogout();
        return;
      }

      if (fresh.role !== user.role || fresh.name !== user.name) {
        saveSession(fresh, Boolean(localStorage.getItem(SESSION_KEY)));
        setUser(fresh);
        setActivePage(HOME_PAGE[fresh.role]);
      }
    }

    window.addEventListener('focus', recheck);
    window.addEventListener('storage', recheck);

    return () => {
      window.removeEventListener('focus', recheck);
      window.removeEventListener('storage', recheck);
    };
     
  }, [user]);

  function handleLogin(account, remember) {
    saveSession(account, remember);
    setUser(account);
    setActivePage(HOME_PAGE[account.role]);
  }

  // Re-read this account after the person edits their own profile
  function refreshUser() {
    const fresh = getSessionAccount(user.username);
    if (!fresh) return;
    saveSession(fresh, Boolean(localStorage.getItem(SESSION_KEY)));
    setUser(fresh);
  }

  function handleLogout() {
    clearSession();
    setUser(null);
    setActivePage('Overview');
    window.location.hash = '';
  }

  /* ---------- Shared sample data ---------- */

  const [passengers, setPassengers] = useState(() =>
  restoreStatuses(initialPassengers, 'yellaride_passenger_status_v2')
);

const [drivers, setDrivers] = useState(() =>
  restoreStatuses(initialDrivers, 'yellaride_driver_status_v2')
);

// Save driver and passenger status changes to localStorage
  usePersistedStatus(drivers, setDrivers, 'yellaride_driver_status_v2');
  usePersistedStatus(passengers, setPassengers, 'yellaride_passenger_status_v2');

  const [kycRecords, setKycRecords] = useState(() => {
    try {
      const savedKYC = localStorage.getItem('yellaride_kyc_v2');
      return savedKYC ? JSON.parse(savedKYC) : initialKYC;
    } catch {
      return initialKYC;
    }
  });

  useEffect(() => {
    localStorage.setItem('yellaride_kyc_v2', JSON.stringify(kycRecords));
  }, [kycRecords]);

  const [rideRecords, setRideRecords] = useState(() => {
    try {
      const savedRides = localStorage.getItem('yellaride_ride_records_v2');
      return savedRides ? JSON.parse(savedRides) : initialRideRecords;
    } catch (error) {
      console.error('Error loading ride records:', error);
      return initialRideRecords;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('yellaride_ride_records_v2', JSON.stringify(rideRecords));
    } catch (error) {
      console.error('Error saving ride records:', error);
    }
  }, [rideRecords]);

  // Ride action history (shared by Ride Management and Live Rides)
  const [rideHistory, setRideHistory] = useState(() => {
    try {
      const savedHistory = localStorage.getItem('yellaride_ride_history_v2');
      return savedHistory ? JSON.parse(savedHistory) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('yellaride_ride_history_v2', JSON.stringify(rideHistory));
    } catch (error) {
      console.error('Error saving ride history:', error);
    }
  }, [rideHistory]);

  const addRideHistory = (rideId, action) => {
    // Delay actions are already logged by the Operations page
    if (!action.startsWith('Delay ')) logAction(user, `${rideId}: ${action}`, 'Rides');
    setRideHistory((previous) => ({
      ...previous,
      [rideId]: [
        { action, by: user?.name || 'Operator', date: new Date().toLocaleString(), at: Date.now() },
        ...(previous[rideId] || [])
      ]
    }));
  };

  /* ---------- Not signed in: show the login page. Must stay below all the hooks above. ---------- */

  if (!user) {
    return <Login onLogin={handleLogin} />;
  }

  const workspace = ROLE_WORKSPACE[user.role];

  const WorkspaceLayout =
    workspace === 'ADMIN'
      ? AdminLayout
      : workspace === 'OPERATIONS'
        ? OperationsLayout
        : SupportLayout;

  return (
    <WorkspaceLayout
      activePage={page}
      setActivePage={(next) => {
        if (hasPageAccess(user.role, next)) setActivePage(next);
      }}
      currentRole={user.role}
      user={user}
      onLogout={handleLogout}
    >
      <div className="dashboard-body">

        {page === 'Overview' ? (
          <Overview
            user={user}
            rideRecords={rideRecords}
            drivers={drivers}
            passengers={passengers}
            kycRecords={kycRecords}
            setActivePage={setActivePage}
          />
        ) : page === 'Drivers' ? (
          <DriversPage
            drivers={drivers}
            setDrivers={setDrivers}
            kycRecords={kycRecords}
            rideRecords={rideRecords}
            currentUser={user}
          />
        ) : page === 'Passengers' ? (
          <PassengersPage
            passengers={passengers}
            setPassengers={setPassengers}
            rideRecords={rideRecords}
            currentUser={user}
          />
        ) : page === 'Driver KYC' ? (
          <DriverKYC kycRecords={kycRecords} setKycRecords={setKycRecords} currentUser={user} />

        ) : page === 'Wallet & Transactions' ? (
          <WalletTransactions />
        ) : page === 'Payments & Earnings' ? (
          <PaymentsEarnings rideRecords={rideRecords} />
        
        ) : page === 'Pricing & Configuration' ? (
          <PricingPage currentUser={user} />
        ) : page === 'Activity Log' ? (
          <ActivityLog />
        ) : page === 'Settings' ? (
          <AdminSettings currentUser={user} onProfileSaved={refreshUser} />
        ) : page === 'Permissions' ? (
          <Permissions currentUser={user} />
        ) : page === 'AI Driver Matching Monitor' ? (
  <AIDriverMatching />
        ) : page === 'Document Expiry' ? (
          <DocumentExpiry />
        ) : ['Support & Complaints', 'Support Overview', 'Support Tickets', 'Complaints Management', 'Resolution Tracking', 'Call Center', 'Passenger Support', 'Driver Support', 'Knowledge Base / FAQs', 'Support Reports', 'Feedback Analytics', 'AI Support Chatbot'].includes(page) ? (
          <SupportHub page={page} setActivePage={setActivePage} passengers={passengers} drivers={drivers} rideRecords={rideRecords} user={user} />
        ) : OPERATIONS_PAGES.includes(page) && !EXTRA_OPS_PAGES.includes(page) ? (
          <OperationsPages
            page={page}
            setActivePage={setActivePage}
            rideRecords={rideRecords}
            setRideRecords={setRideRecords}
            drivers={drivers}
            passengers={passengers}
            user={user}
            rideHistory={rideHistory}
            addRideHistory={addRideHistory}
          />
        ) : (
          <div style={{ padding: '48px 24px', textAlign: 'center' }}>
            <h2>{page}</h2>
            <p>This module is currently under development.</p>
          </div>
        )}

      </div>
    </WorkspaceLayout>
  );
}

export default App;

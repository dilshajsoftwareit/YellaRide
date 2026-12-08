// src/pages/admin/AdminSettings.jsx
import { useState } from 'react';
import { ROLE_LABELS, updateProfile, changePassword } from '../../config/auth';
import { getThemePref, setThemePref } from '../../config/theme';
import { resetDemoData } from '../../config/demoReset';

function handleDemoReset() {
  if (window.confirm('Reset all demo rides, KYC, statuses, SOS, tickets, calls and the activity log?')) resetDemoData();
}

const PREFS_KEY = (username) => `yellaride_prefs_${username}`;
const DEFAULT_PREFS = { emailNotifications: true, rideAlerts: true, securityAlerts: true };

function readPrefs(username) {
  try {
    return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(PREFS_KEY(username))) };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

const PREF_ROWS = [
  ['emailNotifications', 'Email notifications', 'Receive important updates by email.'],
  ['rideAlerts', 'Ride alerts', 'Be told about problems with rides.'],
  ['securityAlerts', 'Security alerts', 'Be told about unusual sign-ins and account changes.']
];

const THEME_ROWS = [
  ['system', 'System default', 'YellaRide light theme'],
  ['light', 'Light', 'Reference blue and white'],
  ['dark', 'Dark', 'Easier on the eyes at night']
];

export default function AdminSettings({ currentUser = {}, onProfileSaved }) {
  const [profile, setProfile] = useState({
    name: currentUser?.name || '',
    phone: currentUser?.phone || ''
  });
  const [profileNotice, setProfileNotice] = useState(null);

  const [prefs, setPrefs] = useState(() => readPrefs(currentUser?.username));
  const [prefsSaved, setPrefsSaved] = useState(false);

  const [theme, setTheme] = useState(() => getThemePref());

  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwNotice, setPwNotice] = useState(null);

  const profileChanged =
    profile.name.trim() !== (currentUser?.name || '') ||
    profile.phone.trim() !== (currentUser?.phone || '');

  function saveProfile(event) {
    event.preventDefault();
    const result = updateProfile(currentUser.username, profile);

    if (!result.ok) return setProfileNotice({ type: 'error', text: result.error });

    setProfileNotice({ type: 'ok', text: 'Profile saved.' });
    onProfileSaved?.();
  }

  function togglePref(key) {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    setPrefsSaved(true);
    try {
      localStorage.setItem(PREFS_KEY(currentUser.username), JSON.stringify(next));
    } catch {
      // preferences are only a convenience
    }
  }

  function chooseTheme(value) {
    setTheme(value);
    setThemePref(value);
  }

  function savePassword(event) {
    event.preventDefault();

    if (pw.next !== pw.confirm) {
      return setPwNotice({ type: 'error', text: 'The new passwords do not match.' });
    }

    const result = changePassword(currentUser.username, pw.current, pw.next);
    if (!result.ok) return setPwNotice({ type: 'error', text: result.error });

    setPw({ current: '', next: '', confirm: '' });
    setPwNotice({ type: 'ok', text: 'Password changed. Use it the next time you sign in.' });
  }

  return (
    <div className="drivers-page">

      <div className="welcome-row">
        <div>
          <h2>Admin Settings</h2>
          <p>Your profile, appearance, notifications and password.</p>
        </div>
        <div className="date-chip">{ROLE_LABELS[currentUser?.role]}</div>
      </div>

      {/* PROFILE */}
      <section className="panel pm-section">
        <div className="panel-heading">
          <div>
            <h3>Profile</h3>
            <p>Your name appears in the header and in change logs</p>
          </div>
        </div>

        <form onSubmit={saveProfile} noValidate>
          <div className="pm-form" style={{ marginTop: 16 }}>
            <div className="pm-field">
              <label htmlFor="set-name">Full name</label>
              <input id="set-name" className="pm-input" value={profile.name}
                onChange={(e) => { setProfile({ ...profile, name: e.target.value }); setProfileNotice(null); }} />
            </div>

            <div className="pm-field">
              <label htmlFor="set-phone">Phone number</label>
              <input id="set-phone" className="pm-input" value={profile.phone} placeholder="+91 98765 43210"
                onChange={(e) => { setProfile({ ...profile, phone: e.target.value }); setProfileNotice(null); }} />
            </div>

            <div className="pm-field">
              <label htmlFor="set-username">Username</label>
              <input id="set-username" className="pm-input" value={currentUser?.username || ''} readOnly />
            </div>

            <div className="pm-field">
              <label htmlFor="set-email">Email</label>
              <input id="set-email" className="pm-input" value={currentUser?.email || ''} readOnly />
            </div>
          </div>

          <p className="pm-hint">Username, email and role are set by your admin and cannot be changed here.</p>

          {profileNotice && <p className={`pm-notice ${profileNotice.type}`} role="status">{profileNotice.text}</p>}

          <button type="submit" className="pm-primary" disabled={!profileChanged}>Save profile</button>
        </form>
      </section>

      {/* APPEARANCE */}
      <section className="panel pm-section">
        <div className="panel-heading">
          <div>
            <h3>Appearance</h3>
            <p>Applied straight away and remembered on this device</p>
          </div>
        </div>

        <div className="theme-options" role="radiogroup" aria-label="Appearance">
          {THEME_ROWS.map(([value, title, text]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={theme === value}
              className={`theme-option ${theme === value ? 'active' : ''}`}
              onClick={() => chooseTheme(value)}
            >
              <strong>{title}</strong>
              <span>{text}</span>
            </button>
          ))}
        </div>
      </section>

      {/* NOTIFICATIONS */}
      <section className="panel pm-section">
        <div className="panel-heading">
          <div>
            <h3>Notifications</h3>
            <p>Saved on this device. These switches do not send real alerts yet.</p>
          </div>
          {prefsSaved && <span className="pm-count">Saved</span>}
        </div>

        <ul className="pm-prefs">
          {PREF_ROWS.map(([key, title, text]) => (
            <li key={key}>
              <div>
                <strong>{title}</strong>
                <p>{text}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={prefs[key]}
                aria-label={title}
                className={`pm-switch ${prefs[key] ? 'on' : ''}`}
                onClick={() => togglePref(key)}
              >
                <i />
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* SECURITY */}
      <section className="panel pm-section">
        <div className="panel-heading">
          <div>
            <h3>Password</h3>
            <p>Sign-in always asks for a one-time code as well</p>
          </div>
        </div>

        <form onSubmit={savePassword} noValidate>
          <div className="pm-form" style={{ marginTop: 16 }}>
            <div className="pm-field pm-wide">
              <label htmlFor="pw-current">Current password</label>
              <input id="pw-current" className="pm-input" type="password" autoComplete="current-password"
                value={pw.current} onChange={(e) => { setPw({ ...pw, current: e.target.value }); setPwNotice(null); }} />
            </div>

            <div className="pm-field">
              <label htmlFor="pw-new">New password</label>
              <input id="pw-new" className="pm-input" type="password" autoComplete="new-password"
                value={pw.next} onChange={(e) => { setPw({ ...pw, next: e.target.value }); setPwNotice(null); }} />
            </div>

            <div className="pm-field">
              <label htmlFor="pw-confirm">Confirm new password</label>
              <input id="pw-confirm" className="pm-input" type="password" autoComplete="new-password"
                value={pw.confirm} onChange={(e) => { setPw({ ...pw, confirm: e.target.value }); setPwNotice(null); }} />
            </div>
          </div>

          <p className="pm-hint">At least 8 characters, with a letter and a number.</p>

          {pwNotice && <p className={`pm-notice ${pwNotice.type}`} role="status">{pwNotice.text}</p>}

          <button type="submit" className="pm-primary" disabled={!pw.current || !pw.next || !pw.confirm}>
            Change password
          </button>
        </form>
      </section>

      {/* DEMO TOOLS */}
      {currentUser?.role === 'ADMIN' && (
        <section className="panel pm-section">
          <div className="panel-heading">
            <div>
              <h3>Demo tools</h3>
              <p>Start again from the sample data before a demo</p>
            </div>
          </div>
          <button type="button" className="driver-action" style={{ marginTop: 16 }} onClick={handleDemoReset}>
            Reset demo data
          </button>
        </section>
      )}
    </div>
  );
}
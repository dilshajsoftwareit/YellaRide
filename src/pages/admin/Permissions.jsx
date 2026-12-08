// src/pages/admin/Permissions.jsx
// Staff accounts and roles. Changes here decide who can sign in on the login page.
import { useState } from 'react';
import { Search, Plus } from 'lucide-react';
import { ROLE_PERMISSIONS } from '../../config/rolePermissions';
import {
  ROLE_LABELS,
  listStaff,
  addStaff,
  updateStaff,
  resetPassword,
  resetStaffData
} from '../../config/auth';
import { logAction, readAudit } from '../../config/audit';

const ROLE_INFO = {
  ADMIN: 'Manages staff, drivers, passengers, KYC, payments and settings.',
  OPERATIONS_MANAGER: 'Runs rides, dispatch, safety and driver performance.',
  SUPPORT_AGENT: 'Handles passenger complaints and support tickets.'
};

const EMPTY_FORM = { name: '', username: '', email: '', role: 'SUPPORT_AGENT', password: '' };

const readStaffLog = () => readAudit().filter((e) => e.area === 'Staff').slice(0, 12);

export default function Permissions({ currentUser }) {
  const [staff, setStaff] = useState(listStaff);
  const [log, setLog] = useState(readStaffLog);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [notice, setNotice] = useState(null); // { type: 'ok' | 'error', text }
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');

  const refresh = () => setStaff(listStaff());

  function record(text) {
    logAction(currentUser, text, 'Staff');
    setLog(readStaffLog());
  }

  const isSelf = (member) => member.username === currentUser?.username;

  function changeRole(member, role) {
    const result = updateStaff(member.username, { role });
    if (!result.ok) return setNotice({ type: 'error', text: result.error });

    record(`Changed ${member.name} from ${ROLE_LABELS[member.role]} to ${ROLE_LABELS[role]}`);
    setNotice({ type: 'ok', text: `${member.name} is now ${ROLE_LABELS[role]}.` });
    refresh();
  }

  function toggleStatus(member) {
    const disabling = member.status === 'approved';

    if (
      disabling &&
      !window.confirm(`Disable ${member.name}? They will be signed out and cannot log in.`)
    ) {
      return;
    }

    const result = updateStaff(member.username, { status: disabling ? 'disabled' : 'approved' });
    if (!result.ok) return setNotice({ type: 'error', text: result.error });

    record(`${disabling ? 'Disabled' : 'Enabled'} ${member.name}`);
    setNotice({ type: 'ok', text: `${member.name} is now ${disabling ? 'disabled' : 'active'}.` });
    refresh();
  }

  function handleReset(member) {
    const result = resetPassword(member.username);
    if (!result.ok) return setNotice({ type: 'error', text: result.error });

    record(`Reset the password for ${member.name}`);
    setNotice({
      type: 'ok',
      text: `Temporary password for ${member.name}: ${result.password}  (shown once. Share it securely.)`
    });
  }

  function handleAdd(event) {
    event.preventDefault();

    const result = addStaff(form);
    if (!result.ok) return setFormError(result.error);

    record(`Added ${form.name.trim()} as ${ROLE_LABELS[form.role]}`);
    setNotice({ type: 'ok', text: `${form.name.trim()} can now sign in as ${ROLE_LABELS[form.role]}.` });
    setShowAdd(false);
    setForm(EMPTY_FORM);
    setFormError('');
    refresh();
  }

  function handleDemoReset() {
    if (!window.confirm('Put the staff list back to the starting sample accounts?')) return;
    resetStaffData();
    record('Reset staff list to the sample accounts');
    setNotice({ type: 'ok', text: 'Staff list reset to the sample accounts.' });
    refresh();
  }

  const visible = staff.filter((m) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      m.name.toLowerCase().includes(q) ||
      m.username.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q);
    return matchesSearch && (roleFilter === 'All' || m.role === roleFilter);
  });

  const activeCount = staff.filter((m) => m.status === 'approved').length;
  const disabledCount = staff.length - activeCount;

  return (
    <div className="drivers-page">

      <div className="welcome-row">
        <div>
          <h2>Staff &amp; Roles</h2>
          <p>Add staff, set their role and switch access on or off. Changes apply at the next login.</p>
        </div>

        <button className="pm-primary" onClick={() => { setShowAdd(true); setFormError(''); }}>
          <Plus size={16} /> Add staff
        </button>
      </div>

      {notice && (
        <p className={`pm-notice ${notice.type}`} role="status">
          {notice.text}
          <button className="pm-dismiss" onClick={() => setNotice(null)} aria-label="Dismiss">×</button>
        </p>
      )}

      {/* NUMBERS */}
      <div className="stats-grid driver-stats">
        <div className="stat-card kpi-blue">
          <span className="stat-title">Total staff</span>
          <h2>{staff.length}</h2>
          <span className="stat-note">Accounts</span>
        </div>
        <div className="stat-card kpi-green">
          <span className="stat-title">Active</span>
          <h2>{activeCount}</h2>
          <span className="stat-note green-text">Can sign in</span>
        </div>
        <div className="stat-card kpi-red">
          <span className="stat-title">Disabled</span>
          <h2>{disabledCount}</h2>
          <span className="stat-note red-text">Cannot sign in</span>
        </div>
        <div className="stat-card kpi-blue">
          <span className="stat-title">Roles</span>
          <h2>{Object.keys(ROLE_LABELS).length}</h2>
          <span className="stat-note">Admin, Operations, Support</span>
        </div>
      </div>

      {/* WHAT EACH ROLE CAN OPEN (read from the real permission list) */}
      <section className="pm-roles">
        {Object.keys(ROLE_LABELS).map((role) => {
          const pages = ROLE_PERMISSIONS[role] || [];
          const people = staff.filter((m) => m.role === role && m.status === 'approved').length;

          return (
            <div className="panel pm-role-card" key={role}>
              <div className="pm-role-head">
                <h3>{ROLE_LABELS[role]}</h3>
                <span className="pm-count">{people} active</span>
              </div>
              <p>{ROLE_INFO[role]}</p>
              <div className="pm-chips">
                {pages.slice(0, 5).map((p) => <span className="pm-chip" key={p}>{p}</span>)}
                {pages.length > 5 && <span className="pm-chip more">+{pages.length - 5} more</span>}
              </div>
            </div>
          );
        })}
      </section>

      {/* STAFF TABLE */}
      <section className="panel drivers-panel">
        <div className="panel-heading drivers-heading">
          <div>
            <h3>Staff accounts</h3>
            <p>Anyone marked Active can sign in with their role</p>
          </div>
          <button className="driver-action" onClick={handleDemoReset}>Reset sample staff</button>
        </div>

        <div className="driver-toolbar">
          <div className="search-box driver-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search by name, username or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="chart-select"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label="Filter by role"
          >
            <option value="All">All roles</option>
            {Object.keys(ROLE_LABELS).map((r) => (
              <option key={r} value={r}>{ROLE_LABELS[r]}</option>
            ))}
          </select>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Username</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((m) => (
                <tr key={m.username}>
                  <td>
                    <strong>{m.name}</strong>
                    {isSelf(m) && <span className="pm-you">You</span>}
                  </td>
                  <td>{m.username}</td>
                  <td>{m.email}</td>
                  <td>
                    <select
                      className="chart-select"
                      value={m.role}
                      disabled={isSelf(m)}
                      aria-label={`Role for ${m.name}`}
                      onChange={(e) => changeRole(m, e.target.value)}
                    >
                      {Object.keys(ROLE_LABELS).map((r) => (
                        <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <span className={`status-badge ${m.status === 'approved' ? 'approved' : 'blocked'}`}>
                      {m.status === 'approved' ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td>
                    <button
                      className={`driver-action ${m.status === 'approved' ? 'block-action' : 'approve-action'}`}
                      disabled={isSelf(m)}
                      onClick={() => toggleStatus(m)}
                    >
                      {m.status === 'approved' ? 'Disable' : 'Enable'}
                    </button>
                    <button className="driver-action" onClick={() => handleReset(m)}>
                      Reset password
                    </button>
                  </td>
                </tr>
              ))}

              {visible.length === 0 && (
                <tr><td colSpan="6" className="empty-drivers">No staff found.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="driver-table-footer">
          Showing {visible.length} of {staff.length} staff
        </div>
      </section>

      {/* ACTIVITY LOG */}
      <section className="panel pm-log">
        <div className="panel-heading">
          <div>
            <h3>Recent changes</h3>
            <p>Who changed what, and when</p>
          </div>
        </div>

        {log.length === 0 ? (
          <p className="pm-empty">No changes yet.</p>
        ) : (
          <ul>
            {log.map((entry) => (
              <li key={entry.id}>
                <span>{entry.text}</span>
                <small>{entry.by} · {new Date(entry.at).toLocaleString()}</small>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ADD STAFF */}
      {showAdd && (
        <div className="driver-profile-overlay" onClick={() => setShowAdd(false)}>
          <div className="driver-profile-modal pm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="driver-profile-header">
              <div>
                <h2>Add staff</h2>
                <p>They can sign in straight away with the password you set.</p>
              </div>
              <button className="driver-profile-close" onClick={() => setShowAdd(false)} aria-label="Close">×</button>
            </div>

            <form onSubmit={handleAdd} noValidate>
              <div className="pm-form">
                <div className="pm-field">
                  <label htmlFor="pm-name">Full name</label>
                  <input id="pm-name" className="pm-input" value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
                </div>

                <div className="pm-field">
                  <label htmlFor="pm-username">Username</label>
                  <input id="pm-username" className="pm-input" value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })} />
                </div>

                <div className="pm-field">
                  <label htmlFor="pm-email">Email</label>
                  <input id="pm-email" className="pm-input" type="email" value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </div>

                <div className="pm-field">
                  <label htmlFor="pm-role">Role</label>
                  <select id="pm-role" className="pm-input" value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}>
                    {Object.keys(ROLE_LABELS).map((r) => (
                      <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                    ))}
                  </select>
                </div>

                <div className="pm-field pm-wide">
                  <label htmlFor="pm-password">Temporary password (at least 8 characters)</label>
                  <input id="pm-password" className="pm-input" type="text" value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })} />
                </div>
              </div>

              {formError && <p className="pm-notice error" role="alert">{formError}</p>}

              <div className="driver-profile-footer">
                <button type="button" className="driver-action" onClick={() => setShowAdd(false)}>Cancel</button>
                <button type="submit" className="driver-profile-close-button">Add staff</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

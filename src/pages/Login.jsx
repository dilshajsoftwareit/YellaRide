// src/pages/Login.jsx
import { useEffect, useState } from 'react';
import { Eye, EyeOff, MapPin, ShieldCheck, Headset, UserRound, CarFront, Mail, LockKeyhole, ArrowRight, Check } from 'lucide-react';
import Logo from '../layouts/Logo';
import './login-reference-exact.css';
import {
  authenticate,
  createOtp,
  verifyOtp,
  DEMO_ACCOUNTS,
  DEMO_SHOW_OTP,
  OTP_LENGTH,
  ROLE_LABELS
} from '../config/auth';

// One switch for everything that exists only for demos (sample accounts, on-screen code).
const DEMO = DEMO_SHOW_OTP;

export default function Login({ onLogin }) {
  const [step, setStep] = useState('login'); // 'login' | 'otp'
  const [role, setRole] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false); // off by default: control-room PCs are shared
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // one-time code step
  const [pending, setPending] = useState(null);
  const [demoCode, setDemoCode] = useState('');
  const [otp, setOtp] = useState('');
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (step !== 'otp' || resendIn <= 0) return undefined;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [step, resendIn]);

  function backToLogin() {
    setStep('login');
    setPending(null);
    setPassword('');
    setOtp('');
    setError('');
  }

  // Demo helper: fill the form from a sample account
  function fillDemo(account) {
    setRole(account.role);
    setUsername(account.username);
    setPassword(account.password);
    setShowPassword(false);
    setError('');
  }

  async function handleLogin(e) {
    e.preventDefault();
    setError('');

    if (!role) return setError('Choose your role first.');
    if (!username.trim() || !password) return setError('Enter your username or email, and your password.');

    setBusy(true);
    try {
      const result = await authenticate(username, password, role);
      if (!result.ok) return setError(result.error);

      setDemoCode((await createOtp(result.account)) || '');
      setPending(result.account);
      setOtp('');
      setResendIn(30);
      setStep('otp');
    } finally {
      setBusy(false);
    }
  }

  async function handleOtp(e) {
    e.preventDefault();

    if (otp.length !== OTP_LENGTH) return setError(`Enter the ${OTP_LENGTH}-digit code.`);

    setBusy(true);
    try {
      const result = await verifyOtp(pending.username, otp);
      if (!result.ok) {
        setError(result.error);
        setOtp('');
        return;
      }
      onLogin(pending, remember);
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setDemoCode((await createOtp(pending)) || '');
    setOtp('');
    setError('');
    setResendIn(30);
  }

  const errorProps = error ? { 'aria-invalid': true, 'aria-describedby': 'login-error' } : {};

  return (
    <div className="login-page">
      <section className="login-hero">
        <div className="login-brand">
          <Logo size={46} />
          <div className="login-brand-copy"><strong>Yella<span>Ride</span></strong><small>Mobility Operations Platform</small></div>
        </div>

        <div>
          <h1>Run every ride from <span>one place.</span></h1>
          <p>A secure web dashboard for your admin, operations and support teams.</p>

          <ul className="login-features">
            <li><MapPin size={18} /> Track rides and ETAs on a live map</li>
            <li><ShieldCheck size={18} /> Only approved staff can sign in</li>
            <li><Headset size={18} /> Resolve passenger complaints faster</li>
          </ul>
        </div>

        <div className="login-scene" aria-hidden="true" />
      </section>

      <section className="login-panel">
        <div className="login-card">

          {/* Brand bar for phones, where the left panel is hidden */}
          <div className="login-mobile-brand">
            <Logo size={34} />
            <strong>YellaRide</strong>
          </div>

          {/* ===== Step 2: one-time code ===== */}
          {step === 'otp' && pending && (
            <form onSubmit={handleOtp} noValidate>
              <h2>Verify it&apos;s you</h2>
              <p className="login-sub">
                Enter the {OTP_LENGTH}-digit code for {pending.name} ({ROLE_LABELS[pending.role]}).
                It expires in 5 minutes.
              </p>

              {DEMO && demoCode && (
                <div className="otp-demo">
                  Demo mode: no email is sent. Your code is <strong>{demoCode}</strong>
                </div>
              )}

              <input
                className={`otp-input ${error ? 'invalid' : ''}`}
                inputMode="numeric"
                autoComplete="one-time-code"
                aria-label="One-time code"
                placeholder={'•'.repeat(OTP_LENGTH)}
                value={otp}
                autoFocus
                {...errorProps}
                onChange={(e) => {
                  setOtp(e.target.value.replace(/\D/g, '').slice(0, OTP_LENGTH));
                  setError('');
                }}
              />
              {error && <p id="login-error" className="field-error" role="alert">{error}</p>}

              <button type="submit" className="login-submit" style={{ marginTop: 18 }} disabled={busy}>
                {busy ? 'Checking...' : 'Verify and continue'}
              </button>

              <div className="otp-actions">
                <button type="button" className="link-btn" disabled={resendIn > 0} onClick={resend}>
                  {resendIn > 0 ? `Resend code in ${resendIn}s` : 'Resend code'}
                </button>
                <button type="button" className="link-btn" onClick={backToLogin}>
                  Use a different account
                </button>
              </div>
            </form>
          )}

          {/* ===== Step 1: role + username + password ===== */}
          {step === 'login' && (
            <>
              <h2>Welcome back <span aria-hidden="true">👋</span></h2>
              <p className="login-sub">Choose your role, then sign in to YellaRide.</p>

              <form onSubmit={handleLogin} noValidate>
                <div className="login-field">
                  <span id="role-label" className="login-label">Sign in as</span>
                  <div className="role-pick" role="radiogroup" aria-labelledby="role-label">
                    {Object.keys(ROLE_LABELS).map((r) => (
                      <button
                        key={r}
                        type="button"
                        role="radio"
                        aria-checked={role === r}
                        className={role === r ? 'active' : ''}
                        onClick={() => { setRole(r); setError(''); }}
                      >
                        {ROLE_LABELS[r].toLowerCase().includes('admin') ? <UserRound size={30} /> : ROLE_LABELS[r].toLowerCase().includes('operation') ? <CarFront size={30} /> : <Headset size={30} />}
                        <span>{ROLE_LABELS[r]}</span>
                        {role === r && <span className="role-selected"><Check size={15} strokeWidth={3} /></span>}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="login-field">
                  <label htmlFor="login-username">Username or email</label>
                  <div className="login-icon-input"><Mail size={20} aria-hidden="true" /><input
                    id="login-username"
                    className="login-input"
                    value={username}
                    onChange={(e) => { setUsername(e.target.value); setError(''); }}
                    autoComplete="username"
                    autoFocus
                    placeholder="Enter your email or username"
                    {...errorProps}
                  /></div>
                </div>

                <div className="login-field">
                  <label htmlFor="login-password">Password</label>
                  <div className="login-input-wrap">
                    <LockKeyhole className="login-password-lock" size={20} aria-hidden="true" />
                    <input
                      id="login-password"
                      className="login-input"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => { setPassword(e.target.value); setError(''); }}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      {...errorProps}
                    />
                    <button
                      type="button"
                      className="login-eye"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword((v) => !v)}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <label className="login-remember">
                  <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                  Keep me signed in on this device
                </label>

                {error && <p id="login-error" className="login-error" role="alert">{error}</p>}

                <button type="submit" className="login-submit" disabled={busy}>
                  {busy ? 'Checking...' : <>Continue <ArrowRight size={21} /></>}
                </button>
              </form>

              <p className="login-switch">
                Forgot your password, or need access? <u>Ask your admin.</u>
              </p>

              {/* Demo only. Hidden automatically when DEMO_SHOW_OTP is false. */}
              {DEMO && (
                <details className="login-demo">
                  <summary>Sample accounts (demo)</summary>
                  <ul>
                    {DEMO_ACCOUNTS.map((u) => (
                      <li key={u.username}>
                        <span>
                          {ROLE_LABELS[u.role]}: <strong>{u.username}</strong>
                          {u.status !== 'approved' ? ' (disabled)' : ''}
                        </span>
                        <button type="button" className="demo-fill" onClick={() => fillDemo(u)}>
                          Fill
                        </button>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}

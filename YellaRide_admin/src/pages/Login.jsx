import { useEffect, useRef, useState } from "react";
import {
  UserRound,
  CarFront,
  Headset,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  MapPin,
  ShieldCheck,
  KeyRound,
  RefreshCw,
} from "lucide-react";

import loginScene from "../assets/login-mobility-scene.png";
import { authApi, isLiveApiEnabled, setAuthToken } from "../services/api";
import "./Login.css";

const roles = [
  { id: "ADMIN", label: "Admin", icon: UserRound, phoneHint: "+91 ••••••1001" },
  {
    id: "OPERATIONS_MANAGER",
    label: "Operations Manager",
    icon: CarFront,
    phoneHint: "+91 ••••••2048",
  },
  {
    id: "SUPPORT_AGENT",
    label: "Support Agent",
    icon: Headset,
    phoneHint: "+91 ••••••3092",
  },
];

// BACKEND: Replace with POST /api/auth/login (returns pending OTP challenge bound to user role)
const demoAccounts = [
  { role: "ADMIN", username: "admin", password: "YellaAdmin#26", name: "Admin User" },
  {
    role: "OPERATIONS_MANAGER",
    username: "operations",
    password: "YellaOps#26",
    name: "Operations Manager",
  },
  {
    role: "SUPPORT_AGENT",
    username: "support",
    password: "YellaSupp#26",
    name: "Support Agent",
  },
];

const DEMO_OTP = "123456";

export default function Login({ onLogin }) {
  const [step, setStep] = useState("credentials"); // 'credentials' | 'otp'
  const [role, setRole] = useState("ADMIN");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(false);
  const [pendingAccount, setPendingAccount] = useState(null);
  const [challengeId, setChallengeId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // OTP state
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const [activeOtpCode, setActiveOtpCode] = useState(DEMO_OTP);
  const [resendTimer, setResendTimer] = useState(30);
  const [otpNotice, setOtpNotice] = useState("");
  const [error, setError] = useState("");
  const otpRefs = useRef([]);

  useEffect(() => {
    if (step !== "otp" || resendTimer <= 0) return undefined;
    const id = window.setInterval(() => {
      setResendTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [step, resendTimer]);

  const fillAccount = (account) => {
    setRole(account.role);
    setUsername(account.username);
    setPassword(account.password);
    setError("");
  };

  const handleCredentialsSubmit = async (event) => {
    event.preventDefault();

    if (!username.trim() || !password) {
      setError("Please enter your assigned username and password.");
      return;
    }

    if (isLiveApiEnabled()) {
      setSubmitting(true);
      setError("");
      try {
        const res = await authApi.login({
          role,
          identifier: username.trim(),
          password,
        });
        setChallengeId(res?.challengeId || "");
        setPendingAccount({
          username: username.trim(),
          name: res?.name || roles.find((r) => r.id === role)?.label || "Staff User",
          role: res?.role || role,
        });
        setOtpDigits(["", "", "", "", "", ""]);
        setResendTimer(30);
        setOtpNotice(
          res?.message ||
            "A 6-digit verification code has been sent to your registered staff device."
        );
        setStep("otp");
        window.setTimeout(() => otpRefs.current[0]?.focus(), 40);
      } catch (err) {
        setError(err?.message || "Invalid username or password for the selected role.");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Demo mode fallback: strict role-bound credential verification
    const account = demoAccounts.find(
      (item) =>
        item.role === role &&
        item.username === username.trim() &&
        item.password === password
    );

    if (!account) {
      const wrongRoleAccount = demoAccounts.find(
        (item) =>
          item.username === username.trim() && item.password === password
      );
      if (wrongRoleAccount) {
        const expectedRole =
          roles.find((r) => r.id === wrongRoleAccount.role)?.label ||
          wrongRoleAccount.role;
        setError(
          `Access denied for this role. This account is assigned to ${expectedRole}.`
        );
      } else {
        setError("Invalid username or password for the selected role.");
      }
      return;
    }

    setError("");
    setPendingAccount(account);
    setOtpDigits(["", "", "", "", "", ""]);
    setActiveOtpCode(DEMO_OTP);
    setResendTimer(30);
    setOtpNotice("A 6-digit verification code has been sent to your registered staff device.");
    setStep("otp");
    window.setTimeout(() => otpRefs.current[0]?.focus(), 40);
  };

  const handleOtpChange = (index, rawValue) => {
    const clean = rawValue.replace(/\D/g, "");
    if (!clean) {
      setOtpDigits((prev) => {
        const next = [...prev];
        next[index] = "";
        return next;
      });
      setError("");
      return;
    }

    // Support pasting full 6-digit OTP
    if (clean.length > 1) {
      const sliced = clean.slice(0, 6).split("");
      const next = ["", "", "", "", "", ""];
      sliced.forEach((digit, idx) => {
        next[idx] = digit;
      });
      setOtpDigits(next);
      setError("");
      const focusIndex = Math.min(5, sliced.length);
      otpRefs.current[focusIndex]?.focus();
      return;
    }

    setOtpDigits((prev) => {
      const next = [...prev];
      next[index] = clean;
      return next;
    });
    setError("");
    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index, event) => {
    if (event.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleResendOtp = async () => {
    if (resendTimer > 0 || submitting) return;
    if (isLiveApiEnabled()) {
      setSubmitting(true);
      try {
        await authApi.resendOtp({ challengeId });
        setOtpDigits(["", "", "", "", "", ""]);
        setResendTimer(30);
        setError("");
        setOtpNotice("A fresh 6-digit OTP has been sent to your registered device.");
        otpRefs.current[0]?.focus();
      } catch (err) {
        setError(err?.message || "Could not resend OTP right now.");
      } finally {
        setSubmitting(false);
      }
      return;
    }
    setActiveOtpCode(DEMO_OTP);
    setOtpDigits(["", "", "", "", "", ""]);
    setResendTimer(30);
    setError("");
    setOtpNotice("A fresh 6-digit OTP has been sent to your registered device.");
    otpRefs.current[0]?.focus();
  };

  const handleVerifyOtp = async (event) => {
    event.preventDefault();
    const entered = otpDigits.join("");
    if (entered.length < 6) {
      setError("Please enter all 6 digits of your OTP verification code.");
      return;
    }

    if (isLiveApiEnabled()) {
      setSubmitting(true);
      setError("");
      try {
        const res = await authApi.verifyOtp({
          challengeId,
          otp: entered,
          keepSignedIn,
        });
        if (res?.token) {
          setAuthToken(res.token, keepSignedIn);
        }
        const userObj = res?.user || pendingAccount;
        onLogin({
          id: userObj?.id,
          username: userObj?.username || pendingAccount.username,
          name: userObj?.name || pendingAccount.name,
          role: userObj?.role || pendingAccount.role,
          keepSignedIn,
        });
      } catch (err) {
        setError(err?.message || "Incorrect or expired OTP code. Please try again.");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (entered !== activeOtpCode) {
      setError("Incorrect OTP code. Please check your code and try again.");
      return;
    }

    setError("");
    onLogin({
      username: pendingAccount.username,
      name: pendingAccount.name,
      role: pendingAccount.role,
      keepSignedIn,
    });
  };

  const selectedRoleInfo = roles.find((r) => r.id === role) || roles[0];

  return (
    <main className="login-page">
      <section className="login-brand-panel">
        <div className="login-brand">
          <div className="login-logo">Y</div>
          <div>
            <h1>
              Yella<span>Ride</span>
            </h1>
            <p>Mobility Operations Platform</p>
          </div>
        </div>

        <div className="login-brand-content">
          <h2>
            Run every ride from
            <span> one place.</span>
          </h2>

          <p>
            A secure web dashboard for your admin, operations and support teams
            with role-based access and 2-step OTP verification.
          </p>

          <div className="login-features">
            <div>
              <MapPin size={19} />
              <span>Track rides and ETAs on a live map</span>
            </div>

            <div>
              <ShieldCheck size={19} />
              <span>Role-locked credentials with 6-digit OTP sign-in</span>
            </div>

            <div>
              <Headset size={19} />
              <span>Resolve passenger &amp; driver complaints faster</span>
            </div>
          </div>
        </div>

        <div className="login-illustration">
          <img
            src={loginScene}
            alt="YellaRide mobility operations preview"
          />
        </div>
      </section>

      <section className="login-form-panel">
        <div className="login-card">
          {step === "credentials" ? (
            <>
              <header className="login-card-header">
                <h2>Welcome back</h2>
                <p>Select your assigned role and sign in with your staff credentials.</p>
              </header>

              <form onSubmit={handleCredentialsSubmit} autoComplete="off">
                <label className="login-field-label">Sign in as</label>

                <div className="login-role-grid">
                  {roles.map((item) => {
                    const Icon = item.icon;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`login-role ${
                          role === item.id ? "is-selected" : ""
                        }`}
                        aria-pressed={role === item.id}
                        onClick={() => {
                          setRole(item.id);
                          setError("");
                        }}
                      >
                        <Icon size={22} />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                <label className="login-field-label" htmlFor="login-username">
                  Username or email
                </label>

                <div className="login-input-wrap">
                  <Mail size={18} />
                  <input
                    id="login-username"
                    type="text"
                    autoComplete="off"
                    placeholder="Enter your staff username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                  />
                </div>

                <label className="login-field-label" htmlFor="login-password">
                  Password
                </label>

                <div className="login-input-wrap">
                  <LockKeyhole size={18} />
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />

                  <button
                    type="button"
                    className="login-eye-button"
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>

                <label className="login-remember">
                  <input
                    type="checkbox"
                    checked={keepSignedIn}
                    onChange={(e) => setKeepSignedIn(e.target.checked)}
                  />
                  <span>Keep me signed in on this device</span>
                </label>

                {error && (
                  <p className="login-error" role="alert">
                    {error}
                  </p>
                )}

                <button className="login-submit" type="submit">
                  Continue to OTP Verification <ArrowRight size={18} />
                </button>
              </form>

              <p className="login-help">
                Forgot your password, or need role access?
                <span> Contact your Admin.</span>
              </p>

              <details className="login-demo">
                <summary>Sample staff accounts (demo)</summary>

                {demoAccounts.map((account) => (
                  <div className="login-demo-row" key={account.username}>
                    <span>
                      {roles.find((r) => r.id === account.role)?.label}:
                      <strong> {account.username}</strong> / {account.password}
                    </span>

                    <button
                      type="button"
                      onClick={() => fillAccount(account)}
                    >
                      Fill
                    </button>
                  </div>
                ))}
              </details>
            </>
          ) : (
            <div className="login-otp-step">
              <button
                type="button"
                className="login-back-link"
                onClick={() => {
                  setStep("credentials");
                  setError("");
                  setOtpNotice("");
                }}
              >
                <ArrowLeft size={16} /> Back to credentials
              </button>

              <header className="login-card-header">
                <div className="login-otp-badge">
                  <KeyRound size={22} />
                </div>
                <h2>Verify OTP Code</h2>
                <p>
                  Signing in as <strong>{selectedRoleInfo.label}</strong> (
                  <strong>{pendingAccount?.username}</strong>). Enter the
                  6-digit code sent to{" "}
                  <strong>{selectedRoleInfo.phoneHint}</strong>.
                </p>
              </header>

              {otpNotice && (
                <div className="login-otp-notice" role="status">
                  {otpNotice}
                </div>
              )}

              <form onSubmit={handleVerifyOtp}>
                <label className="login-field-label">
                  6-Digit Verification Code
                </label>

                <div className="login-otp-inputs">
                  {otpDigits.map((digit, index) => (
                    <input
                      key={index}
                      ref={(el) => {
                        otpRefs.current[index] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      aria-label={`OTP digit ${index + 1}`}
                      value={digit}
                      onChange={(e) => handleOtpChange(index, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(index, e)}
                    />
                  ))}
                </div>

                {error && (
                  <p className="login-error" role="alert">
                    {error}
                  </p>
                )}

                <button className="login-submit" type="submit">
                  Verify &amp; Sign In <ShieldCheck size={18} />
                </button>

                <div className="login-otp-footer">
                  <button
                    type="button"
                    className="login-resend-btn"
                    disabled={resendTimer > 0}
                    onClick={handleResendOtp}
                  >
                    <RefreshCw size={14} />
                    {resendTimer > 0
                      ? `Resend OTP in ${resendTimer}s`
                      : "Resend OTP"}
                  </button>
                </div>
              </form>

              <div className="login-otp-demo-box">
                <span>
                  Demo OTP Code: <strong>{activeOtpCode}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setOtpDigits(activeOtpCode.split(""));
                    setError("");
                  }}
                >
                  Auto-Fill OTP
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

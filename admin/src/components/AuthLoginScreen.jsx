import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, Eye, EyeOff, Moon, Sun } from "lucide-react";
import { validateEmail, validatePassword, validateOnlineForAction } from "../validation.js";

export default function AuthLoginScreen({ authState, branding, theme = "light", onToggleTheme, onSignIn }) {
  const isDark = theme === "dark";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({ email: "", password: "" });
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const failedRef = useRef(0);
  const cooldownRef = useRef(0);
  const emailRef = useRef(null);
  const pwRef = useRef(null);

  const logoSrc = branding?.logoDataUrl || "./logo-dprd-brebes.svg";

  useEffect(() => {
    if (authState === "unauthenticated") {
      setPassword("");
      setFormError("");
      setFieldErrors({ email: "", password: "" });
      const t = setTimeout(() => emailRef.current?.focus(), 40);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [authState]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const nowMs = Date.now();
    if (nowMs < cooldownRef.current) {
      const secs = Math.ceil((cooldownRef.current - nowMs) / 1000);
      setFormError(`Terlalu banyak percobaan gagal. Tunggu ${secs} detik sebelum mencoba lagi.`);
      return;
    }
    const offlineErr = validateOnlineForAction("masuk ke panel admin");
    if (offlineErr) {
      setFormError(offlineErr);
      return;
    }

    const trimmedEmail = email.trim();
    const emailErr = validateEmail(trimmedEmail);
    const pwErr = validatePassword(password);
    setFieldErrors({ email: emailErr || "", password: pwErr || "" });
    setFormError("");

    if (emailErr) {
      emailRef.current?.focus();
      return;
    }
    if (pwErr) {
      pwRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const res = await onSignIn(trimmedEmail, password);
      if (!res?.ok) {
        failedRef.current += 1;
        if (failedRef.current >= 5) {
          cooldownRef.current = Date.now() + 15000;
          failedRef.current = 0;
        }
        setFormError(res?.error || "Email atau kata sandi salah.");
        pwRef.current?.select();
      } else {
        failedRef.current = 0;
        cooldownRef.current = 0;
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      id="auth-login-screen"
      className="fixed inset-0 z-50 min-h-[100dvh] bg-gradient-to-br from-[#EEF3FA] via-[#F4F6FA] to-[#E9EFF8] dark:from-[#070C18] dark:via-[#0B1120] dark:to-[#0F1B33] flex items-center justify-center p-4 overflow-y-auto overscroll-contain transition-colors"
    >
      {onToggleTheme && (
        <button
          id="auth-theme-toggle"
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? "Aktifkan Mode Terang" : "Aktifkan Mode Gelap"}
          className="fixed top-4 right-4 inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#D4DFEE] dark:border-[#243656] bg-white/95 dark:bg-[#111B2E]/95 text-xs font-semibold text-[#0F2942] dark:text-slate-100 hover:bg-[#EEF4FC] dark:hover:bg-[#1A2942] transition-colors shadow-control"
        >
          {isDark ? <Sun className="w-4 h-4 text-[#E5BE67]" /> : <Moon className="w-4 h-4 text-[#0F2942]" />}
          <span>{isDark ? "Terang" : "Gelap"}</span>
        </button>
      )}
      <div className="w-full max-w-sm bg-white dark:bg-[#111B2E] rounded-2xl border border-[#D4DFEE] dark:border-[#243656] shadow-[0_24px_56px_-24px_rgba(15,41,66,0.28)] dark:shadow-[0_28px_64px_-20px_rgba(0,0,0,0.75)] overflow-hidden">
        <div className="h-[3px] bg-gradient-to-r from-[#0F2942] via-[#C49A45] to-[#B91C1C]" aria-hidden="true" />
        <div className="px-6 pt-6 pb-4 border-b border-[#E5ECF5] dark:border-[#20304D] bg-gradient-to-b from-[#F8FAFD] to-white dark:from-[#152238] dark:to-[#111B2E] flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-white dark:bg-[#0D1629] border border-[#D4DFEE] dark:border-[#2A3F63] p-1 flex items-center justify-center shrink-0 shadow-sm">
            <img src={logoSrc} alt={`Logo ${branding?.orgName || "DPRD Kabupaten Brebes"}`} className="w-full h-full object-contain" />
          </div>
          <div className="min-w-0">
            <h1 id="auth-lock-heading" className="text-base font-bold text-[#0F2942] dark:text-slate-50 truncate">
              {branding?.orgName || "DPRD Kabupaten Brebes"}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">Panel Admin Sekretariat</p>
          </div>
        </div>

        {authState === "checking" ? (
          <div id="auth-checking-box" className="p-6 text-center">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Memeriksa sesi login...</p>
          </div>
        ) : (
          <form id="auth-login-form" className="p-6 space-y-4" noValidate onSubmit={handleSubmit}>
            <div data-field-group>
              <label htmlFor="auth-email-input" className="field-label">Email</label>
              <input
                ref={emailRef}
                id="auth-email-input"
                name="email"
                type="email"
                autoComplete="username"
                aria-invalid={Boolean(fieldErrors.email)}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: "" }));
                }}
                className={`field-input ${fieldErrors.email ? "is-invalid field-invalid" : ""}`}
                placeholder="nama@instansi.go.id"
              />
              {fieldErrors.email && <p className="field-error field-error-msg" role="alert">{fieldErrors.email}</p>}
            </div>

            <div data-field-group>
              <label htmlFor="auth-password-input" className="field-label">Kata Sandi</label>
              <div className="relative">
                <input
                  ref={pwRef}
                  id="auth-password-input"
                  name="password"
                  type={showPw ? "text" : "password"}
                  autoComplete="current-password"
                  aria-invalid={Boolean(fieldErrors.password)}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: "" }));
                  }}
                  className={`field-input pr-10 ${fieldErrors.password ? "is-invalid field-invalid" : ""}`}
                  placeholder="Masukkan kata sandi"
                />
                <button
                  id="auth-toggle-pw"
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded text-slate-500 dark:text-slate-400 hover:text-[#0F2942] dark:hover:text-white"
                  aria-label={showPw ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  title="Tampilkan atau sembunyikan kata sandi"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {fieldErrors.password && <p className="field-error field-error-msg" role="alert">{fieldErrors.password}</p>}
            </div>

            {formError && (
              <div
                id="auth-login-error"
                className="rounded-lg border border-red-300 dark:border-red-500/45 bg-red-50 dark:bg-red-950/55 px-3 py-2.5 text-xs font-medium text-red-800 dark:text-red-200 flex items-start gap-2"
                role="alert"
              >
                <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <button id="auth-login-submit" type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
              {submitting ? "Memverifikasi..." : "Masuk ke Panel Admin"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

import React, { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, Landmark, Moon, Sun } from "lucide-react";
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
      className="fixed inset-0 z-50 min-h-[100dvh] bg-zinc-50 dark:bg-zinc-950 flex items-center justify-center p-4 overflow-y-auto overscroll-contain transition-colors"
    >
      {onToggleTheme && (
        <button
          id="auth-theme-toggle"
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? "Aktifkan Mode Terang" : "Aktifkan Mode Gelap"}
          className="fixed top-4 right-4 inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shadow-control"
        >
          {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          <span>{isDark ? "Terang" : "Gelap"}</span>
        </button>
      )}
      <div className="w-full max-w-sm bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-modal overflow-hidden">
        <div className="px-6 pt-6 pb-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 flex items-center justify-center shrink-0 overflow-hidden">
            {branding?.logoDataUrl ? (
              <img src={branding.logoDataUrl} alt={`Logo ${branding.orgName || "DPRD"}`} className="w-full h-full object-contain p-1 bg-white" />
            ) : (
              <Landmark className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0">
            <h1 id="auth-lock-heading" className="text-base font-semibold text-zinc-950 dark:text-zinc-50 truncate">
              {branding?.orgName || "Humas DPRD"}
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Panel Admin Sekretariat</p>
          </div>
        </div>

        {authState === "checking" ? (
          <div id="auth-checking-box" className="p-6 text-center">
            <p className="text-xs font-medium text-zinc-500">Memeriksa sesi login...</p>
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
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: "" }));
                }}
                className={`field-input ${fieldErrors.email ? "field-invalid" : ""}`}
                placeholder="nama@instansi.go.id"
              />
              {fieldErrors.email && <p className="field-error-msg">{fieldErrors.email}</p>}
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
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: "" }));
                  }}
                  className={`field-input pr-10 ${fieldErrors.password ? "field-invalid" : ""}`}
                  placeholder="Masukkan kata sandi"
                />
                <button
                  id="auth-toggle-pw"
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded text-zinc-500 hover:text-zinc-900"
                  aria-label={showPw ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  title="Tampilkan atau sembunyikan kata sandi"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {fieldErrors.password && <p className="field-error-msg">{fieldErrors.password}</p>}
            </div>

            {formError && (
              <div id="auth-login-error" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700" role="alert">
                {formError}
              </div>
            )}

            <button id="auth-login-submit" type="submit" disabled={submitting} className="btn-primary w-full">
              {submitting ? "Memverifikasi..." : "Masuk"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

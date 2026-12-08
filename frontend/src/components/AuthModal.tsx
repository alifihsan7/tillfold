"use client";

import React, { useState, useEffect, useRef } from "react";
import { useLatest } from "@/lib/useLatest";
import { LogIn, UserPlus, AlertCircle, KeyRound, AtSign, User, Mail } from "@/components/icons";
import { Button, SegmentedControl } from "./ui/controls";
import { CustomModal } from "./ui/CustomModal";
import { apiErrorMessage, getAuthToken, setAuthToken, setStoredUser, UserProfile } from "@/lib/api";

interface AuthModalProps {
  isOpen: boolean;
  notice?: string | null;
  onClose: () => void;
  onSuccess: (user: UserProfile, isNewUser: boolean) => void;
}

export function AuthModal({ isOpen, onClose, onSuccess, notice }: AuthModalProps) {
  const attemptRef = useRef(0);
  useEffect(() => { attemptRef.current += 1; return () => { attemptRef.current += 1; }; }, [isOpen]);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [googleLinkCredential, setGoogleLinkCredential] = useState<string | null>(null);
  const [googleLinkPassword, setGoogleLinkPassword] = useState("");
  useEffect(() => {
    setGoogleLinkCredential(null);
    setGoogleLinkPassword("");
  }, [isOpen, mode]);

  const [googleConfig, setGoogleConfig] = useState<{ client_id: string | null; is_configured: boolean }>({
    client_id: null,
    is_configured: false,
  });

  const [loginId, setLoginId] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  const [regFullName, setRegFullName] = useState("");
  const [regUsername, setRegUsername] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    fetch("/api/v1/auth/google/config")
      .then((r) => r.json())
      .then((data) => {
        if (data && typeof data.is_configured === "boolean") {
          setGoogleConfig(data);
        }
      })
      .catch(() => {});
  }, [isOpen]);

  const handleGoogleCredential = async (credential: string, currentPassword?: string) => {
    const attempt = ++attemptRef.current;
    const startingSession = getAuthToken();
    setGoogleLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential, current_password: currentPassword || undefined }),
      });

      let data: Record<string, unknown> | null = null;
      try {
        data = await res.json();
      } catch {
        // non-JSON fallback
      }

      if (attempt !== attemptRef.current || getAuthToken() !== startingSession) return;
      const detail = data?.detail;
      if (res.status === 409 && detail && typeof detail === "object" && "code" in detail && detail.code === "google_link_required") {
        setGoogleLinkCredential(credential);
        setGoogleLinkPassword("");
        return;
      }
      if (!res.ok || !data) throw new Error(apiErrorMessage(data, `Gagal masuk dengan Google (Status: ${res.status})`));
      setGoogleLinkCredential(null);
      setGoogleLinkPassword("");

      if (attempt !== attemptRef.current || getAuthToken() !== startingSession) return;
      const authData = data as { access_token: string; user: UserProfile };
      setAuthToken(authData.access_token);
      setStoredUser(authData.user);
      onSuccess(authData.user, !authData.user.is_onboarded);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan saat masuk dengan Google");
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleGoogleCredentialRef = useLatest(handleGoogleCredential);
  useEffect(() => {
    if (!isOpen || !googleConfig.client_id) return;

    const initGsi = () => {
      // @ts-expect-error google GIS global
      if (typeof window !== "undefined" && window.google?.accounts?.id) {
        try {
          // @ts-expect-error google GIS global
          window.google.accounts.id.initialize({
            client_id: googleConfig.client_id,
            callback: (res: { credential?: string }) => {
              if (res.credential) {
                handleGoogleCredentialRef.current(res.credential);
              }
            },
          });
          const btn = document.getElementById("google-gsi-render-area");
          if (btn && btn.childElementCount === 0) {
            // @ts-expect-error google GIS global
            window.google.accounts.id.renderButton(btn, {
              type: "standard",
              shape: "pill",
              theme: "filled_black",
              text: "continue_with",
              size: "large",
              logo_alignment: "left",
              locale: "id",
              // GIS accepts 200–400 px; match the form width so phones don't clip the logo.
              width: Math.round(Math.min(400, Math.max(200, btn.clientWidth))),
            });
          }
        } catch {
          // GSI init failed silently
        }
      }
    };

    const timer = setTimeout(initGsi, 50);

    if (typeof window !== "undefined" && !document.getElementById("gsi-client-script")) {
      const script = document.createElement("script");
      script.id = "gsi-client-script";
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = () => {
        setTimeout(initGsi, 50);
      };
      document.body.appendChild(script);
    }

    return () => clearTimeout(timer);
  }, [isOpen, googleConfig.client_id, handleGoogleCredentialRef]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!loginId.trim() || !loginPassword) {
      setError("Isi username/email dan password.");
      return;
    }

    const attempt = ++attemptRef.current;
    const startingSession = getAuthToken();
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username_or_email: loginId.trim(),
          password: loginPassword,
        }),
      });

      let data: Record<string, unknown> | null = null;
      try {
        data = await res.json();
      } catch {
        // non-JSON response fallback
      }
      if (!res.ok || !data) {
        throw new Error(apiErrorMessage(data, `Gagal masuk (Status: ${res.status}). Periksa username dan password.`));
      }

      if (attempt !== attemptRef.current || getAuthToken() !== startingSession) return;
      const authData = data as { access_token: string; user: UserProfile };
      setAuthToken(authData.access_token);
      setStoredUser(authData.user);
      onSuccess(authData.user, false);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan saat masuk");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!regFullName.trim() || !regUsername.trim() || !regPassword) {
      setError("Nama lengkap, username, dan password wajib diisi");
      return;
    }

    if (regPassword.length < 8) {
      setError("Password minimal 8 karakter");
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setError("Konfirmasi password tidak cocok");
      return;
    }

    const attempt = ++attemptRef.current;
    const startingSession = getAuthToken();
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: regFullName.trim(),
          username: regUsername.trim().toLowerCase(),
          email: regEmail.trim() || null,
          password: regPassword,
        }),
      });

      let data: Record<string, unknown> | null = null;
      try {
        data = await res.json();
      } catch {
        // non-JSON response fallback
      }
      if (!res.ok || !data) {
        throw new Error(apiErrorMessage(data, `Gagal mendaftar akun baru (Status: ${res.status}).`));
      }

      if (attempt !== attemptRef.current || getAuthToken() !== startingSession) return;
      const authData = data as { access_token: string; user: UserProfile };
      setAuthToken(authData.access_token);
      setStoredUser(authData.user);
      onSuccess(authData.user, true); // Opens the onboarding wizard.
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan saat mendaftar");
    } finally {
      setLoading(false);
    }
  };

  return (
    <CustomModal
      isOpen={isOpen}
      onClose={onClose}
      title={mode === "login" ? "Masuk ke Tillfold" : "Daftar akun Tillfold"}
      subtitle={mode === "login" ? "Masuk untuk membuka catatan keuanganmu." : "Buat akun untuk mulai mencatat keuanganmu."}
      maxWidth="form"
    >
      <div className="space-y-4">
        {notice && <p role="status" className="luma-inset p-3 rounded-xl text-sm text-luma-secondary">{notice}</p>}
        <SegmentedControl fill label="Akun Tillfold" value={mode} options={[
          { value: "login", label: "Masuk", icon: <LogIn /> },
          { value: "register", label: "Daftar baru", icon: <UserPlus /> },
        ]} onChange={(nextMode) => {
          attemptRef.current += 1;
          setMode(nextMode);
          setError(null);
        }} />

        {googleConfig.is_configured && (
          <div className="space-y-2">
            <div className="w-full flex justify-center h-[44px] min-h-[44px] overflow-hidden">
              <div id="google-gsi-render-area" className="w-full flex justify-center min-h-[44px]" />
            </div>
            {googleLoading && (
              <div role="status" className="text-center text-xs text-luma-smoke flex items-center justify-center gap-2">
                <span className="w-3 h-3 border-2 border-luma-smokeline border-t-luma-ivory rounded-full animate-spin" aria-hidden="true" />
                Mengotentikasi akun Google…
              </div>
            )}
            <div className="flex items-center gap-3 pt-1">
              <div className="h-px bg-white/[0.08] flex-1" />
              <span className="text-xs text-luma-smoke font-semibold">
                atau dengan username & password
              </span>
              <div className="h-px bg-white/[0.08] flex-1" />
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-luma-coral/10 border border-luma-coral/25 text-luma-coral text-xs leading-relaxed animate-fadeIn">
            <AlertCircle className="w-4 h-4 shrink-0 text-luma-coral mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {googleLinkCredential ? (
          <form className="space-y-4" onSubmit={(event) => {
            event.preventDefault();
            if (!googleLoading) void handleGoogleCredential(googleLinkCredential, googleLinkPassword);
          }}>
            <p className="text-sm text-luma-secondary">Email ini sudah memiliki akun Tillfold. Masukkan kata sandi akun tersebut untuk menautkan Google dengan aman.</p>
            <div className="space-y-2">
              <label htmlFor="auth-google-link-password" className="text-sm font-medium">Kata sandi akun Tillfold</label>
              <input id="auth-google-link-password" type="password" autoComplete="current-password" required
                value={googleLinkPassword} onChange={(event) => setGoogleLinkPassword(event.target.value)}
                disabled={googleLoading} className="w-full rounded-2xl border border-luma-smokeline bg-luma-surface px-4 py-3 text-base" />
            </div>
            <Button variant="primary" type="submit" className="w-full" disabled={googleLoading || !googleLinkPassword}>
              {googleLoading ? "Memeriksa…" : "Verifikasi dan tautkan Google"}
            </Button>
            <Button variant="secondary" className="w-full" disabled={googleLoading} onClick={() => {
              setGoogleLinkCredential(null); setGoogleLinkPassword(""); setError(null);
            }}>Batalkan penautan</Button>
          </form>
        ) : mode === "login" ? (
          <form key="login-form" onSubmit={handleLogin} className="grid gap-4 md:grid-cols-2 animate-fadeIn duration-150">
            <div>
              <label htmlFor="auth-login-id" className="block text-xs font-medium text-luma-secondary mb-1.5">
                Username atau email
              </label>
              <div className="relative">
                <AtSign className="w-4 h-4 text-luma-smoke absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-login-id"
                  type="text"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  placeholder="username atau email@domain.com"
                  className="w-full bg-luma-surface border border-luma-smokeline text-luma-ivory placeholder-luma-smoke rounded-2xl pl-10 pr-4 py-2.5 text-xs focus:outline-none transition"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-login-password" className="block text-xs font-medium text-luma-secondary mb-1.5">
                Password
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-luma-smoke absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-login-password"
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-luma-surface border border-luma-smokeline text-luma-ivory placeholder-luma-smoke rounded-2xl pl-10 pr-4 py-2.5 text-xs focus:outline-none transition"
                  required
                />
              </div>
            </div>

            <div className="md:col-span-2 pt-2">
              <Button variant="primary"
                type="submit"
                disabled={loading} className="w-full"
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <span className="w-3.5 h-3.5 border-2 border-slate-950/20 border-t-slate-950 rounded-full animate-spin" />
                    Memverifikasi...
                  </span>
                ) : (
                  <>
                    <LogIn className="w-4 h-4" />
                    Masuk
                  </>
                )}
              </Button>
            </div>
          </form>
        ) : (
          <form key="register-form" onSubmit={handleRegister} className="grid gap-4 md:grid-cols-2 animate-fadeIn duration-150">
            <div>
              <label htmlFor="auth-register-name" className="block text-xs font-medium text-luma-secondary mb-1">
                Nama lengkap
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-luma-smoke absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-register-name"
                  maxLength={100}
                  type="text"
                  value={regFullName}
                  onChange={(e) => setRegFullName(e.target.value)}
                  placeholder="Nama lengkap"
                  className="w-full bg-luma-surface border border-luma-smokeline text-luma-ivory placeholder-luma-smoke rounded-2xl pl-10 pr-4 py-2.5 text-xs focus:outline-none transition"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-register-username" className="block text-xs font-medium text-luma-secondary mb-1">
                Username
              </label>
              <div className="relative">
                <AtSign className="w-4 h-4 text-luma-smoke absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-register-username"
                  minLength={3}
                  maxLength={50}
                  pattern="[a-z0-9_-]{3,50}"
                  title="Gunakan 3–50 huruf kecil, angka, garis bawah, atau tanda hubung."
                  type="text"
                  value={regUsername}
                  onChange={(e) => setRegUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""))}
                  placeholder="contoh: user_baru"
                  className="w-full bg-luma-surface border border-luma-smokeline text-luma-ivory placeholder-luma-smoke rounded-2xl pl-10 pr-4 py-2.5 text-xs focus:outline-none transition"
                  required
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="auth-register-email" className="block text-xs font-medium text-luma-secondary mb-1">
                Email <span className="text-luma-smoke font-normal">(opsional)</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-luma-smoke absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-register-email"
                  type="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full bg-luma-surface border border-luma-smokeline text-luma-ivory placeholder-luma-smoke rounded-2xl pl-10 pr-4 py-2.5 text-xs focus:outline-none transition"
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-register-password" className="block text-xs font-medium text-luma-secondary mb-1">
                Password
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-luma-smoke absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-register-password"
                  type="password"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  minLength={8}
                  className="w-full bg-luma-surface border border-luma-smokeline text-luma-ivory placeholder-luma-smoke rounded-2xl pl-10 pr-4 py-2.5 text-xs focus:outline-none transition"
                  required
                />
              </div>
            </div>
            <div>
              <label htmlFor="auth-register-confirm" className="block text-xs font-medium text-luma-secondary mb-1">
                Konfirmasi password
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-luma-smoke absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-register-confirm"
                  type="password"
                  value={regConfirmPassword}
                  onChange={(e) => setRegConfirmPassword(e.target.value)}
                  placeholder="Ulangi password"
                  className="w-full bg-luma-surface border border-luma-smokeline text-luma-ivory placeholder-luma-smoke rounded-2xl pl-10 pr-4 py-2.5 text-xs focus:outline-none transition"
                  required
                />
              </div>
            </div>

            <div className="md:col-span-2 pt-2">
              <Button variant="primary"
                type="submit"
                disabled={loading} className="w-full"
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <span className="w-3.5 h-3.5 border-2 border-slate-950/20 border-t-slate-950 rounded-full animate-spin" />
                    Membuat akun…
                  </span>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    Daftar dan mulai pengaturan
                  </>
                )}
              </Button>
              <p className="mt-3 text-xs text-luma-smoke text-center">
                Dengan mendaftar, kamu menyetujui{" "}
                <a href="/syarat" target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-luma-ivory">syarat layanan</a>{" "}
                dan{" "}
                <a href="/privasi" target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-luma-ivory">kebijakan privasi</a>.
              </p>
            </div>
          </form>
        )}
      </div>
    </CustomModal>
  );
}

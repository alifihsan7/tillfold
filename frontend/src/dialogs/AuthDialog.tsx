"use client";

import { useEffect, useRef, useState } from "react";
import { apiErrorMessage, getAuthToken, setAuthToken, setStoredUser, type UserProfile } from "@/lib/api";
import { useLatest } from "@/lib/useLatest";
import { Button, Dialog, Field, Toggle } from "@/ui";
import styles from "./dialogs.module.css";

type Mode = "login" | "register";

interface GoogleIdentity {
  initialize: (options: { client_id: string; callback: (response: { credential?: string }) => void }) => void;
  renderButton: (element: HTMLElement, options: Record<string, unknown>) => void;
}
type WithGoogle = Window & { google?: { accounts?: { id?: GoogleIdentity } } };

const googleScriptId = "gsi-client-script";

const postJson = async (path: string, body: object) => {
  const response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => null);
  return { response, data };
};

export function AuthDialog({ notice, onClose, onSignedIn }: {
  notice?: string | null;
  onClose: () => void;
  onSignedIn: (user: UserProfile, isNewUser: boolean) => void;
}) {
  const [mode, setMode] = useState<Mode>("login");
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [googleClientId, setGoogleClientId] = useState<string | null>(null);
  const [linkCredential, setLinkCredential] = useState<string | null>(null);
  const [linkPassword, setLinkPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const googleArea = useRef<HTMLDivElement>(null);
  // Bumped on every new attempt so a slow response can't sign in over a newer one.
  const attempt = useRef(0);

  useEffect(() => () => { attempt.current += 1; }, []);

  useEffect(() => {
    fetch("/api/v1/auth/google/config").then((response) => response.json())
      .then((data) => { if (data?.is_configured && data.client_id) setGoogleClientId(data.client_id); })
      .catch(() => undefined);
  }, []);

  const finish = (data: { access_token: string; user: UserProfile }, isNewUser: boolean) => {
    setAuthToken(data.access_token);
    setStoredUser(data.user);
    onSignedIn(data.user, isNewUser);
    onClose();
  };

  const run = async (task: (isCurrent: () => boolean) => Promise<void>, fallback: string) => {
    const current = ++attempt.current;
    const session = getAuthToken();
    const isCurrent = () => current === attempt.current && getAuthToken() === session;
    setBusy(true);
    setError("");
    try { await task(isCurrent); }
    catch (failure) { if (isCurrent()) setError(failure instanceof Error ? failure.message : fallback); }
    finally { if (isCurrent()) setBusy(false); }
  };

  const signInWithGoogle = (credential: string, currentPassword?: string) => run(async (isCurrent) => {
    const { response, data } = await postJson("/api/v1/auth/google", { credential, current_password: currentPassword || undefined });
    if (!isCurrent()) return;
    if (response.status === 409 && data?.detail?.code === "google_link_required") {
      setLinkCredential(credential);
      setLinkPassword("");
      return;
    }
    if (!response.ok || !data) throw new Error(apiErrorMessage(data, "Masuk dengan Google gagal."));
    setLinkCredential(null);
    finish(data, !data.user.is_onboarded);
  }, "Masuk dengan Google gagal.");

  const googleCallback = useLatest(signInWithGoogle);
  useEffect(() => {
    if (!googleClientId || linkCredential) return;
    const render = () => {
      const identity = (window as WithGoogle).google?.accounts?.id;
      const area = googleArea.current;
      if (!identity || !area) return;
      identity.initialize({ client_id: googleClientId, callback: ({ credential }) => { if (credential) void googleCallback.current(credential); } });
      area.replaceChildren();
      identity.renderButton(area, {
        type: "standard", shape: "pill", theme: "filled_black", text: "continue_with", size: "large", logo_alignment: "left", locale: "id",
        // Google accepts 200 to 400 px; matching the form keeps the logo from clipping on phones.
        width: Math.round(Math.min(400, Math.max(200, area.clientWidth))),
      });
    };
    const existing = document.getElementById(googleScriptId);
    if (existing) { const timer = window.setTimeout(render, 50); return () => window.clearTimeout(timer); }
    const script = Object.assign(document.createElement("script"), { id: googleScriptId, src: "https://accounts.google.com/gsi/client", async: true, defer: true });
    script.onload = render;
    document.body.appendChild(script);
  }, [googleClientId, linkCredential, mode, googleCallback]);

  const login = () => run(async (isCurrent) => {
    if (!loginId.trim() || !password) throw new Error("Isi username atau email dan password.");
    const { response, data } = await postJson("/api/v1/auth/login", { username_or_email: loginId.trim(), password });
    if (!response.ok || !data) throw new Error(apiErrorMessage(data, "Gagal masuk. Periksa username dan password."));
    if (isCurrent()) finish(data, false);
  }, "Gagal masuk.");

  const register = () => run(async (isCurrent) => {
    if (!fullName.trim() || !username.trim() || !password) throw new Error("Nama lengkap, username, dan password wajib diisi.");
    if (password.length < 8) throw new Error("Password minimal 8 karakter.");
    if (password !== confirmPassword) throw new Error("Konfirmasi password belum cocok.");
    const { response, data } = await postJson("/api/v1/auth/register", {
      full_name: fullName.trim(), username: username.trim().toLowerCase(), email: email.trim() || null, password,
    });
    if (!response.ok || !data) throw new Error(apiErrorMessage(data, "Pendaftaran gagal."));
    if (isCurrent()) finish(data, true);
  }, "Pendaftaran gagal.");

  const switchMode = (next: Mode) => { attempt.current += 1; setMode(next); setError(""); setBusy(false); setLinkCredential(null); };

  if (linkCredential) {
    return (
      <Dialog title="Tautkan Google" subtitle="Email ini sudah punya akun Tillfold." onClose={onClose} error={error}
        onSubmit={() => { if (linkPassword) void signInWithGoogle(linkCredential, linkPassword); }}
        footer={<>
          <Button onClick={() => { setLinkCredential(null); setError(""); }} disabled={busy}>Batal</Button>
          <Button type="submit" variant="ink" disabled={busy || !linkPassword}>{busy ? "Memeriksa…" : "Tautkan dan masuk"}</Button>
        </>}>
        <p className={styles.hint}>Masukkan password akun itu sekali untuk menautkan Google dengan aman.</p>
        <Field label="Password akun Tillfold" type="password" autoComplete="current-password" value={linkPassword}
          onChange={(event) => setLinkPassword(event.target.value)} />
      </Dialog>
    );
  }

  return (
    <Dialog title={mode === "login" ? "Masuk ke Tillfold" : "Daftar akun Tillfold"}
      subtitle={mode === "login" ? "Masuk untuk membuka catatan keuanganmu." : "Buat akun untuk mulai mencatat keuangan."}
      onClose={onClose} onSubmit={mode === "login" ? login : register} error={error}
      footer={<Button type="submit" variant="ink" disabled={busy}>{busy ? "Memproses…" : mode === "login" ? "Masuk" : "Buat akun"}</Button>}>
      {notice && <p role="status" className={styles.note}>{notice}</p>}
      <Toggle label="Akun Tillfold" value={mode} onChange={switchMode} options={[{ value: "login", label: "Masuk" }, { value: "register", label: "Daftar baru" }]} />
      {googleClientId && <>
        <div ref={googleArea} className={styles.google} />
        <p className={styles.divider}>atau pakai username dan password</p>
      </>}
      {mode === "login" ? <>
        <Field label="Username atau email" autoComplete="username" placeholder="username atau nama@email.com" value={loginId} onChange={(event) => setLoginId(event.target.value)} />
        <Field label="Password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
      </> : <>
        <Field label="Nama lengkap" autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} />
        <div className={styles.pair}>
          <Field label="Username" autoComplete="username" placeholder="contoh: user_baru" value={username} onChange={(event) => setUsername(event.target.value)} />
          <Field label="Email (opsional)" type="email" autoComplete="email" placeholder="nama@email.com" value={email} onChange={(event) => setEmail(event.target.value)} />
        </div>
        <div className={styles.pair}>
          <Field label="Password" type="password" autoComplete="new-password" placeholder="Minimal 8 karakter" value={password} onChange={(event) => setPassword(event.target.value)} />
          <Field label="Ulangi password" type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
        </div>
        <p className={styles.hint}>
          Dengan mendaftar, kamu setuju dengan <a className={styles.inlineLink} href="/syarat" target="_blank" rel="noopener">syarat layanan</a> dan{" "}
          <a className={styles.inlineLink} href="/privasi" target="_blank" rel="noopener">kebijakan privasi</a>.
        </p>
      </>}
    </Dialog>
  );
}

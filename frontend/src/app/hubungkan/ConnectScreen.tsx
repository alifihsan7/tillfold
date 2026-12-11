"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { AuthDialog } from "@/dialogs/AuthDialog";
import { apiErrorMessage, authFetch, getAuthToken, getStoredUser, setAuthToken, setStoredUser, type UserProfile } from "@/lib/api";
import { Button, ButtonLink, Toggle } from "@/ui";
import styles from "./connect.module.css";

type Access = "read" | "write";
interface Consent { client_name: string; host: string; write_allowed: boolean }

const post = (path: string, body: object) =>
  authFetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export function ConnectScreen() {
  const [ticket, setTicket] = useState<string | null>(null);
  const [consent, setConsent] = useState<Consent>();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [access, setAccess] = useState<Access>("write");
  const [signingIn, setSigningIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [finished, setFinished] = useState(false);
  const [broken, setBroken] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const request = new URLSearchParams(window.location.search).get("request");
    if (getAuthToken()) setUser(getStoredUser());
    if (!request) { setBroken("Buka halaman ini lewat tombol hubungkan di aplikasi AI."); return; }
    setTicket(request);
    fetch("/api/v1/ai/request", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ request }) })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(apiErrorMessage(data, "Permintaan tidak bisa dibuka."));
        setConsent(data);
        if (!data.write_allowed) setAccess("read");
      })
      .catch((failure) => setBroken(failure instanceof Error ? failure.message : "Permintaan tidak bisa dibuka."));
  }, []);

  const approve = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const response = await post("/api/v1/ai/approve", { request: ticket, access });
      const data = await response.json();
      if (response.status === 401) { setUser(null); throw new Error("Sesi sudah berakhir. Masuk lagi."); }
      if (!response.ok) throw new Error(apiErrorMessage(data, "Izin belum tersimpan. Coba lagi."));
      setFinished(true);
      window.location.assign(data.redirect);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Izin belum tersimpan. Coba lagi.");
      setBusy(false);
    }
  }, [ticket, access]);

  const switchAccount = () => { setAuthToken(null); setStoredUser(null); setUser(null); setSigningIn(true); };

  return (
    <div className={styles.page}>
      <main id="main-content" className={styles.card}>
        <span className={styles.brand}><Image src="/tillfold.svg" width={26} height={26} alt="" unoptimized />Tillfold</span>
        {broken ? <>
          <h1>Belum bisa dihubungkan</h1>
          <p role="alert">{broken}</p>
          <ButtonLink variant="ink" href="/dashboard#/profile">Buka Profil Tillfold</ButtonLink>
        </> : !consent ? <p role="status">Memuat permintaan…</p> : finished ? <>
          <h1>Terhubung</h1>
          <p role="status">Kembali ke {consent.client_name} untuk melanjutkan. Halaman ini boleh ditutup.</p>
        </> : <>
          <h1>Izinkan {consent.client_name} membuka Tillfold?</h1>
          <div className={styles.who}>
            <p>Izin dikirim ke <b>{consent.host}</b>. Lanjutkan hanya kalau kamu sendiri yang memulainya.</p>
            {user && <p>Akun Tillfold: <b>{user.full_name}</b> (@{user.username})</p>}
          </div>
          {user ? <>
            {consent.write_allowed && <Toggle<Access> label="Izin" value={access} onChange={setAccess}
              options={[{ value: "write", label: "Baca dan ubah" }, { value: "read", label: "Baca saja" }]} />}
            <p>{access === "write"
              ? "AI bisa melihat, mencatat, mengubah, dan menghapus catatan keuanganmu. Uang di bank tidak tersentuh."
              : "AI bisa melihat saldo, transaksi, anggaran, target, dan tagihanmu, tanpa mengubah apa pun."}</p>
            {error && <p role="alert" className={styles.error}>{error}</p>}
            <div className={styles.actions}>
              <Button variant="ink" disabled={busy} onClick={approve}>{busy ? "Menghubungkan…" : "Izinkan"}</Button>
              <Button disabled={busy} onClick={switchAccount}>Pakai akun lain</Button>
            </div>
          </> : <>
            {error && <p role="alert" className={styles.error}>{error}</p>}
            <Button variant="ink" onClick={() => setSigningIn(true)}>Masuk ke Tillfold</Button>
          </>}
        </>}
      </main>
      {signingIn && <AuthDialog onClose={() => setSigningIn(false)} onSignedIn={(signedIn) => { setUser(signedIn); setError(""); }} />}
    </div>
  );
}

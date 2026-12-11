"use client";

import { useEffect, useState } from "react";
import type { Dashboard } from "@/app/dashboard/useFinanceDashboard";
import { apiErrorMessage, authFetch } from "@/lib/api";
import { Button, ButtonLink, ConfirmDialog } from "@/ui";
import { AiConnections } from "./AiConnections";
import styles from "./settings.module.css";

const serviceEmail = "tillfold@tillfold.iam.gserviceaccount.com";

interface ForwardingStatus {
  available: boolean; telegram_linked: boolean; address: string | null;
  verification_code: string | null; verification_url: string | null;
}
interface GmailStatus {
  available: boolean; telegram_linked: boolean; email: string | null;
  status: "connected" | "disconnected" | "reconnect"; last_checked_at: string | null;
}

const gmailOutcomes: Record<string, string> = {
  connected: "Gmail terhubung. Receipt Radar akan mengecek struk baru.",
  cancelled: "Koneksi Gmail dibatalkan.",
  failed: "Gmail belum terhubung. Coba lagi dari Tillfold.",
  in_use: "Akun Gmail itu sudah terhubung ke akun Tillfold lain.",
  switch: "Putuskan akun Gmail yang sekarang sebelum memilih akun lain.",
};

async function request<T>(path: string, method = "GET", signal?: AbortSignal): Promise<T> {
  const response = await authFetch(path, { method, signal, cache: "no-store" });
  const data = await response.json();
  if (!response.ok) throw new Error(apiErrorMessage(data, "Receipt Radar gagal memproses permintaan."));
  return data;
}

const checkedAt = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

function ReceiptRadar({ telegramLink, onConnectTelegram, onNotice }: {
  telegramLink: number | null; onConnectTelegram: () => void; onNotice: (message: string) => void;
}) {
  const [forwarding, setForwarding] = useState<ForwardingStatus>();
  const [gmail, setGmail] = useState<GmailStatus>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [confirm, setConfirm] = useState<"forwarding" | "gmail" | null>(null);
  const [insideTelegram, setInsideTelegram] = useState(false);

  useEffect(() => {
    setInsideTelegram(Boolean(window.Telegram?.WebApp?.initData));
    // Google sends the user back with ?receipt_gmail=<outcome>; show it once and clean the URL.
    const url = new URL(window.location.href);
    const outcome = url.searchParams.get("receipt_gmail");
    if (outcome) {
      if (gmailOutcomes[outcome]) onNotice(gmailOutcomes[outcome]);
      url.searchParams.delete("receipt_gmail");
      window.history.replaceState(window.history.state, "", url);
    }
  }, [onNotice]);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      request<ForwardingStatus>("/api/v1/receipt-radar", "GET", controller.signal).then(setForwarding),
      request<GmailStatus>("/api/v1/receipt-radar/gmail", "GET", controller.signal).then(setGmail),
    ]).catch((failure) => { if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Receipt Radar gagal dimuat."); });
    return () => controller.abort();
  }, [telegramLink]);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try { await work(); setConfirm(null); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Receipt Radar gagal memproses permintaan."); }
    finally { setBusy(false); }
  };
  const connectGmail = () => run(async () => {
    const { url } = await request<{ url: string }>("/api/v1/receipt-radar/gmail/connect", "POST");
    if (new URL(url).origin !== "https://accounts.google.com") throw new Error("Alamat login Gmail tidak valid.");
    window.location.assign(url);
  });
  const disconnectGmail = () => run(async () => {
    const { revoked } = await request<{ revoked: boolean }>("/api/v1/receipt-radar/gmail", "DELETE");
    setGmail((current) => current && { ...current, email: null, status: "disconnected", last_checked_at: null });
    onNotice(revoked ? "Gmail sudah diputuskan." : "Gmail diputuskan. Cabut juga izin Receipt Radar di Akun Google.");
  });
  const copyAddress = async () => {
    if (!forwarding?.address) return;
    try { await navigator.clipboard.writeText(forwarding.address); setCopied(true); }
    catch { setError("Alamat belum tersalin. Pilih alamatnya lalu salin manual."); }
  };

  const active = Boolean(gmail?.email || forwarding?.address);
  const telegramMissing = (gmail?.available || forwarding?.available) && !(gmail?.telegram_linked || forwarding?.telegram_linked);

  return (
    <section aria-labelledby="radar-title" className={styles.panel}>
      <div className={styles.panelHead}>
        <div>
          <h2 id="radar-title">Receipt Radar</h2>
          <p>Struk dari email jadi draf transaksi yang tinggal kamu catat lewat Telegram.</p>
        </div>
        {(gmail || forwarding || error) && <span className={styles.status} data-on={active || undefined}>{active ? "Aktif" : "Belum aktif"}</span>}
      </div>

      {!gmail && !forwarding && !error && <p className={styles.muted} role="status">Memuat Receipt Radar…</p>}
      {telegramMissing && (
        <div className={styles.inline}>
          <p>Hubungkan Telegram dulu supaya draf struk bisa dikirim.</p>
          <Button variant="ink" size="md" onClick={onConnectTelegram}>Hubungkan Telegram</Button>
        </div>
      )}

      {gmail?.available && gmail.telegram_linked && (
        <div className={styles.subBlock}>
          <h3>Gmail otomatis</h3>
          {gmail.email ? <>
            <p className={styles.strong}>{gmail.email}</p>
            {gmail.status === "reconnect" && <p className={styles.warn}>Akses Gmail sudah berakhir. Hubungkan lagi untuk melanjutkan.</p>}
            {gmail.last_checked_at && <p className={styles.muted}>Terakhir dicek {checkedAt.format(new Date(gmail.last_checked_at))} WIB</p>}
          </> : <p className={styles.muted}>Hubungkan sekali untuk menerima draf dari email struk baru.</p>}
          <div className={styles.buttons}>
            {gmail.status !== "connected" && (insideTelegram
              ? <ButtonLink variant="ink" size="md" href="/#/profile" target="_blank" rel="noreferrer" onClick={(event) => {
                  const telegram = window.Telegram?.WebApp;
                  if (telegram?.openLink) { event.preventDefault(); telegram.openLink(event.currentTarget.href); }
                }}>Buka browser untuk hubungkan Gmail</ButtonLink>
              : <Button variant="ink" size="md" disabled={busy} onClick={connectGmail}>
                  {gmail.status === "reconnect" ? "Hubungkan ulang Gmail" : "Hubungkan Gmail"}
                </Button>)}
            {gmail.email && <Button size="md" className={styles.dangerText} disabled={busy} onClick={() => setConfirm("gmail")}>Putuskan Gmail</Button>}
          </div>
        </div>
      )}

      {forwarding?.available && forwarding.telegram_linked && (
        <div className={styles.subBlock}>
          <h3>Forwarding email</h3>
          {forwarding.address ? <>
            <div className={styles.copyRow}>
              <code>{forwarding.address}</code>
              <Button variant="white" size="sm" onClick={copyAddress}>{copied ? "Tersalin" : "Salin alamat"}</Button>
            </div>
            <p className={styles.muted}>Tambahkan alamat ini di pengaturan forwarding email. Buat filter khusus email struk Livin’ Mandiri, BRImo, atau Google Play.</p>
            {forwarding.verification_code && <p className={styles.muted}>Kode verifikasi Gmail: <code>{forwarding.verification_code}</code></p>}
            <div className={styles.buttons}>
              {forwarding.verification_url && (
                <ButtonLink size="md" href={forwarding.verification_url} target="_blank" rel="noreferrer">Konfirmasi di Gmail</ButtonLink>
              )}
              <Button size="md" disabled={busy}
                onClick={() => run(async () => setForwarding(await request<ForwardingStatus>("/api/v1/receipt-radar")))}>Cek verifikasi</Button>
              <Button size="md" className={styles.dangerText} disabled={busy} onClick={() => setConfirm("forwarding")}>Nonaktifkan alamat</Button>
            </div>
          </> : (
            <div className={styles.buttons}>
              <Button variant="ink" size="md" disabled={busy}
                onClick={() => run(async () => setForwarding(await request<ForwardingStatus>("/api/v1/receipt-radar", "POST")))}>
                Buat alamat forwarding
              </Button>
            </div>
          )}
        </div>
      )}
      {error && <p role="alert" className={styles.warn}>{error}</p>}

      {confirm && (
        <ConfirmDialog busy={busy} onClose={() => setConfirm(null)}
          title={confirm === "gmail" ? "Putuskan Gmail?" : "Nonaktifkan alamat?"}
          confirmLabel={confirm === "gmail" ? "Putuskan" : "Nonaktifkan"}
          message={confirm === "gmail"
            ? "Tillfold berhenti mengecek Gmail, dan draf Gmail yang belum dicatat akan dibuang."
            : "Alamat ini berhenti menerima struk, dan draf yang belum dicatat akan dibuang."}
          onConfirm={() => confirm === "gmail" ? disconnectGmail()
            : run(async () => setForwarding(await request<ForwardingStatus>("/api/v1/receipt-radar", "DELETE")))} />
      )}
    </section>
  );
}

export function ProfileTab({ dash }: { dash: Dashboard }) {
  const {
    currentUser, setProfileModalTab, setIsProfileModalOpen, isSyncingSheets, handleSyncSheets,
    copiedSettingsEmail, handleCopySettingsEmail, showToast,
  } = dash;
  if (!currentUser) return null;
  const sheetId = currentUser.google_spreadsheet_id;
  const telegram = Boolean(currentUser.telegram_chat_id);
  const openProfile = (tab: "profile" | "telegram" | "sheets") => { setProfileModalTab(tab); setIsProfileModalOpen(true); };

  return (
    <div className={styles.profileGrid}>
      <div className={styles.profileColumn}>
        <section aria-labelledby="profile-name" className={`${styles.panel} ${styles.identity}`}>
          <span className={styles.avatar} aria-hidden="true">{currentUser.full_name.charAt(0).toUpperCase()}</span>
          <div>
            <h2 id="profile-name">{currentUser.full_name}</h2>
            <p>@{currentUser.username} · {currentUser.email || "Email belum diisi"}</p>
            <span className={styles.status} data-on={telegram || undefined}>{telegram ? "Telegram terhubung" : "Telegram belum terhubung"}</span>
          </div>
          <Button variant="ink" size="md" onClick={() => openProfile("profile")}>Ubah profil dan Telegram</Button>
        </section>
        <ReceiptRadar telegramLink={currentUser.telegram_chat_id ?? null} onConnectTelegram={() => openProfile("telegram")} onNotice={showToast} />
      </div>

      <div className={styles.profileColumn}>
        <AiConnections onNotice={showToast} />
        <section aria-labelledby="sheets-title" className={styles.panel}>
          <div className={styles.panelHead}>
            <div>
              <h2 id="sheets-title">Google Sheets</h2>
              <p>Kirim laporan siklus dan transaksinya ke spreadsheet pribadi.</p>
            </div>
            <span className={styles.status} data-on={Boolean(sheetId) || undefined}>{sheetId ? "Terhubung" : "Belum terhubung"}</span>
          </div>
          {sheetId && (
            <dl className={styles.facts}>
              <div><dt>ID spreadsheet</dt><dd>{sheetId}</dd></div>
            </dl>
          )}
          <div className={styles.buttons}>
            {sheetId ? <>
              <Button variant="ink" size="md" disabled={isSyncingSheets} onClick={handleSyncSheets}>{isSyncingSheets ? "Menyinkronkan…" : "Sinkronkan sekarang"}</Button>
              <ButtonLink size="md" href={`https://docs.google.com/spreadsheets/d/${sheetId}`} target="_blank" rel="noopener noreferrer">Buka spreadsheet</ButtonLink>
              <Button size="md" onClick={() => openProfile("sheets")}>Ganti spreadsheet</Button>
            </> : <Button variant="ink" size="md" onClick={() => openProfile("sheets")}>Tautkan spreadsheet</Button>}
          </div>
          <div className={styles.shareBox}>
            <p>Untuk spreadsheet baru, beri akses <b>Editor</b> ke email ini lewat tombol Bagikan di Google Sheets.</p>
            <div className={styles.copyRow}>
              <code>{serviceEmail}</code>
              <Button variant="white" size="sm" onClick={handleCopySettingsEmail}>{copiedSettingsEmail ? "Tersalin" : "Salin"}</Button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

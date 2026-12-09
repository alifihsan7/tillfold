"use client";

import { useEffect, useState } from "react";
import {
  apiErrorMessage, authFetch, getAuthToken, hasRecentFederatedSignIn, setStoredUser, sheetsSyncMessage, syncGoogleSheets, type UserProfile,
} from "@/lib/api";
import { Button, ButtonLink, ConfirmDialog, Dialog, Field, Toggle } from "@/ui";
import { Glyph } from "@/ui/glyphs";
import styles from "./dialogs.module.css";

export type ProfileSection = "profile" | "telegram" | "sheets";

const serviceAccount = "tillfold@tillfold.iam.gserviceaccount.com";
const sheetLink = (id?: string | null) => id ? `https://docs.google.com/spreadsheets/d/${id}` : "";

type Pending = "delete" | "telegram" | "sheet" | null;

export function ProfileDialog({ user, initialSection = "profile", onClose, onUserUpdated, onLogout, onPasswordChanged }: {
  user: UserProfile;
  initialSection?: ProfileSection;
  onClose: () => void;
  onUserUpdated: (user: UserProfile) => void;
  onLogout: () => void;
  onPasswordChanged: () => void;
}) {
  const [section, setSection] = useState<ProfileSection>(initialSection);
  const [fullName, setFullName] = useState(user.full_name);
  const [email, setEmail] = useState(user.email ?? "");
  const [newPassword, setNewPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [sheetUrl, setSheetUrl] = useState(sheetLink(user.google_spreadsheet_id));
  const [link, setLink] = useState<{ url: string; expiresAt: number } | null>(null);
  const [expired, setExpired] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirm, setConfirm] = useState<Pending>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const recentFederated = hasRecentFederatedSignIn(getAuthToken());
  const telegramLinked = Boolean(user.telegram_chat_id && user.telegram_mode !== "custom");

  useEffect(() => {
    if (!link) return;
    const timer = window.setTimeout(() => setExpired(true), Math.max(0, link.expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [link]);

  const accept = (updated: UserProfile) => { setStoredUser(updated); onUserUpdated(updated); };

  const work = async (task: () => Promise<string | void>, fallback: string) => {
    if (busy) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const message = await task();
      if (message) setNotice(message);
      return true;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : fallback);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const request = async (path: string, init: RequestInit, fallback: string) => {
    const response = await authFetch(path, init);
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(apiErrorMessage(data, fallback));
    return data;
  };

  const updateMe = (body: object, fallback: string) =>
    request("/api/v1/auth/me", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }, fallback);

  const saveProfile = () => work(async () => {
    if (newPassword && newPassword.length < 8) throw new Error("Password baru minimal 8 karakter.");
    const body: Record<string, unknown> = { full_name: fullName.trim(), email: email.trim() || null };
    if (newPassword) {
      body.password = newPassword;
      if (currentPassword) body.current_password = currentPassword;
    }
    const updated = await updateMe(body, "Profil gagal disimpan.");
    if (newPassword) { onPasswordChanged(); return; }
    accept(updated);
    return "Profil diperbarui.";
  }, "Profil gagal disimpan.");

  const createTelegramLink = () => work(async () => {
    setLink(null);
    const data = await request("/api/v1/auth/link-telegram", { method: "POST" }, "Tautan Telegram gagal dibuat.");
    setLink({ url: data.url, expiresAt: Date.now() + data.expires_in * 1000 });
    setExpired(false);
  }, "Tautan Telegram gagal dibuat.");

  const checkTelegram = () => work(async () => {
    const data: UserProfile = await request("/api/v1/auth/me", {}, "Koneksi gagal diperiksa.");
    accept(data);
    if (!(data.telegram_chat_id && data.telegram_mode === "shared")) throw new Error("Belum terhubung. Buka bot, tekan Start, lalu cek lagi.");
    setLink(null);
    return "Telegram terhubung. Ketik /menu di bot untuk mulai.";
  }, "Koneksi gagal diperiksa.");

  const unlinkTelegram = async () => {
    const done = await work(async () => {
      accept(await request("/api/v1/auth/unlink-telegram", { method: "POST" }, "Telegram gagal diputuskan."));
      setLink(null);
      return "Telegram diputuskan.";
    }, "Telegram gagal diputuskan.");
    if (done) setConfirm(null);
  };

  const saveSheet = () => work(async () => {
    const data: UserProfile = await updateMe({ google_sheet_url: sheetUrl.trim() || null }, "Tautan spreadsheet gagal disimpan.");
    accept(data);
    setSheetUrl(sheetLink(data.google_spreadsheet_id));
    return data.google_spreadsheet_id ? "Spreadsheet tertaut." : "Tautan spreadsheet dilepas.";
  }, "Tautan spreadsheet gagal disimpan.");

  const unlinkSheet = async () => {
    const done = await work(async () => {
      accept(await updateMe({ google_spreadsheet_id: null }, "Spreadsheet gagal diputuskan."));
      setSheetUrl("");
      return "Spreadsheet diputuskan.";
    }, "Spreadsheet gagal diputuskan.");
    if (done) setConfirm(null);
  };

  const syncSheet = () => work(async () => sheetsSyncMessage(await syncGoogleSheets()), "Sinkron ke Google Sheets gagal.");

  const deleteAccount = () => work(async () => {
    await request("/api/v1/auth/me", { method: "DELETE" }, "Akun gagal dihapus.");
    onLogout();
  }, "Akun gagal dihapus.");

  const copyServiceAccount = async () => {
    try {
      await navigator.clipboard.writeText(serviceAccount);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setNotice(`Salin manual: ${serviceAccount}`);
    }
  };

  if (confirm === "delete") {
    return <ConfirmDialog title="Hapus akun?" confirmLabel="Hapus akun" busy={busy} error={error}
      message="Akun dan seluruh data keuangan dihapus permanen, lalu kamu keluar. Ini tidak bisa dibatalkan."
      onConfirm={deleteAccount} onClose={() => { setConfirm(null); setError(""); }} />;
  }
  if (confirm === "telegram") {
    return <ConfirmDialog title="Putuskan Telegram?" confirmLabel="Putuskan" busy={busy} error={error}
      message="Bot tidak bisa lagi mencatat transaksi ke akun ini sampai kamu menghubungkannya lagi."
      onConfirm={unlinkTelegram} onClose={() => { setConfirm(null); setError(""); }} />;
  }
  if (confirm === "sheet") {
    return <ConfirmDialog title="Putuskan spreadsheet?" confirmLabel="Putuskan" busy={busy} error={error}
      message="Laporan berhenti dikirim ke spreadsheet ini. Isi spreadsheet yang sudah ada tidak dihapus."
      onConfirm={unlinkSheet} onClose={() => { setConfirm(null); setError(""); }} />;
  }

  const switchTo = (next: ProfileSection) => { setSection(next); setNotice(""); setError(""); };
  const submit = section === "profile" ? saveProfile : section === "sheets" ? saveSheet : undefined;

  return (
    <Dialog title="Profil dan akun" subtitle={`@${user.username}`} onClose={onClose} onSubmit={submit} error={error}
      footer={<>
        <Button variant="ghost" className={styles.pushLeft} onClick={onLogout}>Keluar</Button>
        {section === "profile" && <Button type="submit" variant="ink" disabled={busy}>{busy ? "Menyimpan…" : "Simpan profil"}</Button>}
        {section === "sheets" && <Button type="submit" variant="ink" disabled={busy}>{busy ? "Menyimpan…" : "Simpan tautan"}</Button>}
        {section === "telegram" && <Button onClick={onClose}>Tutup</Button>}
      </>}>
      <Toggle label="Bagian" value={section} onChange={switchTo} options={[
        { value: "profile", label: "Profil" }, { value: "telegram", label: "Telegram" }, { value: "sheets", label: "Google Sheets" },
      ]} />

      {section === "profile" && <>
        <div className={styles.pair}>
          <Field label="Nama lengkap" value={fullName} onChange={(event) => setFullName(event.target.value)} required />
          <Field label="Email" type="email" placeholder="nama@email.com" value={email} onChange={(event) => setEmail(event.target.value)} />
        </div>
        <Field label="Password baru" type="password" autoComplete="new-password" placeholder="Kosongkan kalau tidak diganti"
          value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
        {newPassword && (recentFederated
          ? <p className={styles.note}>Identitasmu baru dikonfirmasi lewat Google atau Telegram. Setelah disimpan, semua sesi keluar.</p>
          : <>
            <Field label="Password saat ini" type="password" autoComplete="current-password" value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)} />
            <p className={styles.hint}>Mengganti password mengeluarkan semua sesi. Kalau kamu masuk lewat Google atau Telegram, masuk ulang dulu untuk konfirmasi.</p>
          </>)}
        <div className={styles.linkHead}>
          <p className={styles.hint}>Hapus akun beserta seluruh data keuangan.</p>
          <Button size="md" variant="danger" onClick={() => setConfirm("delete")}>Hapus akun</Button>
        </div>
      </>}

      {section === "telegram" && <>
        <dl className={styles.preview}>
          <div><dt>Bot Tillfold</dt><dd>{telegramLinked ? "Terhubung" : "Belum terhubung"}</dd></div>
          {telegramLinked && <div><dt>ID chat</dt><dd>{user.telegram_chat_id}</dd></div>}
        </dl>
        <p className={styles.hint}>Catat transaksi, kirim struk, dan cek saldo lewat Telegram.</p>
        {user.telegram_mode === "custom" && <p className={styles.note}>Hubungkan ulang untuk pindah dari bot pribadi ke bot Tillfold.</p>}
        {link && (expired
          ? <p role="status" className={styles.over}>Tautan kedaluwarsa. Buat tautan baru untuk lanjut.</p>
          : <p className={styles.note}>Buka bot lalu tekan Start. Tautan berlaku 10 menit dan cuma bisa dipakai sekali.</p>)}
        <div className={styles.presets}>
          {link && !expired && <ButtonLink variant="ink" size="md" href={link.url} target="_blank" rel="noopener noreferrer"><Glyph name="telegram" size={16} /> Buka bot</ButtonLink>}
          {link && <Button size="md" onClick={checkTelegram} disabled={busy}>Cek koneksi</Button>}
          {!telegramLinked && <Button size="md" variant={link ? "soft" : "ink"} onClick={createTelegramLink} disabled={busy}>{link ? "Buat tautan baru" : "Hubungkan Telegram"}</Button>}
          {(telegramLinked || user.telegram_mode === "custom") && <Button size="md" variant="danger" onClick={() => setConfirm("telegram")} disabled={busy}>Putuskan Telegram</Button>}
        </div>
      </>}

      {section === "sheets" && <>
        <p className={styles.hint}>Bagikan spreadsheet ke email ini sebagai <b>Editor</b> lewat tombol Bagikan di Google Sheets, lalu tempel tautannya.</p>
        <div className={styles.targetRow}>
          <code className={styles.code}>{serviceAccount}</code>
          <Button size="md" onClick={copyServiceAccount}>{copied ? <><Glyph name="check" size={14} weight={2.6} /> Tersalin</> : <><Glyph name="copy" size={14} /> Salin</>}</Button>
        </div>
        <Field label="Tautan Google Spreadsheet" type="url" placeholder="https://docs.google.com/spreadsheets/d/…" value={sheetUrl}
          onChange={(event) => setSheetUrl(event.target.value)} />
        {user.google_spreadsheet_id && (
          <div className={styles.presets}>
            <ButtonLink size="md" href={sheetLink(user.google_spreadsheet_id)} target="_blank" rel="noopener noreferrer"><Glyph name="external" size={14} /> Buka spreadsheet</ButtonLink>
            <Button size="md" onClick={syncSheet} disabled={busy}><Glyph name="refresh" size={14} /> Sinkron sekarang</Button>
            <Button size="md" variant="danger" onClick={() => setConfirm("sheet")} disabled={busy}>Putuskan</Button>
          </div>
        )}
      </>}

      {notice && <p role="status" className={styles.success}>{notice}</p>}
    </Dialog>
  );
}

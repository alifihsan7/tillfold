"use client";

import { useRef, useState } from "react";
import { authFetch } from "@/lib/api";
import { Button, Chip, Dialog } from "@/ui";
import { Glyph } from "@/ui/glyphs";
import { errorText } from "./amount";
import styles from "./dialogs.module.css";

interface BackupSummary {
  counts: Record<string, number>;
  total_balance: number;
  legacy_missing_loan_history?: boolean;
}

const recordLabels: Record<string, string> = {
  accounts: "Rekening", transactions: "Transaksi", categories: "Kategori",
  pockets: "Kantong", subscriptions: "Tagihan", goals: "Target tabungan",
  paycheck_configs: "Pengaturan gajian", paycheck_buckets: "Alokasi gaji",
  paycheck_sessions: "Checklist gajian", paycheck_cycles: "Siklus checklist",
  legacy_paycheck_cycles: "Riwayat siklus", paycheck_receipts: "Catatan gaji",
  subscription_payments: "Pembayaran tagihan", internal_loans: "Pinjaman internal",
  pocket_mutations: "Mutasi kantong", spending_budget_top_ups: "Tambahan anggaran belanja",
  paycheck_template_allocations: "Template pembagian gaji",
};

const maxBytes = 25 * 1024 * 1024;

export function BackupDialog({ formatRupiah, onClose, onRestored }: {
  formatRupiah: (value: number) => string; onClose: () => void; onRestored: () => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<BackupSummary | null>(null);
  const [content, setContent] = useState("");
  const [filename, setFilename] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const work = async (task: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setNotice("");
    setError("");
    try { await task(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Terjadi kesalahan."); }
    finally { setBusy(false); }
  };

  const download = () => work(async () => {
    const response = await authFetch("/api/v1/backup/export");
    if (!response.ok) throw new Error(await errorText(response, "Backup gagal dibuat."));
    const url = URL.createObjectURL(await response.blob());
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `tillfold-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("Backup diunduh. Isinya data keuangan pribadi, jadi simpan di tempat aman.");
  });

  const inspect = (file?: File) => file && work(async () => {
    setPreview(null);
    setContent("");
    setConfirmed(false);
    setFilename(file.name);
    try {
      if (file.size > maxBytes) throw new Error("Ukuran backup maksimal 25 MB.");
      const text = await file.text();
      const response = await authFetch("/api/v1/backup/preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: text });
      if (!response.ok) throw new Error(await errorText(response, "File backup tidak valid."));
      setPreview(await response.json());
      setContent(text);
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  });

  const restore = () => preview && confirmed && work(async () => {
    const response = await authFetch("/api/v1/backup/restore", { method: "POST", headers: { "Content-Type": "application/json" }, body: content });
    if (!response.ok) throw new Error(await errorText(response, "Data gagal dipulihkan."));
    setPreview(null);
    setContent("");
    setConfirmed(false);
    setNotice("Data dipulihkan. Jumlah data dan saldo sudah cocok dengan backup.");
    onRestored();
  });

  return (
    <Dialog title="Cadangkan dan pulihkan" subtitle="Simpan atau kembalikan seluruh data keuangan." onClose={() => { if (!busy) onClose(); }} error={error}
      footer={<Button onClick={onClose} disabled={busy}>Tutup</Button>}>
      <section className={styles.group}>
        <span className={styles.label}>Backup lengkap</span>
        <p className={styles.hint}>Rekening, transaksi, kategori, kantong, tagihan, target, dan pengaturan gajian disimpan ke satu file JSON. Password dan koneksi Telegram tidak ikut.</p>
        <div className={styles.presets}>
          <Button variant="ink" size="md" onClick={download} disabled={busy}><Glyph name="download" size={16} /> Unduh backup</Button>
        </div>
      </section>
      <section className={styles.group}>
        <span className={styles.label}>Pulihkan backup</span>
        <p className={styles.hint}>Hanya untuk akun yang data keuangannya masih kosong. Isi file diperiksa dulu sebelum dipulihkan. Maksimal 25 MB.</p>
        <input ref={fileInput} type="file" accept=".json,application/json" hidden aria-label="File backup Tillfold"
          onChange={(event) => inspect(event.target.files?.[0])} />
        <div className={styles.presets}>
          <Button size="md" onClick={() => fileInput.current?.click()} disabled={busy}><Glyph name="upload" size={16} /> Pilih file backup</Button>
        </div>
        {filename && <p className={styles.hint}>{filename}</p>}
      </section>
      {preview && <>
        <dl className={styles.facts}>
          {Object.entries(preview.counts).map(([key, count]) => (
            <div key={key}><dt>{recordLabels[key] ?? key}</dt><dd>{count.toLocaleString("id-ID")}</dd></div>
          ))}
          <div><dt>Total saldo</dt><dd>{formatRupiah(preview.total_balance)}</dd></div>
        </dl>
        {preview.legacy_missing_loan_history && (
          <p className={styles.note}>Backup versi lama ini hanya memuat talangan yang tercatat di riwayat transaksi. Daftar talangan dan mutasi kantong belum ada di format ini.</p>
        )}
        <div className={styles.presets}>
          <Chip selected={confirmed} onClick={() => setConfirmed(!confirmed)}>
            {confirmed && <Glyph name="check" size={14} weight={2.6} />} Pulihkan ke akun yang masih kosong ini
          </Chip>
          <Button variant="ink" size="md" onClick={restore} disabled={busy || !confirmed}>Pulihkan data</Button>
        </div>
      </>}
      {busy && <p role="status" className={styles.hint}>Memproses data…</p>}
      {notice && <p role="status" className={styles.success}>{notice}</p>}
    </Dialog>
  );
}

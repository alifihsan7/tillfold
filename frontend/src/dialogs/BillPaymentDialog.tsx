"use client";

import { useEffect, useState } from "react";
import { authFetch } from "@/lib/api";
import { formatShortDate } from "@/lib/format";
import type { SubscriptionItem } from "@/lib/subscriptions";
import { todayWib } from "@/lib/transactionCalendar";
import { Button, Dialog, Field, Toggle } from "@/ui";
import { errorText } from "./amount";
import { Bone } from "@/ui/Skeleton";
import styles from "./dialogs.module.css";

interface PaymentPreview {
  name: string; amount: number; account: string; is_active: boolean;
  payment_period: string | null; payment_due_date: string | null; is_paid: boolean; paid_date: string | null;
  candidates: { id: number; date: string; description: string }[];
}

export function BillPaymentDialog({ bill, pocketName, formatRupiah, onClose, onSaved }: {
  bill: SubscriptionItem; pocketName?: string; formatRupiah: (value: number) => string;
  onClose: () => void; onSaved: (message: string) => void;
}) {
  const today = todayWib();
  const billId = bill.id;
  const [preview, setPreview] = useState<PaymentPreview | null>(null);
  const [mode, setMode] = useState<"new" | "existing">("new");
  const [paidDate, setPaidDate] = useState(today);
  const [picked, setPicked] = useState<number>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    authFetch(`/api/v1/subscriptions/${billId}/payment`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(await errorText(response, "Tagihan belum termuat."));
        setPreview(await response.json());
      })
      .catch((cause) => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Tagihan belum termuat."); });
    return () => controller.abort();
  }, [billId]);

  const source = pocketName ? `kantong ${pocketName}` : `kas bebas ${preview?.account ?? ""}`;
  const ready = Boolean(preview?.is_active && preview.payment_period && !preview.is_paid);

  const submit = async () => {
    if (!preview?.payment_period) return;
    if (mode === "existing" && !picked) return setError(preview.candidates.length ? "Pilih transaksinya dulu." : "Belum ada transaksi yang cocok. Catat sebagai pengeluaran baru.");
    if (mode === "new" && !paidDate) return setError("Isi tanggal pembayaran dulu.");
    setSaving(true);
    setError("");
    try {
      const response = await authFetch(`/api/v1/subscriptions/${billId}/payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          period: preview.payment_period, expected_amount: preview.amount, expected_account: preview.account,
          paid_date: mode === "new" ? paidDate : null, existing_transaction_id: mode === "existing" ? picked : null,
        }),
      });
      if (!response.ok) throw new Error(await errorText(response, "Pembayaran belum tercatat. Coba lagi."));
      onSaved(mode === "existing" ? `${preview.name} dihubungkan ke transaksi yang ada. Saldo tidak dipotong lagi.`
        : `${preview.name} lunas. ${formatRupiah(preview.amount)} diambil dari ${source}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Pembayaran belum tercatat. Coba lagi.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog title="Catat pembayaran" subtitle={preview?.name ?? bill.name} onClose={onClose} onSubmit={submit} error={error}
      footer={<><Button onClick={onClose}>Batal</Button>{ready && <Button type="submit" variant="ink" disabled={saving}>{saving ? "Menyimpan…" : "Simpan pembayaran"}</Button>}</>}>
      {!preview && !error && <><Bone h={84} r={18} /><Bone h={46} round /><Bone h={52} r={14} /></>}
      {preview && <>
        <dl className={styles.facts}>
          <div><dt>Nominal</dt><dd>{formatRupiah(preview.amount)}</dd></div>
          <div><dt>Diambil dari</dt><dd>{preview.account}{pocketName ? ` › ${pocketName}` : ""}</dd></div>
          <div><dt>Jatuh tempo</dt><dd>{preview.payment_due_date ? formatShortDate(preview.payment_due_date) : "Belum diatur"}</dd></div>
        </dl>
        {preview.is_paid ? <p className={styles.note}>Periode ini sudah dibayar pada {preview.paid_date ? formatShortDate(preview.paid_date) : "periode ini"}.</p>
          : !ready ? <p className={styles.note}>Aktifkan tagihan dan lengkapi jatuh temponya dulu.</p>
            : <>
              <div className={styles.group}>
                <span className={styles.label}>Pencatatan</span>
                <Toggle label="Pencatatan" value={mode} onChange={(value) => { setMode(value); setError(""); }} options={[
                  { value: "new", label: "Catat pengeluaran baru" }, { value: "existing", label: "Pilih transaksi yang ada" },
                ]} />
              </div>
              {mode === "new" ? <>
                <Field label="Tanggal pembayaran" type="date" max={today} value={paidDate} onChange={(event) => { setPaidDate(event.target.value); setError(""); }} />
                <p className={styles.hint}>Dicatat sebagai pengeluaran {bill.category} dari {source}.</p>
              </> : (
                <div role="radiogroup" aria-label="Transaksi yang sudah dicatat" className={styles.radios}>
                  {preview.candidates.length === 0 && <p className={styles.note}>Belum ada transaksi dengan nominal dan rekening yang sama.</p>}
                  {preview.candidates.map((candidate) => (
                    <button key={candidate.id} type="button" role="radio" aria-checked={candidate.id === picked} className={styles.radio}
                      onClick={() => { setPicked(candidate.id); setError(""); }}>
                      <span className={styles.dot} aria-hidden="true" />
                      <span><b>{candidate.description}</b><small>{formatShortDate(candidate.date)} · {preview.account}</small></span>
                      <strong>{formatRupiah(preview.amount)}</strong>
                    </button>
                  ))}
                  <p className={styles.hint}>Pilih transaksi yang sudah ada supaya saldo tidak terpotong dua kali.</p>
                </div>
              )}
            </>}
      </>}
    </Dialog>
  );
}

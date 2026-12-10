"use client";

import { useRef, useState } from "react";
import { authFetch } from "@/lib/api";
import { Button, Chip, Dialog, Field } from "@/ui";
import { errorText, groupDigits, parseAmount } from "./amount";
import styles from "./dialogs.module.css";

export interface BudgetTopUp {
  account: string;
  cycleStart: string;
  available: number;
  currentDailyLimit: number;
  daysRemaining: number;
  remainingBudget: number;
  budgetAfterSpending: number;
  suggested?: number;
}

const presets = [50_000, 100_000, 200_000];
const step = 5_000;

export function BudgetTopUpDialog({ topUp, formatRupiah, onClose, onSaved }: {
  topUp: BudgetTopUp;
  formatRupiah: (value: number) => string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { account, cycleStart, available, currentDailyLimit, daysRemaining, remainingBudget, budgetAfterSpending } = topUp;
  const [amount, setAmount] = useState(topUp.suggested ? groupDigits(Math.min(topUp.suggested, available)) : "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const requestId = useRef<string | null>(null);
  const value = parseAmount(amount);
  const valid = value > 0 && value <= available;
  // Same basis as the limit card: the budget as it stood this morning, before today's spending.
  const projected = valid
    ? Math.floor(Math.min(remainingBudget + available, Math.max(0, budgetAfterSpending + value)) / daysRemaining)
    : null;

  const change = (next: number | string) => {
    setAmount(groupDigits(next));
    requestId.current = null;
    setError("");
  };

  const submit = async () => {
    if (!valid || saving) return;
    setSaving(true);
    try {
      requestId.current ??= crypto.randomUUID();
      const response = await authFetch("/api/v1/analytics/spending-budget/top-up", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account, cycle_start: cycleStart, amount: value, request_id: requestId.current }),
      });
      if (!response.ok) throw new Error(await errorText(response, "Anggaran gagal ditambah. Coba lagi."));
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Anggaran gagal ditambah. Coba lagi.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog size="sm" title="Tambah anggaran" subtitle={`Pindahkan kas bebas ${account} ke anggaran belanja.`}
      onClose={() => { if (!saving) onClose(); }} onSubmit={submit} error={error}
      footer={<>
        <Button onClick={onClose} disabled={saving}>Batal</Button>
        <Button type="submit" variant="ink" disabled={saving || !valid}>{saving ? "Menyimpan…" : "Tambah anggaran"}</Button>
      </>}>
      <dl className={styles.inset}><dt>Saldo di luar anggaran</dt><dd>{formatRupiah(available)}</dd></dl>
      <Field label="Tambahan (Rp)" size="lg" inputMode="numeric" placeholder="0" value={amount}
        onChange={(event) => change(event.target.value)} />
      <input type="range" className={styles.slider} aria-label="Geser jumlah tambahan" min={0} max={available} step={step}
        value={Math.min(value, available)} onChange={(event) => change(event.target.value)} />
      <div className={styles.presets}>
        {presets.filter((preset) => preset < available).map((preset) => (
          <Chip key={preset} selected={value === preset} onClick={() => change(preset)}>{groupDigits(preset)}</Chip>
        ))}
        <Chip selected={value === available} onClick={() => change(available)}>Semua</Chip>
      </div>
      {value > available && <p className={styles.over}>Maksimal {formatRupiah(available)}.</p>}
      <dl className={styles.preview} aria-live="polite">
        <div><dt>Batas harian sekarang</dt><dd>{formatRupiah(currentDailyLimit)}<small> /hari</small></dd></div>
        <div><dt>Setelah ditambah</dt><dd>{projected === null ? "–" : <>{formatRupiah(projected)}<small> /hari</small></>}</dd></div>
      </dl>
      <p className={styles.hint}>Dihitung untuk {daysRemaining} hari tersisa di siklus ini.</p>
    </Dialog>
  );
}

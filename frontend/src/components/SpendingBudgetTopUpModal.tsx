"use client";

import { useRef, useState } from "react";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import { CustomModal } from "@/components/ui/CustomModal";
import { authFetch } from "@/lib/api";

export interface SpendingBudgetTopUpSnapshot {
  account: string;
  cycleStart: string;
  available: number;
  currentDailyLimit: number;
  daysRemaining: number;
  remainingBudget: number;
  budgetAfterSpending: number;
}

interface SpendingBudgetTopUpModalProps extends SpendingBudgetTopUpSnapshot {
  formatRupiah: (amount: number) => string;
  onClose: () => void;
  onSuccess: () => void;
}

export function SpendingBudgetTopUpModal({
  account, cycleStart, available, currentDailyLimit, daysRemaining, remainingBudget, budgetAfterSpending,
  formatRupiah, onClose, onSuccess,
}: SpendingBudgetTopUpModalProps) {
  const [amount, setAmount] = useState("");
  const requestId = useRef<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const nominal = Number(amount);
  const validAmount = Number.isSafeInteger(nominal) && nominal > 0 && nominal <= available;
  const projectedDailyLimit = validAmount
    ? Math.floor(Math.min(remainingBudget + available, Math.max(0, budgetAfterSpending + nominal)) / daysRemaining)
    : nominal === 0 ? currentDailyLimit : null;
  const sliderStep = available < 1_000 ? 1 : available < 10_000 ? 100 : 1_000;
  const sliderMax = Math.ceil(available / sliderStep);
  const sliderValue = nominal >= available ? sliderMax : Math.min(sliderMax - 1, Math.round(nominal / sliderStep));

  const changeAmount = (value: string) => {
    setAmount(value);
    requestId.current = null;
    setError("");
  };

  return (
    <CustomModal isOpen onClose={() => { if (!saving) onClose(); }} title="Tambah anggaran belanja" subtitle={account} maxWidth="form">
      <form className="space-y-4" onSubmit={async (event) => {
        event.preventDefault();
        if (!validAmount || saving) return;
        setSaving(true);
        setError("");
        try {
          const id = requestId.current ??= crypto.randomUUID();
          const response = await authFetch("/api/v1/analytics/spending-budget/top-up", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ account, cycle_start: cycleStart, amount: nominal, request_id: id }),
          });
          if (!response.ok) {
            const data = await response.json().catch(() => null);
            throw new Error(typeof data?.detail === "string" ? data.detail : "Anggaran gagal ditambah. Coba lagi.");
          }
          onSuccess();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Anggaran gagal ditambah. Coba lagi.");
        } finally {
          setSaving(false);
        }
      }}>
        <dl className="luma-inset rounded-2xl p-4">
          <dt className="text-sm text-luma-smoke">Saldo di luar anggaran</dt>
          <dd className="mt-1 text-xl font-semibold tabular-nums">{formatRupiah(available)}</dd>
        </dl>
        <div className="space-y-2">
          <label htmlFor="spending-budget-amount" className="block text-sm font-medium">Nominal tambahan</label>
          <CurrencyInput id="spending-budget-amount" value={amount} disabled={saving} onChange={changeAmount} />
          <div>
            <input
              type="range"
              min={0}
              max={sliderMax}
              step={1}
              value={sliderValue}
              onChange={(event) => changeAmount(String(Math.min(available, event.target.valueAsNumber * sliderStep)))}
              disabled={saving}
              aria-label="Geser nominal tambahan"
              aria-valuetext={formatRupiah(Math.min(nominal, available))}
              className="tillfold-range block w-full cursor-pointer disabled:cursor-wait"
            />
            <div className="flex justify-between text-xs tabular-nums text-luma-smoke" aria-hidden="true">
              <span>{formatRupiah(0)}</span>
              <span>{formatRupiah(available)}</span>
            </div>
          </div>
          {nominal > available && <p className="text-sm text-luma-coral">Maksimal {formatRupiah(available)}.</p>}
          {error && <p role="alert" className="text-sm text-luma-coral">{error}</p>}
        </div>
        <section className="luma-inset space-y-2 rounded-2xl p-4" aria-labelledby="top-up-daily-preview">
          <h3 id="top-up-daily-preview" className="text-sm font-medium">Perkiraan batas belanja harian</h3>
          <dl className="grid grid-cols-2 gap-3 tabular-nums">
            <div className="min-w-0">
              <dt className="text-xs text-luma-smoke">Sekarang</dt>
              <dd className="mt-1 text-base font-semibold [overflow-wrap:anywhere]">{formatRupiah(currentDailyLimit)}<span className="text-xs font-normal text-luma-smoke"> / hari</span></dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs text-luma-smoke">Setelah ditambah</dt>
              <dd aria-live="polite" className="mt-1 text-base font-semibold [overflow-wrap:anywhere]">
                {projectedDailyLimit === null ? "—" : <>{formatRupiah(projectedDailyLimit)}<span className="text-xs font-normal text-luma-smoke"> / hari</span></>}
              </dd>
            </div>
          </dl>
          <p className="text-xs text-luma-smoke">Dihitung untuk {daysRemaining} hari tersisa di siklus ini.</p>
        </section>
        <div className="ui-dialog-actions">
          <button type="button" onClick={onClose} disabled={saving} className="luma-action-secondary">Batal</button>
          <button type="submit" disabled={saving || !validAmount} className="luma-action-primary">
            {saving ? "Menyimpan…" : "Tambah anggaran"}
          </button>
        </div>
      </form>
    </CustomModal>
  );
}

"use client";

import { useState } from "react";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import { CustomModal } from "@/components/ui/CustomModal";
import { authFetch } from "@/lib/api";

interface SpendingBudgetTopUpModalProps {
  account: string;
  cycleStart: string;
  available: number;
  formatRupiah: (amount: number) => string;
  onClose: () => void;
  onSuccess: () => void;
}

export function SpendingBudgetTopUpModal({ account, cycleStart, available, formatRupiah, onClose, onSuccess }: SpendingBudgetTopUpModalProps) {
  const [amount, setAmount] = useState("");
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const nominal = Number(amount);
  const validAmount = Number.isSafeInteger(nominal) && nominal > 0 && nominal <= available;

  return (
    <CustomModal isOpen onClose={() => { if (!saving) onClose(); }} title="Tambah anggaran belanja" subtitle={account} maxWidth="form">
      <form className="space-y-4" onSubmit={async (event) => {
        event.preventDefault();
        if (!validAmount || saving) return;
        setSaving(true);
        setError("");
        try {
          const response = await authFetch("/api/v1/analytics/spending-budget/top-up", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ account, cycle_start: cycleStart, amount: nominal, request_id: requestId }),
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
          <CurrencyInput id="spending-budget-amount" value={amount} disabled={saving} onChange={(value) => {
            setAmount(value);
            setRequestId(crypto.randomUUID());
            setError("");
          }} />
          {nominal > available && <p className="text-sm text-luma-coral">Maksimal {formatRupiah(available)}.</p>}
          {error && <p role="alert" className="text-sm text-luma-coral">{error}</p>}
        </div>
        <p className="text-sm text-luma-smoke">Saldo ini dimasukkan ke anggaran siklus berjalan.</p>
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

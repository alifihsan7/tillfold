import React, { useEffect, useMemo, useState } from "react";
import { ArrowDown } from "@/components/icons";
import { CustomModal } from "@/components/ui/CustomModal";
import { CustomSelect, SelectOption } from "@/components/ui/CustomSelect";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import { AmountSlider } from "@/components/ui/AmountSlider";
import { PocketItem, transferPocketBalance } from "@/lib/api";

export type JagoPocketItem = PocketItem;

export interface TransferPocketModalProps {
  isOpen: boolean;
  onClose: () => void;
  accountId?: number;
  accountName?: string;
  pockets: PocketItem[];
  initialSourcePocketId?: number;
  initialTargetPocketId?: number;
  formatRupiah: (val: number) => string;
  onSuccess: () => void;
}

export function TransferPocketModal({
  isOpen,
  onClose,
  accountId,
  accountName,
  pockets,
  initialSourcePocketId,
  initialTargetPocketId,
  formatRupiah,
  onSuccess,
}: TransferPocketModalProps) {
  const sortedPockets = useMemo(() => {
    return [...pockets].sort((a, b) => {
      if (a.slug === "utama" || a.slug.startsWith("utama-")) return -1;
      if (b.slug === "utama" || b.slug.startsWith("utama-")) return 1;
      return a.name.localeCompare(b.name);
    });
  }, [pockets]);

  const defaultSource = useMemo(() => {
    if (initialSourcePocketId && sortedPockets.some((p) => p.id === initialSourcePocketId)) {
      return String(initialSourcePocketId);
    }
    const utama = sortedPockets.find((p) => p.slug === "utama" || p.slug.startsWith("utama-"));
    return utama ? String(utama.id) : sortedPockets[0] ? String(sortedPockets[0].id) : "";
  }, [initialSourcePocketId, sortedPockets]);

  const defaultTarget = useMemo(() => {
    if (initialTargetPocketId && sortedPockets.some((p) => p.id === initialTargetPocketId)) {
      return String(initialTargetPocketId);
    }
    const candidate = sortedPockets.find((p) => String(p.id) !== defaultSource);
    return candidate ? String(candidate.id) : "";
  }, [initialTargetPocketId, defaultSource, sortedPockets]);

  const [fromPocketId, setFromPocketId] = useState<string>(defaultSource);
  const [toPocketId, setToPocketId] = useState<string>(defaultTarget);
  const [amount, setAmount] = useState<string>("");
  const [note, setNote] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFromPocketId(defaultSource);
      setToPocketId(defaultTarget);
      setAmount("");
      setNote("");
      setError(null);
    }
  }, [isOpen, defaultSource, defaultTarget]);

  const sourcePocket = sortedPockets.find((p) => String(p.id) === fromPocketId);
  const targetPocket = sortedPockets.find((p) => String(p.id) === toPocketId);

  const sourceBalance = sourcePocket?.balance ?? sourcePocket?.remaining_amount ?? 0;
  const targetBalance = targetPocket?.balance ?? targetPocket?.remaining_amount ?? 0;

  const numericAmount = useMemo(() => {
    const raw = amount.replace(/[^\d]/g, "");
    return raw ? parseInt(raw, 10) : 0;
  }, [amount]);
  const validAmount = Number.isSafeInteger(numericAmount) && numericAmount > 0 && numericAmount <= sourceBalance;

  const sourceOptions: SelectOption[] = useMemo(() => {
    return sortedPockets.map((p) => ({
      value: String(p.id),
      label: p.name,
      description: `Saldo: ${formatRupiah(p.balance ?? p.remaining_amount ?? 0)}`,
    }));
  }, [sortedPockets, formatRupiah]);

  const targetOptions: SelectOption[] = useMemo(() => {
    return sortedPockets.map((p) => ({
      value: String(p.id),
      label: p.name,
      description: `Saldo: ${formatRupiah(p.balance ?? p.remaining_amount ?? 0)}${
        p.target_amount > 0 ? ` · Target: ${formatRupiah(p.target_amount)}` : ""
      }`,
    }));
  }, [sortedPockets, formatRupiah]);

  const handleSwap = () => {
    setFromPocketId(toPocketId);
    setToPocketId(fromPocketId);
    setError(null);
  };

  const handleSetMax = () => {
    if (sourceBalance > 0) {
      setAmount(String(sourceBalance));
      setError(null);
    }
  };

  const changeAmount = (value: string) => {
    setAmount(value);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);

    if (!fromPocketId || !toPocketId) {
      setError("Pilih kantong asal dan kantong tujuan");
      return;
    }

    if (fromPocketId === toPocketId) {
      setError("Kantong asal dan kantong tujuan tidak boleh sama");
      return;
    }

    if (!Number.isSafeInteger(numericAmount) || numericAmount <= 0) {
      setError("Nominal pindah saldo harus lebih besar dari 0");
      return;
    }

    if (numericAmount > sourceBalance) {
      setError(
        `Saldo ${sourcePocket?.name || "kantong asal"} tidak mencukupi (${formatRupiah(sourceBalance)})`
      );
      return;
    }

    setLoading(true);
    try {
      await transferPocketBalance({
        account_id: accountId,
        from_pocket_id: Number(fromPocketId),
        to_pocket_id: Number(toPocketId),
        amount: numericAmount,
        note: note.trim() || undefined,
      });

      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal memindahkan saldo kantong";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <CustomModal
      isOpen={isOpen}
      onClose={() => {
        if (!loading) onClose();
      }}
      title="Pindah saldo kas"
      subtitle={
        accountName
          ? `Alokasikan saldo kas fisik antar-kantong di ${accountName}`
          : "Pindah dana kas riil antar sub-kantong"
      }
      maxWidth="form"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="p-3.5 bg-luma-coral/10 border border-luma-coral/30 rounded-2xl text-luma-coral text-xs leading-relaxed"
          >
            {error}
          </div>
        )}

        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:items-end">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-luma-secondary">
                Dari kantong
              </label>
              {sourcePocket && (
                <span className="text-xs text-luma-smoke tabular-nums">
                  Saldo:{" "}
                  <strong className="text-luma-ivory font-medium">
                    {formatRupiah(sourceBalance)}
                  </strong>
                </span>
              )}
            </div>
            <CustomSelect
              label="Dari kantong"
              value={fromPocketId}
              onChange={(val) => {
                setFromPocketId(val);
                setError(null);
              }}
              options={sourceOptions}
              disabled={loading}
              placeholder="Pilih kantong sumber"
            />
          </div>

          <div className="flex justify-center md:pb-0.5">
            <button
              type="button"
              onClick={handleSwap}
              disabled={loading}
              title="Tukar kantong asal dan tujuan"
              className="p-2 rounded-full bg-white/[0.04] border border-luma-smokeline hover:bg-white/[0.08] hover:border-white/[0.2] text-luma-smoke hover:text-luma-ivory transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              <ArrowDown className="w-3.5 h-3.5 md:-rotate-90" aria-hidden="true" />
              <span className="sr-only">Tukar posisi kantong</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-luma-secondary">
                Ke kantong
              </label>
              {targetPocket && (
                <span className="text-xs text-luma-smoke tabular-nums">
                  Saldo:{" "}
                  <strong className="text-luma-ivory font-medium">
                    {formatRupiah(targetBalance)}
                  </strong>
                  {targetPocket.target_amount > 0 && (
                    <span className="text-luma-smoke">
                      {" "}
                      / Target {formatRupiah(targetPocket.target_amount)}
                    </span>
                  )}
                </span>
              )}
            </div>
            <CustomSelect
              label="Ke kantong"
              value={toPocketId}
              onChange={(val) => {
                setToPocketId(val);
                setError(null);
              }}
              options={targetOptions}
              disabled={loading}
              placeholder="Pilih kantong tujuan"
            />
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 md:items-start">
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between">
              <label htmlFor="pocket-transfer-amount" className="text-xs font-semibold text-luma-secondary">
                Nominal
              </label>
              {sourceBalance > 0 && (
                <button
                  type="button"
                  onClick={handleSetMax}
                  disabled={loading}
                  className="luma-text-action !min-h-0 !py-0"
                >
                  Pindah semua ({formatRupiah(sourceBalance)})
                </button>
              )}
            </div>
            <CurrencyInput
              id="pocket-transfer-amount"
              value={amount}
              onChange={changeAmount}
              disabled={loading}
              placeholder="0"
              required
              accent="amber"
              quickAmounts={[50000, 100000, 200000, 500000]}
            />
            <AmountSlider amount={numericAmount} maximum={sourceBalance} onChange={changeAmount}
              disabled={loading || fromPocketId === toPocketId} formatRupiah={formatRupiah} />
            {numericAmount > Math.max(0, sourceBalance) && (
              <p className="text-xs text-luma-coral">Maksimal {formatRupiah(Math.max(0, sourceBalance))}.</p>
            )}
          </div>

          {validAmount && sourcePocket && targetPocket && fromPocketId !== toPocketId && (
            <div className="p-3.5 rounded-2xl luma-inset space-y-2">
              <span className="text-xs text-luma-smoke font-medium block">
                Saldo setelah dipindah
              </span>
              <div className="grid grid-cols-2 gap-3 text-xs tabular-nums">
                <div className="bg-obsidian-panel/60 p-2.5 rounded-xl border border-white/[0.04]">
                  <span className="text-luma-smoke block truncate">{sourcePocket.name}</span>
                  <span
                    className={`font-semibold block mt-0.5 ${
                      sourceBalance - numericAmount < 0 ? "text-luma-coral" : "text-luma-ivory"
                    }`}
                  >
                    {formatRupiah(sourceBalance - numericAmount)}
                  </span>
                </div>
                <div className="bg-obsidian-panel/60 p-2.5 rounded-xl border border-white/[0.04]">
                  <span className="text-luma-smoke block truncate">{targetPocket.name}</span>
                  <span className="font-semibold text-luma-sage block mt-0.5">
                    {formatRupiah(targetBalance + numericAmount)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pocket-transfer-note" className="text-xs font-semibold text-luma-secondary">
            Catatan (opsional)
          </label>
          <input
            id="pocket-transfer-note"
            type="text"
            maxLength={255}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={loading}
            placeholder="Contoh: Alokasi iuran bulanan gym"
            className="w-full bg-obsidian-panel border border-luma-smokeline rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm text-luma-ivory placeholder-luma-smoke focus:outline-none focus:border-luma-ember transition"
          />
        </div>

        <div className="ui-dialog-actions">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="luma-action-secondary"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={loading || !validAmount || !sourcePocket || !targetPocket || fromPocketId === toPocketId}
            className="luma-action-primary"
          >
            {loading ? (
              <span>Memproses...</span>
            ) : (
              <>
                <span>Pindah saldo</span>
              </>
            )}
          </button>
        </div>
      </form>
    </CustomModal>
  );
}

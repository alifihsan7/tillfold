import React, { useEffect, useState } from "react";
import { CheckCircle2, Landmark, Unlink } from "@/components/icons";
import { CustomModal } from "@/components/ui/CustomModal";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import {
  PocketItem,
  PocketsSummaryResponse,
  linkPocketBill,
  updatePockets,
} from "@/lib/api";

export type JagoPocketItem = PocketItem;
export type JagoPocketsSummaryResponse = PocketsSummaryResponse;
export const updateJagoPockets = updatePockets;

export interface EditPocketsModalProps {
  accountId?: number;
  isOpen: boolean;
  pockets: PocketItem[];
  formatRupiah: (val: number) => string;
  onClose: () => void;
  onSuccess: (updated: PocketsSummaryResponse) => void;
  onUnlinked: (pocket: PocketItem, updated: PocketsSummaryResponse) => void;
}

export type EditJagoPocketsModalProps = EditPocketsModalProps;

export function EditPocketsModal({
  accountId,
  isOpen,
  pockets,
  formatRupiah,
  onClose,
  onSuccess,
  onUnlinked,
}: EditPocketsModalProps) {
  const [targets, setTargets] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [unlinkingId, setUnlinkingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = loading || unlinkingId !== null;

  useEffect(() => {
    if (isOpen) return;
    setTargets({});
    setError(null);
  }, [isOpen]);

  const targetInput = (pocket: PocketItem) => targets[pocket.slug] ?? String(pocket.target_amount ?? 0);

  const totalDraft = pockets.reduce((sum, p) => {
    const raw = targetInput(p).replace(/[^\d]/g, "");
    return sum + (raw ? parseInt(raw, 10) : 0);
  }, 0);

  const handleUnlink = async (pocket: PocketItem) => {
    if (busy) return;
    setUnlinkingId(pocket.id);
    setError(null);
    try {
      const updated = await linkPocketBill(pocket.id, null);
      onUnlinked(pocket, updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal melepas tautan tagihan.");
    } finally {
      setUnlinkingId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);

    if (pockets.length === 0) {
      setError("Belum ada sub-kantong yang dapat diperbarui");
      return;
    }

    const payload = pockets
      .filter((p) => !p.subscription_id)
      .map((p) => {
        const raw = targetInput(p).replace(/[^\d]/g, "");
        const amount = raw ? parseInt(raw, 10) : 0;
        if (Number.isNaN(amount) || amount < 0) {
          throw new Error(`Nominal target ${p.name} tidak valid`);
        }
        return {
          id: p.id,
          slug: p.slug,
          target_amount: amount,
        };
      });

    setLoading(true);
    try {
      const updated = await updatePockets(payload, accountId);
      onSuccess(updated);
      onClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat memperbarui target kantong";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <CustomModal
      isOpen={isOpen}
      onClose={() => { if (!busy) onClose(); }}
      title="Atur target kantong"
      subtitle="Target adalah patokan. Dana yang sudah dialokasikan tetap sama."
      icon={<Landmark className="w-5 h-5 text-luma-smoke" />}
      accent="amber"
      maxWidth="form"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div role="alert" className="p-3 bg-luma-coral/10 rounded-2xl text-luma-coral text-xs">
            {error}
          </div>
        )}

        <div className="grid gap-3 md:grid-cols-2">
          {pockets.map((pocket) => (
            <fieldset
              disabled={busy}
              key={pocket.slug}
              className="luma-inset rounded-2xl p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={`pocket-target-${pocket.slug}`}
                  className="text-xs font-semibold text-luma-secondary"
                >
                  {pocket.name}
                </label>
                <span className="text-xs font-sans text-luma-smoke tabular-nums">
                  Saldo kas:{" "}
                  <strong className="text-luma-ivory font-medium">
                    {formatRupiah(pocket.balance ?? pocket.remaining_amount ?? 0)}
                  </strong>
                </span>
              </div>
              <CurrencyInput
                id={`pocket-target-${pocket.slug}`}
                value={targetInput(pocket)}
                disabled={!!pocket.subscription_id || busy}
                onChange={(raw) =>
                  setTargets((prev) => ({ ...prev, [pocket.slug]: raw }))
                }
                placeholder="0"
                accent="amber"
              />
              {pocket.subscription_id ? (
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <p className="text-xs text-luma-smoke">
                    Target mengikuti {pocket.subscription_name || "tagihan terhubung"}.
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleUnlink(pocket)}
                    aria-label={`Lepas tautan ${pocket.name}`}
                    className="luma-action-secondary"
                  >
                    <Unlink className="size-4" aria-hidden="true" />
                    {unlinkingId === pocket.id ? "Melepas…" : "Lepas tautan"}
                  </button>
                </div>
              ) : pocket.slug === "utama" || pocket.slug.startsWith("utama-") ? (
                <p className="text-xs text-luma-smoke">
                  Kantong Utama adalah kas bebas yang belum dialokasikan. Targetnya boleh 0.
                </p>
              ) : null}
            </fieldset>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 px-1 text-xs font-sans">
          <span className="text-luma-smoke">Total target komitmen</span>
          <span className="font-semibold text-luma-ivory tabular-nums">
            {formatRupiah(totalDraft)}
          </span>
        </div>

        <div className="flex justify-end gap-3 pt-3 mt-5">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="luma-action-secondary"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={busy || pockets.every((pocket) => !!pocket.subscription_id)}
            className="luma-action-primary"
          >
            {loading ? (
              "Menyimpan..."
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                Simpan target
              </>
            )}
          </button>
        </div>
      </form>
    </CustomModal>
  );
}

export const EditJagoPocketsModal = EditPocketsModal;
export const EditOperationalPocketsModal = EditPocketsModal;
export default EditPocketsModal;

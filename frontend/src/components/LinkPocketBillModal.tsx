import React, { useEffect, useState } from "react";
import { Link2, Unlink } from "@/components/icons";
import { getPocketBills, linkPocketBill, PocketItem, PocketsSummaryResponse, PocketBill } from "@/lib/api";
import { CustomModal } from "./ui/CustomModal";
import { CustomSelect } from "./ui/CustomSelect";

export interface LinkPocketBillModalProps {
  pockets: PocketItem[];
  initialPocketId: number;
  accountName: string;
  formatRupiah: (value: number) => string;
  onClose: () => void;
  onSuccess: (data: PocketsSummaryResponse, subscriptionId: number | null) => void;
}

export function LinkPocketBillModal({ pockets, initialPocketId, accountName, formatRupiah, onClose, onSuccess }: LinkPocketBillModalProps) {
  const [pocketId, setPocketId] = useState(initialPocketId);
  const pocket = pockets.find(item => item.id === pocketId);
  const [billId, setBillId] = useState(String(pocket?.subscription_id ?? ""));
  const [bills, setBills] = useState<PocketBill[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savingAction, setSavingAction] = useState<"link" | "unlink" | null>(null);
  const saving = savingAction !== null;
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setLoadError(null);
    getPocketBills().then(data => { if (current) setBills(data); })
      .catch(err => { if (current) setLoadError(err instanceof Error ? err.message : "Gagal memuat tagihan."); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [retry]);

  const used = new Set(pockets.filter(item => item.id !== pocketId).map(item => item.subscription_id));
  const eligible = bills.filter(bill => bill.is_active && bill.account.trim().toLowerCase() === accountName.trim().toLowerCase() && !used.has(bill.id));
  const selectedBill = eligible.find(bill => String(bill.id) === billId);
  const choices = eligible.map(bill => ({
    value: String(bill.id), label: `${bill.name} · ${formatRupiah(bill.amount)} / ${bill.billing_type === "exact_date" ? "periode" : bill.billing_cycle === "yearly" ? "tahun" : "bulan"}`,
  }));
  if (pocket?.subscription_id && !eligible.some(bill => bill.id === pocket.subscription_id)) {
    choices.push({ value: String(pocket.subscription_id), label: `${pocket.subscription_name || "Tagihan terhubung"} · tidak aktif / tidak tersedia` });
  }
  const save = async (subscriptionId: number | null) => {
    if (!pocket || saving) return;
    setSavingAction(subscriptionId === null ? "unlink" : "link");
    setError(null);
    try {
      const data = await linkPocketBill(pocket.id, subscriptionId);
      onSuccess(data, subscriptionId);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan hubungan tagihan.");
      setSavingAction(null);
    }
  };

  return <CustomModal isOpen onClose={() => { if (!saving) onClose(); }} title={pocket?.subscription_id ? "Atur tagihan" : "Hubungkan tagihan"} subtitle={`Rekening induk: ${accountName}`} icon={<Link2 className="w-5 h-5 text-luma-smoke" />} maxWidth="form">
    <form onSubmit={event => {
      event.preventDefault();
      if (!loading && !loadError && selectedBill && selectedBill.id !== pocket?.subscription_id) {
        void save(selectedBill.id);
      }
    }} className="space-y-4">
      {error && <p role="alert" className="text-sm text-luma-coral">{error}</p>}
      <fieldset disabled={saving}>
        <legend className="text-xs text-luma-smoke font-medium mb-2">Kantong</legend>
        <CustomSelect value={String(pocketId)} disabled={saving} options={pockets.map(item => ({ value: String(item.id), label: item.name }))} onChange={value => {
          const next = pockets.find(item => item.id === Number(value));
          setPocketId(Number(value));
          setBillId(String(next?.subscription_id ?? ""));
          setError(null);
        }} />
      </fieldset>
      {loading ? <p role="status" className="text-sm text-luma-smoke">Memuat tagihan…</p> : loadError ? <div role="alert" className="space-y-2 text-sm text-luma-coral">
        <p>{loadError}</p><button type="button" onClick={() => setRetry(value => value + 1)} className="px-3 border border-luma-smokeline">Coba lagi</button>
      </div> : <fieldset disabled={saving}>
        <legend className="text-xs text-luma-smoke font-medium mb-2">Tagihan</legend>
        <CustomSelect label="Tagihan" value={billId} onChange={setBillId} disabled={saving || choices.length === 0} options={choices} placeholder="Pilih tagihan" />
        {eligible.length === 0 && <p className="text-xs text-luma-smoke mt-2">Belum ada tagihan aktif yang tersedia untuk {accountName}. Buat atau atur rekening tagihan di halaman Tagihan.</p>}
      </fieldset>}
      <p className="text-sm text-luma-smoke">Hanya tagihan aktif dari rekening yang sama yang bisa dihubungkan. Satu tagihan untuk satu kantong. Target komitmen otomatis mengikuti nominal per tagihan.</p>
      {pocket?.subscription_id && <p className="text-xs text-luma-smoke">Setelah tautan dilepas, target bisa diatur manual. Alokasi kantong tetap sama.</p>}
      <div className="flex flex-wrap items-center justify-end gap-2 pt-4">
        {pocket?.subscription_id && (
          <button type="button" disabled={saving} onClick={() => void save(null)} className="luma-action-secondary mr-auto">
            <Unlink className="size-4" aria-hidden="true" />
            {savingAction === "unlink" ? "Melepas…" : "Lepas tautan"}
          </button>
        )}
        <button type="button" disabled={saving} onClick={onClose} className="luma-action-secondary">Tutup</button>
        <button type="submit" disabled={saving || loading || !!loadError || !selectedBill || selectedBill.id === pocket?.subscription_id} className="luma-action-primary">
          {savingAction === "link" ? "Menyimpan…" : "Simpan hubungan"}
        </button>
      </div>
    </form>
  </CustomModal>;
}

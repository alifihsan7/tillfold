"use client";

import { useEffect, useState } from "react";
import { authFetch } from "@/lib/api";
import { CustomModal } from "./ui/CustomModal";
import { CustomSelect } from "./ui/CustomSelect";

interface PayrollAccounts {
  source_account: string;
  pocket_account: string;
}

export function PayrollAccountsModal({ accounts, onClose, onSaved }: {
  accounts: string[];
  onClose: () => void;
  onSaved: (sourceAccount: string) => void;
}) {
  const [selection, setSelection] = useState<PayrollAccounts | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const options = accounts.map(name => ({ label: name, value: name }));
  const valid = selection && accounts.includes(selection.source_account) && accounts.includes(selection.pocket_account);

  useEffect(() => {
    const controller = new AbortController();
    void authFetch("/api/v1/paycheck/config?include_buckets=false", { signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error("Pengaturan rekening gaji gagal dimuat.");
      const { config } = await response.json();
      if (!controller.signal.aborted) setSelection({ source_account: config.source_account, pocket_account: config.pocket_account });
    }).catch(() => {
      if (!controller.signal.aborted) setError("Pengaturan rekening gaji gagal dimuat.");
    });
    return () => controller.abort();
  }, []);

  return (
    <CustomModal isOpen title="Atur rekening gaji" subtitle="Pilih rekening penerima gaji dan rekening belanja harian." maxWidth="form"
      onClose={() => { if (!saving) onClose(); }}>
      <form className="space-y-4" onSubmit={async event => {
        event.preventDefault();
        if (!valid || saving) return;
        setSaving(true);
        setError("");
        try {
          const response = await authFetch("/api/v1/paycheck/config/accounts", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(selection),
          });
          const data = await response.json().catch(() => null);
          if (!response.ok) throw new Error(typeof data?.detail === "string" ? data.detail : "Rekening gagal disimpan.");
          onSaved(data.source_account);
        } catch (err) {
          setError(err instanceof Error ? err.message : "Rekening gagal disimpan.");
        } finally {
          setSaving(false);
        }
      }}>
        {error && <p role="alert" className="text-sm text-luma-coral">{error}</p>}
        {selection ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-medium">Rekening penerima gaji</p>
              <CustomSelect label="Rekening penerima gaji" options={options} value={selection.source_account} disabled={saving}
                placeholder="Pilih rekening" onChange={value => setSelection({ ...selection, source_account: value })} />
            </div>
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-medium">Rekening belanja harian</p>
              <CustomSelect label="Rekening belanja harian" options={options} value={selection.pocket_account} disabled={saving}
                placeholder="Pilih rekening" onChange={value => setSelection({ ...selection, pocket_account: value })} />
            </div>
          </div>
        ) : !error && <p role="status" className="text-sm text-luma-smoke">Memuat rekening…</p>}
        <div className="ui-dialog-actions">
          <button type="button" onClick={onClose} disabled={saving} className="luma-action-secondary">Batal</button>
          <button type="submit" disabled={!valid || saving} className="luma-action-primary">{saving ? "Menyimpan…" : "Simpan rekening"}</button>
        </div>
      </form>
    </CustomModal>
  );
}

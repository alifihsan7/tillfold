"use client";

import { useEffect, useRef, useState } from "react";
import type { AccountItem } from "@/lib/accounts";
import { authFetch } from "@/lib/api";
import { Button, ChoiceGroup, Chip, Dialog, Field } from "@/ui";
import { errorText, groupDigits, parseAmount } from "./amount";
import { Bone } from "@/ui/Skeleton";
import styles from "./dialogs.module.css";

export const accountPurposes = [
  { value: "gajian", label: "Gajian" },
  { value: "operasional", label: "Operasional" },
  { value: "tagihan", label: "Tagihan & autodebet" },
  { value: "tabungan", label: "Tabungan" },
  { value: "darurat", label: "Dana darurat" },
  { value: "investasi", label: "Investasi" },
  { value: "ewallet", label: "E-wallet" },
];

const defaultColor = "amberGold";

export function AccountDialog({ account, onClose, onSaved }: {
  account?: AccountItem | null; onClose: () => void; onSaved: (account?: AccountItem) => void;
}) {
  const [name, setName] = useState(account?.name ?? "");
  const [purpose, setPurpose] = useState(account?.type || "operasional");
  const [opening, setOpening] = useState("");
  const [minimum, setMinimum] = useState(account?.minimum_balance ? groupDigits(account.minimum_balance) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    if (!name.trim()) { setError("Nama rekening wajib diisi."); return; }
    setBusy(true);
    setError("");
    try {
      const response = await authFetch(account?.id ? `/api/v1/accounts/${account.id}` : "/api/v1/accounts", {
        method: account?.id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(account?.id
          ? { name: name.trim(), type: purpose, tag: account.tag || undefined, color: account.color || defaultColor, minimum_balance: parseAmount(minimum) }
          : { name: name.trim(), type: purpose, color: defaultColor, initial_balance: parseAmount(opening), minimum_balance: parseAmount(minimum) }),
      });
      if (!response.ok) throw new Error(await errorText(response, "Rekening gagal disimpan."));
      onSaved(account?.id ? await response.json() : undefined);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Rekening gagal disimpan.");
      setBusy(false);
    }
  };

  return (
    <Dialog title={account ? "Ubah rekening" : "Tambah rekening"}
      subtitle={account ? account.name : "Rekening bank, dompet digital, atau investasi."}
      onClose={onClose} onSubmit={save} error={error}
      footer={<>
        <Button variant="soft" size="lg" onClick={onClose}>Batal</Button>
        <Button variant="ink" size="lg" type="submit" disabled={busy}>{account ? "Simpan perubahan" : "Simpan rekening"}</Button>
      </>}>
      <Field label="Nama rekening" placeholder="Misal: BCA, SeaBank, GoPay" value={name}
        onChange={(event) => { setName(event.target.value); setError(""); }} />
      <ChoiceGroup label="Dipakai untuk">
        {accountPurposes.map((option) => (
          <Chip key={option.value} selected={purpose === option.value} onClick={() => setPurpose(option.value)}>{option.label}</Chip>
        ))}
      </ChoiceGroup>
      {!account && <>
        <Field label="Saldo awal (Rp)" inputMode="numeric" placeholder="0" value={opening}
          onChange={(event) => setOpening(groupDigits(event.target.value))} />
        <p className={styles.hint}>Saldo awal dicatat terpisah, jadi tidak dihitung sebagai pemasukan.</p>
      </>}
      <Field label="Saldo minimal (Rp)" inputMode="numeric" placeholder="0" value={minimum}
        onChange={(event) => setMinimum(groupDigits(event.target.value))} />
      <p className={styles.hint}>Saldo mengendap yang ditahan bank. Isi 0 kalau tidak ada.</p>
    </Dialog>
  );
}

interface Snapshot { account: string; balance: number; latest_transaction_id: number }

export function ReconcileDialog({ accountId, formatRupiah, onClose, onSaved }: {
  accountId: number; formatRupiah: (value: number) => string; onClose: () => void; onSaved: () => void;
}) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [amount, setAmount] = useState("");
  const [negative, setNegative] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // One key per loaded balance so a double submit never books the adjustment twice.
  const requestKey = useRef("");

  useEffect(() => {
    const request = new AbortController();
    authFetch(`/api/v1/accounts/${accountId}/reconciliation`, { signal: request.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(await errorText(response, "Saldo gagal dimuat."));
        const data: Snapshot = await response.json();
        requestKey.current = crypto.randomUUID();
        setSnapshot(data);
        setNegative(data.balance < 0);
        setAmount(groupDigits(Math.abs(data.balance)));
      })
      .catch((failure) => { if (!request.signal.aborted) setError(failure instanceof Error ? failure.message : "Saldo gagal dimuat."); });
    return () => request.abort();
  }, [accountId]);

  const actual = parseAmount(amount) * (negative ? -1 : 1);
  const difference = snapshot ? actual - snapshot.balance : 0;

  const save = async () => {
    if (!snapshot || busy) return;
    if (!difference) { onClose(); return; }
    if (!note.trim()) { setError("Tulis catatan penyesuaian dulu."); return; }
    setBusy(true);
    setError("");
    try {
      const response = await authFetch(`/api/v1/accounts/${accountId}/reconciliation`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          request_key: requestKey.current, actual_balance: actual, expected_balance: snapshot.balance,
          latest_transaction_id: snapshot.latest_transaction_id, note: note.trim(),
        }),
      });
      if (!response.ok) throw new Error(await errorText(response, "Penyesuaian gagal disimpan."));
      onSaved();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Penyesuaian gagal disimpan.");
      setBusy(false);
    }
  };

  return (
    <Dialog title="Cocokkan saldo" subtitle={snapshot?.account ?? "Memuat rekening"} onClose={onClose} onSubmit={save} error={error}
      footer={<>
        <Button variant="soft" size="lg" onClick={onClose}>Batal</Button>
        <Button variant="ink" size="lg" type="submit" disabled={!snapshot || busy}>{difference ? "Simpan penyesuaian" : "Selesai"}</Button>
      </>}>
      <dl className={styles.preview}>
        <div><dt>Saldo di Tillfold</dt><dd>{snapshot ? formatRupiah(snapshot.balance) : <Bone w={110} h={18} />}</dd></div>
        <div><dt>Selisih</dt><dd data-tone={difference < 0 ? "negative" : difference > 0 ? "positive" : undefined}>
          {difference ? `${difference > 0 ? "+" : "-"}${formatRupiah(Math.abs(difference))}` : "Sudah cocok"}
        </dd></div>
      </dl>
      <Field label="Saldo aktual di aplikasi bank (Rp)" inputMode="numeric" size="lg" value={amount} disabled={!snapshot}
        onChange={(event) => { setAmount(groupDigits(event.target.value)); setError(""); }} />
      <ChoiceGroup label="Tanda saldo">
        <Chip selected={!negative} onClick={() => setNegative(false)}>Positif</Chip>
        <Chip selected={negative} onClick={() => setNegative(true)}>Minus</Chip>
      </ChoiceGroup>
      <Field label="Catatan penyesuaian" placeholder="Contoh: biaya admin bulanan" value={note}
        onChange={(event) => { setNote(event.target.value); setError(""); }} />
      <p className={styles.hint}>Penyesuaian disimpan di riwayat sebagai transaksi penyesuaian saldo.</p>
    </Dialog>
  );
}

export interface MainAccounts { source_account: string; pocket_account: string }

export function MainAccountsDialog({ accounts, onClose, onSaved }: {
  accounts: string[]; onClose: () => void; onSaved: (choice: MainAccounts) => void;
}) {
  const [choice, setChoice] = useState<MainAccounts | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const request = new AbortController();
    authFetch("/api/v1/paycheck/config?include_buckets=false", { signal: request.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const { config } = await response.json();
        setChoice({ source_account: config.source_account, pocket_account: config.pocket_account });
      })
      .catch(() => { if (!request.signal.aborted) setError("Rekening utama gagal dimuat."); });
    return () => request.abort();
  }, []);

  const save = async () => {
    if (!choice || busy) return;
    if (!accounts.includes(choice.source_account) || !accounts.includes(choice.pocket_account)) {
      setError("Pilih rekening penerima gaji dan rekening belanja harian.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await authFetch("/api/v1/paycheck/config/accounts", {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(choice),
      });
      if (!response.ok) throw new Error(await errorText(response, "Rekening utama gagal disimpan."));
      onSaved(choice);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Rekening utama gagal disimpan.");
      setBusy(false);
    }
  };

  const picker = (label: string, key: keyof MainAccounts) => (
    <ChoiceGroup label={label}>
      {accounts.map((name) => (
        <Chip key={name} selected={choice?.[key] === name} disabled={!choice}
          onClick={() => choice && setChoice({ ...choice, [key]: name })}>{name}</Chip>
      ))}
    </ChoiceGroup>
  );

  return (
    <Dialog title="Rekening utama" onClose={onClose} onSubmit={save} error={error}
      footer={<>
        <Button variant="soft" size="lg" onClick={onClose}>Batal</Button>
        <Button variant="ink" size="lg" type="submit" disabled={!choice || busy}>Simpan</Button>
      </>}>
      {picker("Rekening penerima gaji", "source_account")}
      {picker("Rekening belanja harian", "pocket_account")}
      <p className={styles.hint}>Gaji yang masuk ke rekening penerima dibagi ke kantong. Batas harian dihitung dari rekening belanja.</p>
    </Dialog>
  );
}

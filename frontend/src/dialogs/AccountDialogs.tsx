"use client";

import { useEffect, useRef, useState } from "react";
import type { AccountItem } from "@/lib/accounts";
import { authFetch } from "@/lib/api";
import { Button, ChoiceGroup, Chip, Dialog, Field } from "@/ui";
import { errorText, groupDigits, parseAmount } from "./amount";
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
          ? { name: name.trim(), type: purpose, tag: account.tag || undefined, color: account.color || defaultColor }
          : { name: name.trim(), type: purpose, color: defaultColor, initial_balance: parseAmount(opening) }),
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
        <div><dt>Saldo di Tillfold</dt><dd>{snapshot ? formatRupiah(snapshot.balance) : "…"}</dd></div>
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

// The date input wants the user's own calendar day, not the UTC one.
const localDateString = (day: Date) =>
  `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;

// Reads Indonesian-style decimals such as "1.508,87" as well as "1508.87".
function parseDecimal(text: string) {
  const clean = text.trim().replace(/\s/g, "");
  const normal = clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean;
  const value = Number(normal);
  return normal && Number.isFinite(value) ? value : NaN;
}

const decimalText = (value: number, digits = 4, grouped = false) =>
  value.toLocaleString("id-ID", { maximumFractionDigits: digits, useGrouping: grouped });

export function FundDialog({ account, formatRupiah, onClose, onSaved }: {
  account: AccountItem; formatRupiah: (value: number) => string; onClose: () => void; onSaved: (message: string) => void;
}) {
  const fund = account.fund;
  const [name, setName] = useState(fund?.name ?? "");
  const [units, setUnits] = useState(fund ? decimalText(fund.units) : "");
  const [nav, setNav] = useState("");
  const [navDate, setNavDate] = useState(localDateString(new Date()));
  const [yieldText, setYieldText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const unitValue = parseDecimal(units);
  const navValue = parseDecimal(nav);
  const value = unitValue > 0 && navValue > 0 ? Math.round(unitValue * navValue) : null;
  const balance = fund?.value ?? account.current_balance ?? 0;

  const send = async (method: "PUT" | "DELETE") => {
    if (!account.id || busy) return;
    if (method === "PUT") {
      if (!name.trim()) return setError("Isi nama produk reksa dananya.");
      if (!(unitValue > 0)) return setError("Isi jumlah unit, misalnya 700,1234.");
      if (!(navValue > 0)) return setError("Isi NAB per unit, misalnya 1.508,87.");
      if (!fund && !yieldText.trim()) return setError("Isi perkiraan imbal hasil per tahun.");
    }
    const yieldValue = yieldText.trim() ? parseDecimal(yieldText) : null;
    if (yieldValue !== null && !Number.isFinite(yieldValue)) return setError("Imbal hasil harus berupa angka, misalnya 4,6.");
    setBusy(true);
    setError("");
    try {
      const response = await authFetch(`/api/v1/accounts/${account.id}/fund`, method === "PUT" ? {
        method, headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), units: unitValue, nav: navValue, nav_date: navDate, annual_yield: yieldValue }),
      } : { method });
      if (!response.ok) throw new Error(await errorText(response, "Reksa dana gagal disimpan."));
      onSaved(method === "PUT" ? `Saldo ${account.name} mengikuti ${name.trim()}.` : `${account.name} tidak lagi mengikuti NAB.`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Reksa dana gagal disimpan.");
      setBusy(false);
    }
  };

  return (
    <Dialog title={fund ? "Perbarui NAB" : "Atur reksa dana"} subtitle={account.name} onClose={onClose}
      onSubmit={() => send("PUT")} error={error}
      footer={<>
        {fund && <Button variant="soft" size="lg" disabled={busy} onClick={() => send("DELETE")}>Lepas reksa dana</Button>}
        <Button variant="soft" size="lg" onClick={onClose}>Batal</Button>
        <Button variant="ink" size="lg" type="submit" disabled={busy}>{busy ? "Menyimpan…" : "Simpan"}</Button>
      </>}>
      {fund && (
        <dl className={styles.preview}>
          <div><dt>NAB perkiraan hari ini</dt><dd>{decimalText(fund.estimated_nav, 2, true)}</dd></div>
          <div><dt>Imbal hasil dipakai</dt><dd>{decimalText(fund.annual_yield, 2)}% / tahun</dd></div>
        </dl>
      )}
      <Field label="Nama produk" placeholder="Contoh: Majoris Pasar Uang Syariah Indonesia" value={name}
        onChange={(event) => { setName(event.target.value); setError(""); }} />
      <div className={styles.pair}>
        <Field label="Jumlah unit" inputMode="decimal" placeholder="0,0000" value={units}
          onChange={(event) => { setUnits(event.target.value); setError(""); }} />
        <Field label="NAB per unit" inputMode="decimal" placeholder={fund ? decimalText(fund.estimated_nav, 2, true) : "1.508,87"} value={nav}
          onChange={(event) => { setNav(event.target.value); setError(""); }} />
      </div>
      <div className={styles.pair}>
        <Field label="Tanggal NAB" type="date" max={localDateString(new Date())} value={navDate}
          onChange={(event) => { setNavDate(event.target.value); setError(""); }} />
        <Field label="Imbal hasil per tahun (%)" inputMode="decimal" placeholder={fund ? "Hitung otomatis" : "4,6"} value={yieldText}
          onChange={(event) => { setYieldText(event.target.value); setError(""); }} />
      </div>
      <p className={styles.hint}>
        {value !== null ? `Saldo jadi ${formatRupiah(value)} (sekarang ${formatRupiah(balance)}). ` : ""}
        Unit dan NAB ada di aplikasi Bibit. Setelah ini saldo naik sendiri tiap hari mengikuti imbal hasil
        {fund ? ". Kosongkan imbal hasil agar dihitung dari NAB sebelumnya." : ", lalu perbarui NAB sesekali supaya tetap pas."}
      </p>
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

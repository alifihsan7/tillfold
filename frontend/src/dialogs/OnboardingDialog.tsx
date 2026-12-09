"use client";

import { useState } from "react";
import { apiErrorMessage, authFetch, setStoredUser, type UserProfile } from "@/lib/api";
import { todayWib } from "@/lib/transactionCalendar";
import { AccountMark, Button, ChoiceGroup, Chip, Dialog, Dropdown, Field, RoundButton } from "@/ui";
import { Glyph } from "@/ui/glyphs";
import { accountPurposes } from "./AccountDialogs";
import { groupDigits, parseAmount } from "./amount";
import styles from "./dialogs.module.css";

interface StarterAccount { name: string; type: string; tag: string; color: string; initial_balance: number }
interface Bucket { account: string; percentage: number; via_gate: boolean; via_secondary: null; purpose: string }
type CycleType = "biweekly" | "monthly_date" | "monthly" | "weekly" | "custom";
type Step = 0 | 1 | 2 | 3;

const steps = ["Rekening", "Siklus", "Gajian", "Selesai"];
const defaultColor = "amberGold";
const gateName = "Perantara transfer";

// Editable starting point so a new user isn't faced with an empty list.
const starterAccounts: StarterAccount[] = [
  { name: "Rekening Utama", type: "operasional", tag: "Saku belanja harian", color: defaultColor, initial_balance: 0 },
  { name: "Uang Tunai", type: "operasional", tag: "Dompet tunai", color: defaultColor, initial_balance: 0 },
  { name: "Tabungan", type: "tabungan", tag: "Pos simpanan", color: "purpleLock", initial_balance: 0 },
];

const cycles: { value: CycleType; label: string; detail: (payday: number) => string }[] = [
  { value: "biweekly", label: "Dua mingguan", detail: () => "14 hari" },
  { value: "monthly_date", label: "Tanggal gajian", detail: (payday) => `Tiap tanggal ${payday}` },
  { value: "monthly", label: "Bulanan", detail: () => "30 hari" },
  { value: "weekly", label: "Mingguan", detail: () => "7 hari" },
  { value: "custom", label: "Atur sendiri", detail: () => "Jumlah hari bebas" },
];

const purposeLabel = (type: string) => accountPurposes.find((purpose) => purpose.value === type)?.label ?? type;

function splitEvenly(accounts: StarterAccount[]): Bucket[] {
  const presets: Record<number, number[]> = { 1: [100], 2: [70, 30], 3: [50, 30, 20] };
  const base = Math.floor((100 / accounts.length) * 10) / 10;
  const shares = presets[accounts.length]
    ?? accounts.map((_, index) => index === 0 ? Math.round((100 - base * (accounts.length - 1)) * 10) / 10 : base);
  return accounts.map((account, index) => ({ account: account.name, percentage: shares[index], via_gate: false, via_secondary: null, purpose: account.tag }));
}

function cycleLength(type: CycleType, start: string, payday: number, customDays: number) {
  if (type === "biweekly") return 14;
  if (type === "monthly") return 30;
  if (type === "weekly") return 7;
  if (type === "custom") return customDays;
  const from = new Date(`${start}T00:00:00`);
  const next = new Date(from.getFullYear(), from.getMonth() + 1, payday);
  return Math.max(1, Math.round((next.getTime() - from.getTime()) / 86_400_000));
}

export function OnboardingDialog({ user, onClose, onComplete }: {
  user?: UserProfile | null; onClose: () => void; onComplete: (user: UserProfile) => void;
}) {
  const [step, setStep] = useState<Step>(0);
  const [accounts, setAccounts] = useState(starterAccounts);
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState("operasional");
  const [cycleType, setCycleType] = useState<CycleType>("biweekly");
  const [payday, setPayday] = useState("25");
  const [customDays, setCustomDays] = useState("14");
  const [startDate, setStartDate] = useState(todayWib());
  const [pocketAccount, setPocketAccount] = useState(starterAccounts[0].name);
  const [sourceAccount, setSourceAccount] = useState(starterAccounts[0].name);
  const [useGate, setUseGate] = useState(false);
  const [buckets, setBuckets] = useState(() => splitEvenly(starterAccounts));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const paydayNumber = Math.min(31, Math.max(1, Number(payday) || 1));
  const days = cycleLength(cycleType, startDate, paydayNumber, Math.max(1, Number(customDays) || 1));
  const bucketTotal = Math.round(buckets.reduce((sum, bucket) => sum + bucket.percentage, 0) * 100) / 100;
  const endDate = (() => {
    const end = new Date(`${startDate}T00:00:00`);
    end.setDate(end.getDate() + days - 1);
    return end.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
  })();

  const changeAccounts = (next: StarterAccount[]) => {
    setAccounts(next);
    const names = new Set(next.map((account) => account.name));
    if (!names.has(pocketAccount)) setPocketAccount(next[0].name);
    if (!names.has(sourceAccount)) setSourceAccount(next[0].name);
    setBuckets((current) => {
      const kept = current.filter((bucket) => names.has(bucket.account));
      if (kept.length === 0) return splitEvenly(next);
      const added = next.filter((account) => !kept.some((bucket) => bucket.account === account.name))
        .map((account) => ({ account: account.name, percentage: 0, via_gate: false, via_secondary: null, purpose: account.tag }));
      return [...kept, ...added];
    });
  };

  const addAccount = () => {
    const name = newName.trim();
    if (!name) return;
    if (accounts.some((account) => account.name.toLowerCase() === name.toLowerCase())) { setError("Nama rekening sudah ada."); return; }
    changeAccounts([...accounts, { name, type: newType, tag: purposeLabel(newType), color: defaultColor, initial_balance: 0 }]);
    setNewName("");
    setError("");
  };

  const removeAccount = (name: string) => {
    if (accounts.length <= 1) { setError("Minimal satu rekening."); return; }
    changeAccounts(accounts.filter((account) => account.name !== name));
  };

  const finish = async () => {
    setBusy(true);
    setError("");
    try {
      const response = await authFetch("/api/v1/onboarding/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          initial_accounts: accounts, cycle_type: cycleType, cycle_days: days, paycheck_day: paydayNumber,
          cycle_start_date: startDate, pocket_account: pocketAccount, source_account: sourceAccount,
          use_gate: useGate, gate_name: gateName, buckets,
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) throw new Error(apiErrorMessage(data, "Pengaturan awal gagal disimpan."));
      setStoredUser(data);
      onComplete(data);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Pengaturan awal gagal disimpan.");
      setBusy(false);
    }
  };

  const go = (next: Step) => { setError(""); setStep(next); };
  const accountChips = (selected: string, pick: (name: string) => void) => accounts.map((account) => (
    <Chip key={account.name} selected={account.name === selected} lead={<AccountMark name={account.name} type={account.type} />}
      onClick={() => pick(account.name)}>{account.name}</Chip>
  ));

  return (
    <Dialog title="Pengaturan awal" subtitle={`${user?.full_name ? `Halo, ${user.full_name}. ` : ""}Atur rekening dan siklus gajimu dulu.`}
      onClose={onClose} onSubmit={step === 3 ? finish : () => go((step + 1) as Step)} error={error}
      footer={<>
        {step > 0 && <Button className={styles.pushLeft} onClick={() => go((step - 1) as Step)} disabled={busy}>Kembali</Button>}
        <Button type="submit" variant="ink" disabled={busy}>{step === 3 ? (busy ? "Menyimpan…" : "Mulai pakai Tillfold") : "Lanjut"}</Button>
      </>}>
      <ol className={styles.steps} data-span="all">
        {steps.map((label, index) => (
          <li key={label} aria-current={index === step ? "step" : undefined} data-done={index < step || undefined}>
            <span>{index < step ? <Glyph name="check" size={12} weight={3} /> : index + 1}</span>{label}
          </li>
        ))}
      </ol>

      {step === 0 && <>
        <p className={styles.hint}>Isi saldo awal tiap rekening. Nama dan isinya bisa diubah nanti di Pengaturan.</p>
        <ul className={styles.list}>
          {accounts.map((account) => (
            <li key={account.name} className={styles.targetRow}>
              <AccountMark name={account.name} type={account.type} size={34} />
              <span><strong>{account.name}</strong><small>{purposeLabel(account.type)}</small></span>
              <input className={styles.targetInput} inputMode="numeric" placeholder="0" aria-label={`Saldo awal ${account.name}`}
                value={account.initial_balance ? groupDigits(account.initial_balance) : ""}
                onChange={(event) => setAccounts((current) => current.map((item) => item.name === account.name ? { ...item, initial_balance: parseAmount(event.target.value) } : item))} />
              <RoundButton label={`Hapus ${account.name}`} variant="soft" size="sm" onClick={() => removeAccount(account.name)}>
                <Glyph name="trash" size={14} />
              </RoundButton>
            </li>
          ))}
        </ul>
        <div className={styles.addRow}>
          <Field label="Rekening baru" placeholder="Misal: BCA, GoPay" value={newName}
            onChange={(event) => setNewName(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addAccount(); } }} />
          <Dropdown label="Dipakai untuk" value={newType} options={accountPurposes} onChange={setNewType} />
          <Button size="md" onClick={addAccount} disabled={!newName.trim()}><Glyph name="plus" size={14} /> Tambah</Button>
        </div>
      </>}

      {step === 1 && <>
        <div className={styles.group}>
          <span className={styles.label}>Panjang siklus</span>
          <div className={styles.radios} role="radiogroup" aria-label="Panjang siklus">
            {cycles.map((cycle) => (
              <button key={cycle.value} type="button" role="radio" aria-checked={cycleType === cycle.value} className={styles.radio}
                onClick={() => setCycleType(cycle.value)}>
                <span className={styles.dot} />
                <span><strong>{cycle.label}</strong><small>{cycle.detail(paydayNumber)}</small></span>
              </button>
            ))}
          </div>
        </div>
        {cycleType === "monthly_date" && <Field label="Tanggal gajian tiap bulan" inputMode="numeric" value={payday} onChange={(event) => setPayday(event.target.value.replace(/\D/g, "").slice(0, 2))} />}
        {cycleType === "custom" && <Field label="Jumlah hari per siklus" inputMode="numeric" value={customDays} onChange={(event) => setCustomDays(event.target.value.replace(/\D/g, "").slice(0, 3))} />}
        <Field label="Siklus pertama mulai" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
        <p className={styles.hint}>Siklus pertama berakhir sekitar {endDate}.</p>
        <ChoiceGroup label="Rekening belanja harian">{accountChips(pocketAccount, setPocketAccount)}</ChoiceGroup>
      </>}

      {step === 2 && <>
        <ChoiceGroup label="Rekening penerima gaji">{accountChips(sourceAccount, setSourceAccount)}</ChoiceGroup>
        <ChoiceGroup label="Cara membagi gaji">
          <Chip selected={!useGate} onClick={() => setUseGate(false)}>Transfer langsung</Chip>
          <Chip selected={useGate} onClick={() => setUseGate(true)}>Lewat rekening perantara</Chip>
        </ChoiceGroup>
        <div className={styles.group}>
          <span className={styles.label}>Porsi gaji per rekening (%)</span>
          <ul className={styles.list}>
            {buckets.map((bucket) => (
              <li key={bucket.account} className={styles.targetRow}>
                <AccountMark name={bucket.account} type={accounts.find((account) => account.name === bucket.account)?.type} size={34} />
                <span><strong>{bucket.account}</strong><small>{bucket.purpose}</small></span>
                <input className={styles.targetInput} inputMode="decimal" aria-label={`Porsi ${bucket.account}`} value={String(bucket.percentage)}
                  onChange={(event) => {
                    const value = Math.min(100, Math.max(0, Number(event.target.value.replace(",", ".")) || 0));
                    setBuckets((current) => current.map((item) => item.account === bucket.account ? { ...item, percentage: value } : item));
                  }} />
              </li>
            ))}
          </ul>
          <p className={bucketTotal === 100 ? styles.hint : styles.over} aria-live="polite">Total {bucketTotal.toLocaleString("id-ID")}% dari gaji{bucketTotal === 100 ? "" : ", idealnya 100%"}.</p>
        </div>
      </>}

      {step === 3 && <>
        <dl className={styles.facts}>
          <div><dt>Rekening</dt><dd>{accounts.length}</dd></div>
          <div><dt>Saldo awal</dt><dd>Rp {groupDigits(accounts.reduce((sum, account) => sum + account.initial_balance, 0)) || 0}</dd></div>
          <div><dt>Siklus</dt><dd>{cycles.find((cycle) => cycle.value === cycleType)?.label}, {days} hari</dd></div>
          <div><dt>Belanja harian</dt><dd>{pocketAccount}</dd></div>
          <div><dt>Penerima gaji</dt><dd>{sourceAccount}</dd></div>
          <div><dt>Pembagian</dt><dd>{useGate ? "Lewat perantara" : "Transfer langsung"}</dd></div>
        </dl>
        <p className={styles.hint}>Semua ini bisa diubah lagi kapan saja di Pengaturan dan Anggaran.</p>
      </>}
    </Dialog>
  );
}

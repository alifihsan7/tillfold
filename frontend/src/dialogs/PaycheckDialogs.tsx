"use client";

import { useEffect, useRef, useState } from "react";
import type { AccountItem } from "@/lib/accounts";
import { authFetch } from "@/lib/api";
import { todayWib } from "@/lib/transactionCalendar";
import { AccountMark, Button, ChoiceGroup, Chip, ConfirmDialog, Dialog, Dropdown, Field, RoundButton } from "@/ui";
import { Glyph } from "@/ui/glyphs";
import { errorText, groupDigits, parseAmount } from "./amount";
import { Bone } from "@/ui/Skeleton";
import styles from "./dialogs.module.css";

interface Allocation { account_id: number; account: string | null; amount: number; transfer_id: number | null; account_archived?: boolean }

interface Receipt {
  id: number;
  amount: number;
  account: string;
  date: string;
  cycle_end: string | null;
  allocations: Allocation[];
}

type CycleType = "" | "weekly" | "biweekly" | "monthly" | "custom";

const maxAmount = 9_000_000_000_000_000;
const percent = new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: 2 });
const shortDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
const share = (amount: number, total: number) => total > 0 ? percent.format(amount / total) : "-";

const withoutKey = (rows: Record<number, string>, key?: number) =>
  Object.fromEntries(Object.entries(rows).filter(([id]) => Number(id) !== key));

const readJson = async <T,>(path: string): Promise<T | null> => {
  const response = await authFetch(path);
  return response.ok ? response.json() : null;
};

export function PaycheckDialog({ accounts, savedSource, formatRupiah, onClose, onRecorded, onConfigure }: {
  accounts: AccountItem[];
  savedSource?: string;
  formatRupiah: (value: number) => string;
  onClose: () => void;
  onRecorded: (cycle?: { start: string; end: string }) => void;
  onConfigure: () => void;
}) {
  const targets = accounts.flatMap((account) => account.id ? [{ id: account.id, name: account.name, type: account.type }] : []);
  const [amount, setAmount] = useState("");
  const [source, setSource] = useState(savedSource ?? "");
  const [date, setDate] = useState(todayWib());
  const [split, setSplit] = useState<Record<number, string>>({});
  const [startCycle, setStartCycle] = useState(true);
  const [cycleType, setCycleType] = useState<CycleType>("");
  const [cycleDays, setCycleDays] = useState("14");
  const [saveDefault, setSaveDefault] = useState(false);
  const [defaultCycle, setDefaultCycle] = useState("default");
  const [template, setTemplate] = useState<{ account_id: number; amount: number }[] | null>(null);
  const [templateSaved, setTemplateSaved] = useState(false);
  const [previous, setPrevious] = useState<Receipt | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [showSplit, setShowSplit] = useState(false);
  const [draft, setDraft] = useState<Allocation[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const requestKey = useRef("");

  useEffect(() => {
    let active = true;
    readJson<{ config: { source_account?: string; cycle_type?: string; cycle_days?: number } }>("/api/v1/paycheck/config?include_buckets=false")
      .then((data) => {
        if (!active || !data?.config) return;
        setSource((current) => current || data.config.source_account || "");
        setDefaultCycle(data.config.cycle_type === "monthly_date" ? "bulanan" : `${data.config.cycle_days} hari`);
      }).catch(() => undefined);
    readJson<Receipt>("/api/v1/paycheck/record/latest").then((data) => { if (active) setPrevious(data); }).catch(() => undefined);
    readJson<{ allocations: { account_id: number; amount: number }[] }>("/api/v1/paycheck/template")
      .then((data) => { if (active) setTemplate(data?.allocations ?? []); }).catch(() => { if (active) setTemplate([]); });
    return () => { active = false; };
  }, []);

  const sourceName = accounts.some((account) => account.name === source) ? source : accounts[0]?.name ?? "";
  const nominal = parseAmount(amount);
  const destinations = targets.filter((target) => target.name !== sourceName);
  const allocations = destinations.map(({ id }) => ({ account_id: id, amount: parseAmount(split[id] ?? "") })).filter((row) => row.amount > 0);
  const splitTotal = allocations.reduce((sum, row) => sum + row.amount, 0);
  const remaining = nominal - splitTotal;
  const usableTemplate = (template ?? []).filter((row) => destinations.some(({ id }) => id === row.account_id));
  const matchesTemplate = !!template && template.length === allocations.length
    && allocations.every((row) => template.some((saved) => saved.account_id === row.account_id && saved.amount === row.amount));
  const invalidCycle = startCycle && cycleType === "custom" && !(Number.isInteger(Number(cycleDays)) && Number(cycleDays) >= 1 && Number(cycleDays) <= 365);
  const canResume = !!previous && (previous.allocations.some((row) => row.account && row.amount > 0 && !row.transfer_id)
    || (previous.allocations.length === 0 && targets.some((target) => target.name !== previous.account)));

  const run = async (path: string, body?: object, method = "POST") => {
    setBusy(true);
    setError("");
    try {
      const response = await authFetch(path, { method, ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
      if (!response.ok) throw new Error(await errorText(response, "Perubahan gagal disimpan."));
      return await response.json();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Perubahan gagal disimpan.");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const record = async () => {
    if (!sourceName) { setError("Tambahkan rekening dulu."); return; }
    if (!nominal || nominal > maxAmount) { setError("Isi nominal gaji."); return; }
    if (remaining < 0) { setError("Pembagian melebihi gaji."); return; }
    if (invalidCycle) { setError("Jumlah hari siklus harus 1 sampai 365."); return; }
    requestKey.current ||= crypto.randomUUID();
    const data: Receipt | null = await run("/api/v1/paycheck/record", {
      request_key: requestKey.current, total_amount: nominal, account: sourceName, date, allocations,
      start_cycle: startCycle, cycle_type: startCycle && cycleType ? cycleType : null,
      cycle_days: startCycle && cycleType === "custom" ? Number(cycleDays) : null,
      save_cycle_default: startCycle && !!cycleType && saveDefault,
    });
    if (!data) return;
    requestKey.current = "";
    setReceipt(data);
    setPrevious(data);
    setShowSplit(data.allocations.length > 0);
    onRecorded(data.cycle_end ? { start: data.date, end: data.cycle_end } : undefined);
  };

  const saveTemplate = async () => {
    const data = await run("/api/v1/paycheck/template", { allocations }, "PUT");
    if (data) { setTemplate(data.allocations); setTemplateSaved(true); }
  };

  const recordTransfer = async (accountId: number) => {
    if (!receipt) return;
    const data: Receipt | null = await run(`/api/v1/paycheck/record/${receipt.id}/transfer/${accountId}`);
    if (data) { setReceipt(data); onRecorded(); }
  };

  const draftTotal = (draft ?? []).reduce((sum, row) => sum + row.amount, 0);
  const draftRemaining = (receipt?.amount ?? 0) - draftTotal;
  const addable = receipt ? targets.filter((target) => target.name !== receipt.account && !(draft ?? []).some((row) => row.account_id === target.id)) : [];

  const saveDraft = async () => {
    if (!receipt || !draft) return;
    if (draftRemaining < 0) { setError("Pembagian melebihi gaji."); return; }
    const pick = ({ account_id, amount: value, transfer_id }: Allocation) => ({ account_id, amount: value, transfer_id });
    const data: Receipt | null = await run(`/api/v1/paycheck/record/${receipt.id}/allocations`,
      { allocations: draft.map(pick), expected_allocations: receipt.allocations.map(pick) }, "PUT");
    if (data) { setReceipt(data); setDraft(null); onRecorded(); }
  };

  const markOf = (name: string | null) => <AccountMark name={name ?? "?"} type={targets.find((target) => target.name === name)?.type} size={34} />;

  if (receipt) {
    const rows = receipt.allocations.filter((row) => row.amount > 0);
    const canSplit = targets.some((target) => target.name !== receipt.account);
    return (
      <Dialog title={draft ? "Ubah pembagian" : showSplit ? "Bagi gaji" : "Gaji tercatat"} onClose={onClose}
        onSubmit={draft ? saveDraft : onClose} error={error}
        footer={draft ? <>
          <Button onClick={() => { setDraft(null); setError(""); }}>Batal</Button>
          <Button type="submit" variant="ink" disabled={busy}>{busy ? "Menyimpan…" : "Simpan pembagian"}</Button>
        </> : <>
          <Button type="submit">Tutup</Button>
          {!showSplit && canSplit && <Button variant="ink" onClick={() => setShowSplit(true)}>Bagi gaji</Button>}
        </>}>
        <dl className={styles.preview}>
          <div><dt>Gaji masuk</dt><dd>{formatRupiah(receipt.amount)}</dd></div>
          <div><dt>{receipt.account}</dt><dd><small>{shortDate(receipt.date)}{receipt.cycle_end && ` sampai ${shortDate(receipt.cycle_end)}`}</small></dd></div>
        </dl>
        {showSplit && !draft && <>
          <div className={styles.linkHead}>
            <p className={styles.hint}>Catat transfernya setelah uang benar-benar dipindahkan.</p>
            <Button size="md" disabled={busy} onClick={() => { setDraft(receipt.allocations.map((row) => ({ ...row }))); setError(""); }}>
              <Glyph name="pencil" size={14} /> Ubah pembagian
            </Button>
          </div>
          {rows.length === 0 && <p className={styles.note}>Belum ada pembagian. Pilih Ubah pembagian untuk menambah tujuan.</p>}
          <ul className={styles.list}>
            {rows.map((row) => (
              <li key={row.account_id} className={styles.targetRow}>
                {markOf(row.account)}
                <span><strong>{row.account ?? "Rekening tidak tersedia"}</strong><small>{formatRupiah(row.amount)} · {share(row.amount, receipt.amount)}</small></span>
                {row.transfer_id
                  ? <span className={styles.done}><Glyph name="check" size={14} weight={2.6} /> Tercatat</span>
                  : <Button size="md" variant="ink" disabled={busy || !row.account || row.account_archived}
                    onClick={() => recordTransfer(row.account_id)}>{row.account_archived ? "Diarsipkan" : "Catat transfer"}</Button>}
              </li>
            ))}
          </ul>
        </>}
        {draft && <>
          <ul className={styles.list}>
            {draft.map((row) => (
              <li key={row.account_id} className={styles.targetRow}>
                {markOf(row.account)}
                <span><strong>{row.account ?? "Rekening tidak tersedia"}</strong><small>{row.transfer_id ? "Sudah ditransfer, terkunci" : `${share(row.amount, receipt.amount)} dari gaji`}</small></span>
                {row.transfer_id ? <b>{formatRupiah(row.amount)}</b> : <>
                  <input className={styles.targetInput} inputMode="numeric" aria-label={`Bagian ${row.account}`} placeholder="0" value={groupDigits(row.amount)}
                    onChange={(event) => setDraft((current) => current?.map((item) => item.account_id === row.account_id ? { ...item, amount: parseAmount(event.target.value) } : item) ?? null)} />
                  <RoundButton label={`Hapus ${row.account}`} variant="soft" size="sm"
                    onClick={() => setDraft((current) => current?.filter((item) => item.account_id !== row.account_id) ?? null)}>
                    <Glyph name="trash" size={14} />
                  </RoundButton>
                </>}
              </li>
            ))}
          </ul>
          {addable.length > 0 && (
            <Dropdown label="Tambah rekening tujuan" value="" prefix="+"
              options={addable.map((target) => ({ value: String(target.id), label: target.name }))}
              onChange={(value) => {
                const target = addable.find((item) => String(item.id) === value);
                if (target) setDraft((current) => [...(current ?? []), { account_id: target.id, account: target.name, amount: 0, transfer_id: null }]);
              }} />
          )}
          <p className={draftRemaining < 0 ? styles.over : styles.hint} aria-live="polite">
            {draftRemaining < 0 ? `Melebihi gaji ${formatRupiah(-draftRemaining)}` : `Tetap di ${receipt.account}: ${formatRupiah(draftRemaining)}`}
          </p>
        </>}
      </Dialog>
    );
  }

  const cycleOptions: { value: CycleType; label: string }[] = [
    { value: "", label: `Default (${defaultCycle})` },
    { value: "weekly", label: "Mingguan, 7 hari" },
    { value: "biweekly", label: "Dua mingguan, 14 hari" },
    { value: "monthly", label: "Bulanan, 30 hari" },
    { value: "custom", label: "Atur sendiri" },
  ];

  return (
    <Dialog title="Catat gaji" subtitle="Gaji masuk ke rekening penerima, lalu bisa langsung dibagi." onClose={onClose} onSubmit={record} error={error}
      footer={<>
        <Button onClick={onClose}>Batal</Button>
        <Button type="submit" variant="ink" disabled={busy}>{busy ? "Menyimpan…" : "Simpan gaji"}</Button>
      </>}>
      <Field label="Nominal gaji (Rp)" size="lg" inputMode="numeric" placeholder="0" value={amount}
        onChange={(event) => { setAmount(groupDigits(event.target.value)); setError(""); }} />
      <ChoiceGroup label="Rekening penerima">
        {accounts.map((account) => (
          <Chip key={account.name} selected={account.name === sourceName} lead={<AccountMark name={account.name} type={account.type} />}
            onClick={() => { setSource(account.name); setSplit((current) => withoutKey(current, account.id)); }}>{account.name}</Chip>
        ))}
      </ChoiceGroup>
      <Field label="Tanggal gaji masuk" type="date" max={todayWib()} value={date} onChange={(event) => setDate(event.target.value)} />
      <ChoiceGroup label="Siklus">
        <Chip selected={startCycle} onClick={() => setStartCycle(true)}>Mulai siklus baru</Chip>
        <Chip selected={!startCycle} onClick={() => setStartCycle(false)}>Pakai siklus berjalan</Chip>
      </ChoiceGroup>
      {startCycle && (
        <div className={styles.linkHead}>
          <Dropdown label="Durasi siklus" value={cycleType} options={cycleOptions} onChange={(value) => { setCycleType(value); setSaveDefault(false); }} />
          {cycleType && <Chip selected={saveDefault} onClick={() => setSaveDefault(!saveDefault)}>Jadikan default</Chip>}
        </div>
      )}
      {startCycle && cycleType === "custom" && (
        <Field label="Jumlah hari" inputMode="numeric" value={cycleDays} onChange={(event) => setCycleDays(event.target.value.replace(/\D/g, ""))} />
      )}
      {destinations.length > 0 && (
        <div className={styles.group}>
          <span className={styles.label}>Pembagian gaji (opsional)</span>
          <ul className={styles.list}>
            {destinations.map((target) => (
              <li key={target.id} className={styles.targetRow}>
                <AccountMark name={target.name} type={target.type} size={34} />
                <span><strong>{target.name}</strong><small>{share(parseAmount(split[target.id] ?? ""), nominal)} dari gaji</small></span>
                <input className={styles.targetInput} inputMode="numeric" aria-label={`Bagian ${target.name}`} placeholder="0" value={split[target.id] ?? ""}
                  onChange={(event) => { setSplit((current) => ({ ...current, [target.id]: groupDigits(event.target.value) })); setTemplateSaved(false); }} />
              </li>
            ))}
          </ul>
          <p className={remaining < 0 ? styles.over : styles.hint} aria-live="polite">
            {remaining < 0 ? `Melebihi gaji ${formatRupiah(-remaining)}` : `Tetap di ${sourceName}: ${formatRupiah(remaining)} · ${share(remaining, nominal)}`}
          </p>
          <div className={styles.presets}>
            {usableTemplate.length > 0 && (
              <Button size="md" onClick={() => { setSplit(Object.fromEntries(usableTemplate.map((row) => [row.account_id, groupDigits(row.amount)]))); setTemplateSaved(false); }}>
                <Glyph name="copy" size={14} /> Pakai template
              </Button>
            )}
            <Button size="md" disabled={busy || template === null || matchesTemplate || allocations.length === 0 || splitTotal > maxAmount} onClick={saveTemplate}>
              Simpan sebagai template
            </Button>
            {templateSaved && matchesTemplate && <span role="status" className={styles.done}><Glyph name="check" size={14} weight={2.6} /> Template tersimpan</span>}
          </div>
        </div>
      )}
      <div className={styles.presets}>
        {canResume && (
          <Button size="md" variant="ghost" disabled={busy} onClick={() => { setReceipt(previous); setShowSplit(true); }}>Lanjutkan gaji sebelumnya</Button>
        )}
        <Button size="md" variant="ghost" disabled={busy} onClick={onConfigure}>Atur rekening gaji</Button>
      </div>
    </Dialog>
  );
}

interface SessionStep { id: string; title: string; description: string; badge?: string; amount: number; is_done: boolean; is_auto: boolean }
interface Session { id: number; total_amount: number; steps: SessionStep[]; completed_steps: number; total_steps: number }

// Older paychecks were split through step-by-step sessions; this finishes any that are still open.
export function PaycheckSessionDialog({ formatRupiah, onClose, onChanged }: {
  formatRupiah: (value: number) => string; onClose: () => void; onChanged: () => void;
}) {
  const [session, setSession] = useState<Session | null>(null);
  const [pendingStep, setPendingStep] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    readJson<Session>("/api/v1/paycheck/session/active").then(setSession).catch(() => setError("Sesi gaji gagal dimuat."));
  }, []);

  const post = async (path: string, fallback: string) => {
    setError("");
    const response = await authFetch(path, { method: "POST" });
    if (!response.ok) throw new Error(await errorText(response, fallback));
    onChanged();
    return response.json();
  };

  const toggle = async (stepId: string) => {
    if (!session || pendingStep) return;
    setPendingStep(stepId);
    try { setSession(await post(`/api/v1/paycheck/session/${session.id}/step/${stepId}/toggle`, "Langkah gagal diperbarui.")); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Langkah gagal diperbarui."); }
    finally { setPendingStep(null); }
  };

  const finishAll = async () => {
    if (!session) return;
    setBusy(true);
    try { setSession(await post(`/api/v1/paycheck/session/${session.id}/complete_all`, "Sesi gagal diselesaikan.")); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Sesi gagal diselesaikan."); }
    finally { setBusy(false); }
  };

  const cancel = async () => {
    if (!session) return;
    setBusy(true);
    try { await post(`/api/v1/paycheck/session/${session.id}/cancel`, "Sesi gagal dibatalkan."); onClose(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Sesi gagal dibatalkan."); setBusy(false); }
  };

  if (confirmCancel) {
    return <ConfirmDialog title="Batalkan pembagian gaji?" confirmLabel="Batalkan sesi" busy={busy} error={error}
      message="Transaksi yang sudah dicatat dari sesi ini ikut dihapus." onConfirm={cancel} onClose={() => setConfirmCancel(false)} />;
  }

  const finished = !!session && session.completed_steps >= session.total_steps;
  return (
    <Dialog title="Bagi gaji" subtitle={session ? `${formatRupiah(session.total_amount)} · ${session.completed_steps} dari ${session.total_steps} selesai` : "Memuat sesi"}
      onClose={onClose} onSubmit={finished ? onClose : finishAll} error={error}
      footer={session && <>
        <Button variant="ghost" className={styles.pushLeft} onClick={() => setConfirmCancel(true)}>Batalkan sesi</Button>
        {finished ? <Button type="submit" variant="ink">Tutup</Button>
          : <Button type="submit" variant="ink" disabled={busy}>{busy ? "Menyimpan…" : "Tandai semua selesai"}</Button>}
      </>}>
      {finished && <p className={styles.note}>Semua transfer sudah tercatat ke saldo rekening.</p>}
      {!session && !error && <div className={styles.radios}>{[0, 1, 2].map((item) => <Bone key={item} h={64} r={18} />)}</div>}
      <div className={styles.radios}>
        {session?.steps.map((step) => (
          <button key={step.id} type="button" role="checkbox" aria-checked={step.is_done} className={styles.radio}
            disabled={pendingStep !== null} onClick={() => toggle(step.id)}>
            <span className={styles.check}>{step.is_done && <Glyph name="check" size={12} weight={3} />}</span>
            <span>
              <strong>{step.title}{step.badge && <span className={styles.chipSub}>{step.badge}</span>}{step.is_auto && <span className={styles.chipSub}>otomatis</span>}</strong>
              <small>{step.description}</small>
            </span>
            <b>{formatRupiah(step.amount)}</b>
          </button>
        ))}
      </div>
    </Dialog>
  );
}

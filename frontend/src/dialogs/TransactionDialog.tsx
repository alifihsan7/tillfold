"use client";

import { useEffect, useRef, useState } from "react";
import type { Transaction } from "@/lib/transactions";
import { authFetch, getPockets, type PocketItem } from "@/lib/api";
import type { CategoryItem } from "@/lib/categories";
import { summarizePocketCash } from "@/lib/pocketCashSummary";
import { todayWib } from "@/lib/transactionCalendar";
import { AccountMark, Button, CategoryTile, ChoiceGroup, Chip, Dialog, Field, Toggle } from "@/ui";
import { duplicateNote, errorText, groupDigits, parseAmount } from "./amount";
import type { TransactionDraft } from "@/shell/SearchBox";
import styles from "./dialogs.module.css";

type Kind = "expense" | "income";
export interface DialogAccount { id?: number; name: string; type?: string }

function usePockets(account: DialogAccount | undefined, enabled: boolean) {
  const [pockets, setPockets] = useState<PocketItem[]>([]);
  useEffect(() => {
    setPockets([]);
    if (!enabled || account?.id == null) return;
    const request = new AbortController();
    getPockets(account.id, undefined, undefined, request.signal)
      .then((data) => { if (!request.signal.aborted) setPockets(summarizePocketCash(data.pockets ?? data.items ?? []).allocatedPockets); })
      .catch(() => undefined);
    return () => request.abort();
  }, [account?.id, enabled]);
  return pockets;
}

export function TransactionDialog({ transaction, draft, accounts, categories, defaultAccount, onClose, onSaved }: {
  transaction?: Transaction | null;
  draft?: TransactionDraft | null;
  accounts: DialogAccount[];
  categories: CategoryItem[];
  defaultAccount?: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const editing = Boolean(transaction);
  const start = transaction ?? draft;
  const [kind, setKind] = useState<Kind>(start?.type === "income" ? "income" : "expense");
  const [amount, setAmount] = useState(start ? groupDigits(start.amount) : "");
  const [description, setDescription] = useState(start?.description ?? "");
  const [category, setCategory] = useState(start?.category ?? "");
  const [accountName, setAccountName] = useState(start?.account ?? defaultAccount ?? accounts[0]?.name ?? "");
  const [pocketChoice, setPocketChoice] = useState<number | null | undefined>(transaction?.pocket_id ?? undefined);
  const [error, setError] = useState("");
  const [twin, setTwin] = useState("");
  const [saving, setSaving] = useState(false);
  const [picked, setPicked] = useState(editing);
  const [guessed, setGuessed] = useState("");
  const [autoAmount, setAutoAmount] = useState("");
  const [accountPicked, setAccountPicked] = useState(Boolean(start));
  const [guessedAccount, setGuessedAccount] = useState("");
  const sending = useRef(false);
  const asked = useRef(start?.description ?? "");
  // Read inside the suggestion request so a re-render never cancels it.
  const latest = useRef({ amount, autoAmount, picked, accountPicked, accounts });
  latest.current = { amount, autoAmount, picked, accountPicked, accounts };

  const options = categories.filter((item) => item.type === kind);
  const account = accounts.find((item) => item.name === accountName);
  const pockets = usePockets(account, kind === "expense");
  const linked = options.find((item) => item.name === category)?.pocket_id;
  const auto = pockets.some((pocket) => pocket.id === linked) ? linked! : null;
  const pocketId = pocketChoice === undefined ? auto : pocketChoice;
  const autoName = pockets.find((pocket) => pocket.id === auto)?.name;

  useEffect(() => {
    if (options.length && !options.some((item) => item.name === category)) setCategory(options[0].name);
  }, [options, category]);

  // Fills what the user usually records for this description, leaving alone anything they set themself.
  useEffect(() => {
    const text = description.trim();
    if (editing || text.length < 3 || text === asked.current) return;
    const request = new AbortController();
    const timer = window.setTimeout(() => {
      asked.current = text;
      authFetch("/api/v1/transactions/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: text, type: kind }),
        signal: request.signal,
      })
        .then((response) => (response.ok ? response.json() : null))
        .then((data: { category?: string | null; amount?: number | null; account?: string | null } | null) => {
          if (request.signal.aborted || !data) return;
          const now = latest.current;
          if (data.category && !now.picked) {
            setCategory(data.category);
            setGuessed(data.category);
            setPocketChoice(undefined);
          }
          if (data.amount && (!now.amount || now.amount === now.autoAmount)) {
            setAmount(groupDigits(data.amount));
            setAutoAmount(groupDigits(data.amount));
          }
          if (data.account && !now.accountPicked && now.accounts.some((item) => item.name === data.account)) {
            setAccountName(data.account);
            setGuessedAccount(data.account);
            setPocketChoice(undefined);
          }
        })
        .catch(() => undefined);
    }, 350);
    return () => { window.clearTimeout(timer); request.abort(); };
  }, [description, kind, editing]);

  const hint = pocketChoice !== undefined && pocketChoice !== auto
    ? `Dipilih manual. Kategori ${category} biasanya dari ${autoName ?? "kas bebas"}.`
    : autoName ? `Otomatis dari kategori ${category}. Atur di Anggaran › Kantong.`
      : `Kategori ${category} belum punya kantong di ${accountName}, jadi diambil dari kas bebas.`;

  const submit = async () => {
    const value = parseAmount(amount);
    if (!value) return setError("Isi jumlah dulu.");
    if (!accountName) return setError("Tambah rekening dulu di Pengaturan.");
    if (sending.current) return;
    sending.current = true;
    setSaving(true);
    setError("");
    try {
      const url = editing ? `/api/v1/transactions/${transaction!.id}` : `/api/v1/transactions${twin ? "" : "?check_duplicate=true"}`;
      const response = await authFetch(url, {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: kind,
          amount: value,
          account: accountName,
          category,
          description: description.trim() || category,
          date: transaction?.date ?? todayWib(),
          pocket_id: kind === "expense" ? pocketId : null,
        }),
      });
      const note = await duplicateNote(response);
      if (note) { setTwin(note); setError(`${note} Simpan lagi kalau memang transaksi baru.`); return; }
      if (!response.ok) throw new Error(await errorText(response, "Transaksi belum tersimpan. Coba lagi."));
      onSaved(editing ? "Perubahan tersimpan." : "Transaksi tersimpan.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transaksi belum tersimpan. Coba lagi.");
    } finally {
      sending.current = false;
      setSaving(false);
    }
  };

  return (
    <Dialog title={editing ? "Ubah transaksi" : "Catat transaksi"} size="wide" onClose={onClose} onSubmit={submit} error={error}
      footer={<>
        <Button onClick={onClose}>Batal</Button>
        <Button type="submit" variant="ink" disabled={saving}>{saving ? "Menyimpan…" : editing ? "Simpan perubahan" : twin ? "Tetap simpan" : "Simpan transaksi"}</Button>
      </>}>
      <div data-span="all" className={styles.split}>
        <div className={styles.stack}>
          <Toggle label="Jenis transaksi" value={kind} onChange={(value) => { setKind(value); setPocketChoice(undefined); setGuessed(""); asked.current = ""; }}
            options={[{ value: "expense", label: "Pengeluaran" }, { value: "income", label: "Pemasukan" }]} />
          <Field label={autoAmount && amount === autoAmount ? "Jumlah (Rp) · biasanya" : "Jumlah (Rp)"} size="lg" inputMode="numeric" placeholder="0" value={amount}
            onChange={(event) => { setAmount(groupDigits(event.target.value)); setError(""); setTwin(""); }} />
          <Field label="Keterangan" placeholder="Contoh: Nasi padang + es teh" value={description}
            onChange={(event) => setDescription(event.target.value)} />
          <ChoiceGroup label="Rekening">
            {accounts.map((item) => (
              <Chip key={item.name} selected={item.name === accountName} lead={<AccountMark name={item.name} type={item.type} />}
                onClick={() => { setAccountName(item.name); setAccountPicked(true); setPocketChoice(undefined); }}>
                {item.name}{!accountPicked && item.name === guessedAccount && item.name === accountName && <span className={styles.tag}>otomatis</span>}
              </Chip>
            ))}
          </ChoiceGroup>
          {kind === "expense" && pockets.length > 0 && (
            <ChoiceGroup label={`Kantong ${accountName}`}>
              {[{ id: null, name: "Kas bebas" }, ...pockets].map((pocket) => (
                <Chip key={pocket.id ?? "free"} selected={pocketId === pocket.id}
                  onClick={() => setPocketChoice(pocket.id === auto ? undefined : pocket.id)}>
                  {pocket.name}{pocket.id === auto && <span className={styles.tag}>otomatis</span>}
                </Chip>
              ))}
              <p className={styles.hint}>{hint}</p>
            </ChoiceGroup>
          )}
        </div>
        <div className={styles.stack}>
          <ChoiceGroup label="Kategori">
            {options.map((item) => (
              <Chip key={item.id} selected={item.name === category} lead={<CategoryTile name={item.name} categories={categories} size={30} />}
                onClick={() => { setCategory(item.name); setPicked(true); setGuessed(""); setPocketChoice(undefined); }}>
                {item.name}{item.name === guessed && item.name === category && <span className={styles.tag}>otomatis</span>}
              </Chip>
            ))}
          </ChoiceGroup>
        </div>
      </div>
    </Dialog>
  );
}

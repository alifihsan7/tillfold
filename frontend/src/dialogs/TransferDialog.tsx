"use client";

import { useState } from "react";
import type { AccountItem } from "@/lib/accounts";
import { authFetch } from "@/lib/api";
import { todayWib } from "@/lib/transactionCalendar";
import { AccountMark, Button, ChoiceGroup, Chip, Dialog, Field } from "@/ui";
import { errorText, groupDigits, parseAmount } from "./amount";
import styles from "./dialogs.module.css";

export function TransferDialog({ accounts, initialFrom, initialTo, initialAmount, initialNote, spendingAccount, formatRupiah, onClose, onSaved }: {
  accounts: AccountItem[];
  initialFrom?: string;
  initialTo?: string;
  initialAmount?: number;
  initialNote?: string;
  spendingAccount?: string;
  formatRupiah: (value: number) => string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const names = accounts.map((account) => account.name);
  const [from, setFrom] = useState(() => names.includes(initialFrom ?? "") ? initialFrom! : names[0] ?? "");
  const [to, setTo] = useState(() => initialTo && names.includes(initialTo) && initialTo !== from ? initialTo : names.find((name) => name !== from) ?? "");
  const [amount, setAmount] = useState(initialAmount ? groupDigits(initialAmount) : "");
  const [note, setNote] = useState(initialNote ?? "");
  const [date, setDate] = useState(todayWib());
  const [toBudget, setToBudget] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const source = accounts.find((account) => account.name === from);
  const fundsBudget = !!spendingAccount && to === spendingAccount && from !== to;

  const pickFrom = (name: string) => {
    setFrom(name);
    if (name === to) setTo(names.find((other) => other !== name) ?? "");
    setError("");
  };

  const save = async () => {
    const value = parseAmount(amount);
    if (!value) { setError("Isi nominal transfer."); return; }
    if (!to || from === to) { setError("Pilih rekening tujuan yang berbeda."); return; }
    setBusy(true);
    setError("");
    try {
      const response = await authFetch("/api/v1/transactions/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          from_account: from, to_account: to, amount: value, date,
          description: note.trim() || `Transfer ${from} -> ${to}`,
          add_to_spending_budget: fundsBudget && toBudget,
        }),
      });
      if (!response.ok) throw new Error(await errorText(response, "Transfer gagal disimpan."));
      onSaved();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Transfer gagal disimpan.");
      setBusy(false);
    }
  };

  const accountChips = (selected: string, onPick: (name: string) => void, skip?: string) => accounts
    .filter((account) => account.name !== skip)
    .map((account) => (
      <Chip key={account.name} selected={account.name === selected} lead={<AccountMark name={account.name} type={account.type} />}
        onClick={() => onPick(account.name)}>{account.name}</Chip>
    ));

  return (
    <Dialog title="Transfer antar rekening" subtitle="Pindahkan saldo antar rekeningmu sendiri." onClose={onClose} onSubmit={save} error={error}
      footer={<>
        <Button onClick={onClose}>Batal</Button>
        <Button type="submit" variant="ink" disabled={busy}>{busy ? "Memproses…" : "Transfer"}</Button>
      </>}>
      <ChoiceGroup label="Dari rekening">
        {accountChips(from, pickFrom)}
      </ChoiceGroup>
      {source?.current_balance != null && <p className={styles.hint}>Saldo {from} sekarang {formatRupiah(source.current_balance)}.</p>}
      <ChoiceGroup label="Ke rekening">
        {accountChips(to, (name) => { setTo(name); setError(""); }, from)}
      </ChoiceGroup>
      <Field label="Nominal (Rp)" size="lg" inputMode="numeric" placeholder="0" value={amount}
        onChange={(event) => { setAmount(groupDigits(event.target.value)); setError(""); }} />
      <div className={styles.pair}>
        <Field label="Catatan (opsional)" placeholder="Contoh: isi dana darurat" value={note} onChange={(event) => setNote(event.target.value)} />
        <Field label="Tanggal" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
      </div>
      {fundsBudget && <>
        <ChoiceGroup label="Tambah ke anggaran belanja?">
          <Chip selected={!toBudget} onClick={() => setToBudget(false)}>Tidak</Chip>
          <Chip selected={toBudget} onClick={() => setToBudget(true)}>Ya, tambahkan</Chip>
        </ChoiceGroup>
        <p className={styles.hint}>Kalau ya, nominal ini menambah anggaran belanja di siklus tanggal transfer.</p>
      </>}
    </Dialog>
  );
}

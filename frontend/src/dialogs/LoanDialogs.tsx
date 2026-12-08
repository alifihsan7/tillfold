"use client";

import { useState } from "react";
import { createInternalLoan, settleInternalLoan, type InternalLoan } from "@/lib/api";
import { AccountMark, Button, ChoiceGroup, Chip, Dialog, Field } from "@/ui";
import { groupDigits, parseAmount } from "./amount";
import type { DialogAccount } from "./TransactionDialog";
import styles from "./dialogs.module.css";

export function LoanDialog({ accounts, onClose, onSaved }: {
  accounts: (DialogAccount & { id: number })[]; onClose: () => void; onSaved: (message: string) => void;
}) {
  const [from, setFrom] = useState<number>();
  const [to, setTo] = useState<number>();
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const value = parseAmount(amount);
  const name = (id?: number) => accounts.find((account) => account.id === id)?.name;

  const submit = async () => {
    if (!from || !to) return setError("Pilih rekening asal dan tujuan.");
    if (!value) return setError("Isi jumlah dulu.");
    setSaving(true);
    setError("");
    try {
      await createInternalLoan({ source_account_id: from, target_account_id: to, amount: value });
      onSaved(`Pinjaman ${name(from)} → ${name(to)} dicatat.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Pinjaman belum tercatat. Coba lagi.");
    } finally {
      setSaving(false);
    }
  };

  const chips = (selected: number | undefined, other: number | undefined, pick: (id: number) => void) =>
    accounts.filter((account) => account.id !== other).map((account) => (
      <Chip key={account.id} solid selected={account.id === selected} lead={<AccountMark name={account.name} type={account.type} />}
        onClick={() => { pick(account.id); setError(""); }}>{account.name}</Chip>
    ));

  return (
    <Dialog title="Pinjam dana" subtitle="Pindahkan dana sementara, lalu kembalikan nanti." onClose={onClose} onSubmit={submit} error={error}
      footer={<><Button onClick={onClose}>Batal</Button><Button type="submit" variant="ink" disabled={saving}>{saving ? "Menyimpan…" : "Catat pinjaman"}</Button></>}>
      <ChoiceGroup label="Pinjam dari">{chips(from, to, setFrom)}</ChoiceGroup>
      <ChoiceGroup label="Masuk ke">{chips(to, from, setTo)}</ChoiceGroup>
      <Field label="Jumlah (Rp)" size="lg" inputMode="numeric" placeholder="0" value={amount}
        onChange={(event) => { setAmount(groupDigits(event.target.value)); setError(""); }} />
    </Dialog>
  );
}

export function LoanSettleDialog({ loan, formatRupiah, onClose, onSaved }: {
  loan: InternalLoan; formatRupiah: (value: number) => string; onClose: () => void; onSaved: (message: string) => void;
}) {
  const [amount, setAmount] = useState(groupDigits(loan.remaining_amount));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const value = parseAmount(amount);
  const presets = [{ label: "Sisa semua", value: loan.remaining_amount }, { label: "Setengah", value: Math.round(loan.remaining_amount / 2) }];

  const submit = async () => {
    if (!value) return setError("Isi jumlah dulu.");
    if (value > loan.remaining_amount) return setError(`Maksimal ${formatRupiah(loan.remaining_amount)}.`);
    setSaving(true);
    setError("");
    try {
      await settleInternalLoan(loan.id, { amount: value });
      onSaved(value === loan.remaining_amount ? "Pinjaman lunas." : `${formatRupiah(value)} sudah dikembalikan.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Pelunasan belum tercatat. Coba lagi.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog size="sm" title="Lunasi pinjaman" subtitle={`${loan.source_account_name} → ${loan.target_account_name}`} onClose={onClose}
      onSubmit={submit} error={error}
      footer={<><Button onClick={onClose}>Batal</Button><Button type="submit" variant="ink" disabled={saving}>{saving ? "Menyimpan…" : "Catat pelunasan"}</Button></>}>
      <dl className={styles.inset}><dt>Sisa pinjaman</dt><dd>{formatRupiah(loan.remaining_amount)}</dd></dl>
      <Field label="Dikembalikan (Rp)" size="lg" inputMode="numeric" value={amount}
        onChange={(event) => { setAmount(groupDigits(event.target.value)); setError(""); }} />
      <div className={styles.presets} role="group" aria-label="Pilihan nominal">
        {presets.map((preset) => (
          <Chip key={preset.label} solid selected={value === preset.value} onClick={() => setAmount(groupDigits(preset.value))}>{preset.label}</Chip>
        ))}
      </div>
    </Dialog>
  );
}

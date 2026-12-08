"use client";

import { useState } from "react";
import type { GoalItem } from "@/lib/goals";
import { authFetch, linkPocketBill, type PocketItem } from "@/lib/api";
import type { CategoryItem } from "@/lib/categories";
import type { SubscriptionItem } from "@/lib/subscriptions";
import { AccountMark, Button, CategoryTile, ChoiceGroup, Chip, Dialog, Field, Toggle } from "@/ui";
import { errorText, groupDigits, parseAmount } from "./amount";
import type { DialogAccount } from "./TransactionDialog";
import styles from "./dialogs.module.css";

type Cycle = "monthly" | "yearly";

export function BillDialog({ bill, accounts, categories, pockets, goals, onClose, onSaved }: {
  bill?: SubscriptionItem | null; accounts: DialogAccount[]; categories: CategoryItem[]; pockets: PocketItem[]; goals: GoalItem[];
  onClose: () => void; onSaved: (message: string) => void;
}) {
  const linked = bill ? pockets.find((pocket) => pocket.subscription_id === bill.id) : undefined;
  const [name, setName] = useState(bill?.name ?? "");
  const [amount, setAmount] = useState(bill ? groupDigits(bill.amount) : "");
  const [category, setCategory] = useState(bill?.category ?? "");
  const [cycle, setCycle] = useState<Cycle>(bill?.billing_cycle === "yearly" ? "yearly" : "monthly");
  const [day, setDay] = useState(String(bill?.billing_day ?? ""));
  const [date, setDate] = useState(bill?.exact_due_date ?? bill?.next_billing_date ?? "");
  const [account, setAccount] = useState(bill?.account ?? accounts[0]?.name ?? "");
  const [pocketId, setPocketId] = useState(linked?.id);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Monthly bills saved with one exact date keep that date instead of turning into a day-of-month rule.
  const byDate = cycle === "yearly" || bill?.billing_type === "exact_date";
  const expense = categories.filter((item) => item.type === "expense");
  const accountPockets = pockets.filter((pocket) => pocket.account_name === account);
  const takenBy = (pocket: PocketItem) => (pocket.subscription_id && pocket.subscription_id !== bill?.id ? pocket.subscription_name : null)
    ?? goals.find((goal) => goal.pocket_id === pocket.id)?.name;
  const picked = accountPockets.find((pocket) => pocket.id === pocketId);

  const submit = async () => {
    const value = parseAmount(amount);
    const dayValue = Number(day);
    if (!name.trim()) return setError("Isi nama tagihan dulu.");
    if (!value) return setError("Isi nominal dulu.");
    if (!category) return setError("Pilih kategorinya dulu.");
    if (byDate && !date) return setError("Pilih tanggal jatuh temponya.");
    if (!byDate && !(dayValue >= 1 && dayValue <= 31)) return setError("Isi tanggal 1 sampai 31.");
    setSaving(true);
    setError("");
    try {
      const response = await authFetch(bill ? `/api/v1/subscriptions/${bill.id}` : "/api/v1/subscriptions", {
        method: bill ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(), amount: value, category, account, billing_cycle: cycle,
          billing_type: bill?.billing_type === "exact_date" && cycle === "monthly" ? "exact_date" : "fixed_day",
          billing_day: byDate ? Number(date.slice(8, 10)) : dayValue,
          exact_due_date: byDate ? date : null,
          notes: bill?.notes ?? null,
        }),
      });
      if (!response.ok) throw new Error(await errorText(response, "Tagihan belum tersimpan. Coba lagi."));
      const saved: SubscriptionItem = await response.json();
      const nextPocket = picked?.id;
      if (linked && linked.id !== nextPocket) await linkPocketBill(linked.id, null);
      if (nextPocket && nextPocket !== linked?.id) await linkPocketBill(nextPocket, saved.id);
      onSaved(bill ? `${name.trim()} diperbarui.` : `Tagihan ${name.trim()} ditambahkan.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Tagihan belum tersimpan. Coba lagi.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog title={bill ? "Ubah tagihan" : "Tagihan baru"} onClose={onClose} onSubmit={submit} error={error}
      footer={<><Button onClick={onClose}>Batal</Button><Button type="submit" variant="ink" disabled={saving}>{saving ? "Menyimpan…" : bill ? "Simpan" : "Tambah tagihan"}</Button></>}>
      <div className={styles.pair}>
        <Field label="Nama tagihan" placeholder="Contoh: Sewa kos" value={name} onChange={(event) => { setName(event.target.value); setError(""); }} />
        <Field label="Nominal (Rp)" inputMode="numeric" placeholder="0" value={amount}
          onChange={(event) => { setAmount(groupDigits(event.target.value)); setError(""); }} />
      </div>
      <ChoiceGroup label="Kategori">
        {expense.map((item) => (
          <Chip key={item.id} solid selected={category === item.name} lead={<CategoryTile name={item.name} categories={categories} size={26} />}
            onClick={() => { setCategory(item.name); setError(""); }}>{item.name}</Chip>
        ))}
      </ChoiceGroup>
      <div className={styles.pair}>
        <div className={styles.group}>
          <span className={styles.label}>Siklus</span>
          <Toggle label="Siklus" value={cycle} onChange={setCycle} options={[{ value: "monthly", label: "Bulanan" }, { value: "yearly", label: "Tahunan" }]} />
        </div>
        {byDate
          ? <Field label="Jatuh tempo" type="date" value={date} onChange={(event) => { setDate(event.target.value); setError(""); }} />
          : <Field label="Tanggal tiap bulan" inputMode="numeric" placeholder="1–31" value={day}
            onChange={(event) => { setDay(event.target.value.replace(/\D/g, "").slice(0, 2)); setError(""); }} />}
      </div>
      <div className={styles.group}>
        <span className={styles.label}>Dibayar dari</span>
        <div className={styles.chips}>
          {accounts.map((item) => (
            <Chip key={item.name} solid selected={item.name === account} lead={<AccountMark name={item.name} type={item.type} />}
              onClick={() => { setAccount(item.name); setPocketId(undefined); }}>{item.name}</Chip>
          ))}
        </div>
        {accountPockets.length > 0 && (
          <div className={styles.chips}>
            <Chip selected={!picked} onClick={() => setPocketId(undefined)}>Kas bebas</Chip>
            {accountPockets.map((pocket) => {
              const owner = takenBy(pocket);
              return (
                <Chip key={pocket.id} selected={pocket.id === picked?.id} aria-disabled={Boolean(owner)} title={owner ? `Sudah terhubung ke ${owner}` : undefined}
                  onClick={() => owner ? setError(`${pocket.name} sudah terhubung ke ${owner}.`) : (setPocketId(pocket.id), setError(""))}>
                  {pocket.name}
                </Chip>
              );
            })}
          </div>
        )}
        <p className={styles.hint}>{picked ? `Pembayaran memotong kantong ${picked.name} di ${account}.` : `Pembayaran memotong kas bebas ${account}.`}</p>
      </div>
    </Dialog>
  );
}

"use client";

import { useState } from "react";
import type { GoalItem } from "@/lib/goals";
import { authFetch, setBillPocket, type PocketItem } from "@/lib/api";
import type { CategoryItem } from "@/lib/categories";
import type { RecurringSuggestion, SubscriptionItem } from "@/lib/subscriptions";
import { AccountMark, Button, CategoryTile, ChoiceGroup, Chip, Dialog, Dropdown, Field, Toggle } from "@/ui";
import { errorText, groupDigits, parseAmount } from "./amount";
import type { DialogAccount } from "./TransactionDialog";
import styles from "./dialogs.module.css";

type Cycle = "monthly" | "yearly" | "once";

const months = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"]
  .map((label, index) => ({ value: String(index + 1).padStart(2, "0"), label }));

// The next date this day and month comes around, used as the yearly bill's anchor.
function nextYearly(day: number, month: string) {
  const today = new Date();
  const build = (year: number) => {
    const last = new Date(Date.UTC(year, Number(month), 0)).getUTCDate();
    return `${year}-${month}-${String(Math.min(day, last)).padStart(2, "0")}`;
  };
  const thisYear = build(today.getFullYear());
  return thisYear >= today.toISOString().slice(0, 10) ? thisYear : build(today.getFullYear() + 1);
}

export function BillDialog({ bill, draft, accounts, categories, pockets, goals, onClose, onSaved }: {
  bill?: SubscriptionItem | null; draft?: RecurringSuggestion | null; accounts: DialogAccount[]; categories: CategoryItem[]; pockets: PocketItem[]; goals: GoalItem[];
  onClose: () => void; onSaved: (message: string) => void;
}) {
  const linked = bill?.pocket_id != null ? pockets.find((pocket) => pocket.id === bill.pocket_id) : undefined;
  const start = bill ?? draft;
  const [name, setName] = useState(start?.name ?? "");
  const [amount, setAmount] = useState(start ? groupDigits(start.amount) : "");
  const [category, setCategory] = useState(start?.category ?? "");
  const [cycle, setCycle] = useState<Cycle>(bill?.billing_type === "exact_date" ? "once" : bill?.billing_cycle === "yearly" ? "yearly" : "monthly");
  const anchor = bill?.exact_due_date ?? bill?.next_billing_date ?? "";
  const [month, setMonth] = useState(anchor.slice(5, 7) || String(new Date().getMonth() + 1).padStart(2, "0"));
  const [day, setDay] = useState(String(start?.billing_day ?? (anchor ? Number(anchor.slice(8, 10)) : "")));
  const [date, setDate] = useState(bill?.exact_due_date ?? bill?.next_billing_date ?? "");
  const [account, setAccount] = useState(start?.account ?? accounts[0]?.name ?? "");
  const [pocketId, setPocketId] = useState(linked?.id);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const once = cycle === "once";
  const expense = categories.filter((item) => item.type === "expense");
  const accountPockets = pockets.filter((pocket) => pocket.account_name === account);
  // A pocket can carry many bills, but one saving toward a goal stays with that goal.
  const takenBy = (pocket: PocketItem) => goals.find((goal) => goal.pocket_id === pocket.id)?.name;
  const picked = accountPockets.find((pocket) => pocket.id === pocketId);

  const submit = async () => {
    const value = parseAmount(amount);
    const dayValue = Number(day);
    if (!name.trim()) return setError("Isi nama tagihan dulu.");
    if (!value) return setError("Isi nominal dulu.");
    if (!category) return setError("Pilih kategorinya dulu.");
    if (once && !date) return setError("Pilih tanggal jatuh temponya.");
    if (!once && !(dayValue >= 1 && dayValue <= 31)) return setError("Isi tanggal 1 sampai 31.");
    const dueDate = once ? date : cycle === "yearly" ? nextYearly(dayValue, month) : null;
    setSaving(true);
    setError("");
    try {
      // A linked bill cannot change account, so it leaves its pocket first.
      if (bill && linked && account !== bill.account) await setBillPocket(bill.id, null);
      const response = await authFetch(bill ? `/api/v1/subscriptions/${bill.id}` : "/api/v1/subscriptions", {
        method: bill ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(), amount: value, category, account, billing_cycle: cycle === "yearly" ? "yearly" : "monthly",
          billing_type: once ? "exact_date" : "fixed_day",
          billing_day: once ? Number(date.slice(8, 10)) : dayValue,
          exact_due_date: dueDate,
          notes: bill?.notes ?? null,
        }),
      });
      if (!response.ok) throw new Error(await errorText(response, "Tagihan belum tersimpan. Coba lagi."));
      const saved: SubscriptionItem = await response.json();
      const nextPocket = picked?.id ?? null;
      const stillLinked = linked && account === bill?.account ? linked.id : null;
      if (nextPocket !== stillLinked) await setBillPocket(saved.id, nextPocket);
      onSaved(bill ? `${name.trim()} diperbarui.` : `Tagihan ${name.trim()} ditambahkan.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Tagihan belum tersimpan. Coba lagi.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog title={bill ? "Ubah tagihan" : "Tagihan baru"} size="wide" onClose={onClose} onSubmit={submit} error={error}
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
      <div className={styles.group}>
        <span className={styles.label}>Siklus</span>
        <Toggle label="Siklus" value={cycle} onChange={(next) => { setCycle(next); setError(""); }}
          options={[{ value: "monthly", label: "Tiap bulan" }, { value: "yearly", label: "Tiap tahun" }, { value: "once", label: "Tanggal tertentu" }]} />
      {once ? (
        <Field label="Jatuh tempo" type="date" value={date} onChange={(event) => { setDate(event.target.value); setError(""); }} />
      ) : (
        <div className={styles.pair}>
          <Field label={cycle === "yearly" ? "Tanggal" : "Tanggal tiap bulan"} inputMode="numeric" placeholder="1–31" value={day}
            onChange={(event) => { setDay(event.target.value.replace(/\D/g, "").slice(0, 2)); setError(""); }} />
          {cycle === "yearly" && (
            <div className={styles.group}>
              <span className={styles.label}>Bulan</span>
              <Dropdown label="Bulan" value={month} options={months} onChange={setMonth} />
            </div>
          )}
        </div>
      )}
      <p className={styles.hint}>{once ? "Ditagih sekali di tanggal itu, cocok untuk cicilan terakhir atau perpanjangan."
        : cycle === "yearly" ? `Ditagih tiap ${Number(day) || "…"} ${months.find((item) => item.value === month)?.label} setiap tahun.`
          : `Ditagih tiap tanggal ${Number(day) || "…"} setiap bulan.`}</p>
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

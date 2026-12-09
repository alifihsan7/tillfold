"use client";

import { useState } from "react";
import type { GoalItem } from "@/lib/goals";
import { authFetch, type PocketItem } from "@/lib/api";
import { AccountMark, Button, ChoiceGroup, Chip, Dialog, Field, Toggle } from "@/ui";
import type { GlyphName } from "@/ui/glyphs";
import { errorText, groupDigits, parseAmount } from "./amount";
import type { DialogAccount } from "./TransactionDialog";
import styles from "./dialogs.module.css";

export const goalKinds: { value: string; tone: string; glyph: GlyphName }[] = [
  { value: "Tabungan", tone: "cyanHub", glyph: "wallet" },
  { value: "Investasi", tone: "mintRise", glyph: "chart" },
  { value: "Darurat", tone: "coralFall", glyph: "archive" },
  { value: "Wishlist", tone: "amberGold", glyph: "target" },
  { value: "Lainnya", tone: "teal", glyph: "target" },
];
export const kindOf = (category: string) => goalKinds.find((kind) => kind.value === category) ?? goalKinds[0];

type Source = "pocket" | "account" | "manual";

export function GoalDialog({ goal, accounts, pockets, goals, onClose, onSaved }: {
  goal?: GoalItem | null; accounts: DialogAccount[]; pockets: PocketItem[]; goals: GoalItem[];
  onClose: () => void; onSaved: (message: string) => void;
}) {
  const [name, setName] = useState(goal?.name ?? "");
  const [target, setTarget] = useState(goal ? groupDigits(goal.target_amount) : "");
  const [category, setCategory] = useState(goal?.category ?? "Tabungan");
  const [source, setSource] = useState<Source>(goal?.pocket_id ? "pocket" : goal?.linked_account ? "account" : pockets.length ? "pocket" : "manual");
  const [pocketId, setPocketId] = useState(goal?.pocket_id ?? undefined);
  const [account, setAccount] = useState(goal?.linked_account ?? "");
  const [current, setCurrent] = useState(goal ? groupDigits(goal.manual_current_amount) : "");
  const [deadline, setDeadline] = useState(goal?.target_date ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const takenBy = (pocket: PocketItem) => (pocket.bills?.length ? pocket.bills.map((bill) => bill.name).join(", ") : undefined)
    ?? goals.find((other) => other.id !== goal?.id && other.pocket_id === pocket.id)?.name;
  const picked = pockets.find((pocket) => pocket.id === pocketId);
  const hint = source === "pocket" ? (picked ? `Progres ikut saldo kantong ${picked.name}. Isi kantongnya untuk menambah progres.` : "Pilih kantong yang menampung tabungan ini.")
    : source === "account" ? (account ? `Progres ikut saldo rekening ${account}.` : "Pilih rekening yang menampung tabungan ini.")
      : "Angka terkumpul kamu isi sendiri.";

  const submit = async () => {
    const amount = parseAmount(target);
    if (!name.trim()) return setError("Isi nama target dulu.");
    if (!amount) return setError("Isi nominal target dulu.");
    if (source === "pocket" && !pocketId) return setError("Pilih kantongnya dulu.");
    if (source === "account" && !account) return setError("Pilih rekeningnya dulu.");
    setSaving(true);
    setError("");
    try {
      const response = await authFetch(goal ? `/api/v1/goals/${goal.id}` : "/api/v1/goals", {
        method: goal ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(), target_amount: amount, category, target_date: deadline || null,
          manual_current_amount: source === "manual" ? parseAmount(current) : goal?.manual_current_amount ?? 0,
          pocket_id: source === "pocket" ? pocketId : null,
          linked_account: source === "account" ? account : null,
          icon: goal?.icon ?? "🎯", color: goal?.color ?? "emerald", notes: goal?.notes ?? null,
        }),
      });
      if (!response.ok) throw new Error(await errorText(response, "Target belum tersimpan. Coba lagi."));
      onSaved(goal ? `${name.trim()} diperbarui.` : `Target ${name.trim()} dibuat.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Target belum tersimpan. Coba lagi.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog title={goal ? "Ubah target" : "Target baru"} onClose={onClose} onSubmit={submit} error={error}
      footer={<><Button onClick={onClose}>Batal</Button><Button type="submit" variant="ink" disabled={saving}>{saving ? "Menyimpan…" : goal ? "Simpan" : "Buat target"}</Button></>}>
      <div className={styles.pair}>
        <Field label="Nama target" placeholder="Contoh: Liburan" value={name} onChange={(event) => { setName(event.target.value); setError(""); }} />
        <Field label="Target (Rp)" inputMode="numeric" placeholder="0" value={target}
          onChange={(event) => { setTarget(groupDigits(event.target.value)); setError(""); }} />
      </div>
      <ChoiceGroup label="Jenis">
        {goalKinds.map((kind) => (
          <Chip key={kind.value} solid selected={category === kind.value} lead={<span className={styles.kindDot} data-tone={kind.tone} />}
            onClick={() => setCategory(kind.value)}>{kind.value}</Chip>
        ))}
      </ChoiceGroup>
      <div className={styles.group}>
        <span className={styles.label}>Progres diambil dari</span>
        <Toggle label="Sumber progres" value={source} onChange={(value) => { setSource(value); setError(""); }} options={[
          { value: "pocket", label: "Kantong" }, { value: "account", label: "Rekening" }, { value: "manual", label: "Manual" },
        ]} />
        {source === "pocket" && (
          <div className={styles.chips}>
            {pockets.length === 0 && <p className={styles.hint}>Belum ada kantong. Buat dulu di Anggaran.</p>}
            {pockets.map((pocket) => {
              const owner = takenBy(pocket);
              return (
                <Chip key={pocket.id} solid selected={pocket.id === pocketId} aria-disabled={Boolean(owner)} title={owner ? `Sudah terhubung ke ${owner}` : undefined}
                  onClick={() => owner ? setError(`${pocket.name} sudah terhubung ke ${owner}.`) : (setPocketId(pocket.id), setError(""))}>
                  {pocket.name}<small className={styles.chipSub}>{pocket.account_name}</small>
                </Chip>
              );
            })}
          </div>
        )}
        {source === "account" && (
          <div className={styles.chips}>
            {accounts.map((item) => (
              <Chip key={item.name} solid selected={item.name === account} lead={<AccountMark name={item.name} type={item.type} />}
                onClick={() => { setAccount(item.name); setError(""); }}>{item.name}</Chip>
            ))}
          </div>
        )}
        {source === "manual" && (
          <Field label="Sudah terkumpul (Rp)" inputMode="numeric" placeholder="0" value={current}
            onChange={(event) => setCurrent(groupDigits(event.target.value))} />
        )}
        <p className={styles.hint}>{hint}</p>
      </div>
      <Field label="Deadline (opsional)" type="date" value={deadline} onChange={(event) => setDeadline(event.target.value)} />
    </Dialog>
  );
}

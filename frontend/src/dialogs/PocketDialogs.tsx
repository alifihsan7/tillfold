"use client";

import { useState } from "react";
import type { GoalItem } from "@/lib/goals";
import {
  authFetch, createAccountPocket, setPocketBills, transferPocketBalance, updatePockets, type PocketItem,
} from "@/lib/api";
import type { CategoryItem } from "@/lib/categories";
import type { SubscriptionItem } from "@/lib/subscriptions";
import { Button, CategoryTile, ChoiceGroup, Chip, Dialog, Field, Toggle } from "@/ui";
import { Glyph } from "@/ui/glyphs";
import { errorText, groupDigits, parseAmount } from "./amount";
import styles from "./dialogs.module.css";

export const pocketRoles = [
  { value: "operasional", label: "Belanja", glyph: "wallet", tone: "amberGold" },
  { value: "tagihan", label: "Tagihan", glyph: "receipt", tone: "cyanHub" },
  { value: "tabungan", label: "Tabungan", glyph: "target", tone: "mintRise" },
  { value: "darurat", label: "Dana darurat", glyph: "archive", tone: "coralFall" },
  { value: "investasi", label: "Investasi", glyph: "chart", tone: "teal" },
] as const;

export const roleOf = (role?: string) => pocketRoles.find((item) => item.value === role) ?? pocketRoles[0];
const balanceOf = (pocket: PocketItem) => pocket.balance ?? pocket.remaining_amount ?? 0;
const failure = (cause: unknown, fallback: string) => cause instanceof Error ? cause.message : fallback;

export function RoleTile({ role, size = 30 }: { role?: string; size?: number }) {
  const meta = roleOf(role);
  return (
    <span className={styles.roleTile} data-tone={meta.tone} style={{ width: size, height: size }} aria-hidden="true">
      <Glyph name={meta.glyph} size={Math.round(size * 0.5)} />
    </span>
  );
}

function useSave(run: () => Promise<void>) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const save = async (fallback: string) => {
    if (saving) return;
    setSaving(true);
    setError("");
    try { await run(); } catch (cause) { setError(failure(cause, fallback)); } finally { setSaving(false); }
  };
  return { saving, error, setError, save };
}

export function PocketMoveDialog({ accountId, accountName, pockets, from, to, formatRupiah, onClose, onSaved }: {
  accountId: number; accountName: string; pockets: PocketItem[]; from?: number; to?: number;
  formatRupiah: (value: number) => string; onClose: () => void; onSaved: (message: string) => void;
}) {
  const [source, setSource] = useState(from ?? pockets[0]?.id);
  const [target, setTarget] = useState(to ?? pockets.find((pocket) => pocket.id !== (from ?? pockets[0]?.id))?.id);
  const [amount, setAmount] = useState("");
  const sourcePocket = pockets.find((pocket) => pocket.id === source);
  const targetPocket = pockets.find((pocket) => pocket.id === target);
  const gap = targetPocket ? Math.min(Math.max(0, (targetPocket.target_amount ?? 0) - balanceOf(targetPocket)), sourcePocket ? balanceOf(sourcePocket) : 0) : 0;
  const value = parseAmount(amount);
  const { saving, error, setError, save } = useSave(async () => {
    await transferPocketBalance({ account_id: accountId, from_pocket_id: source, to_pocket_id: target, amount: value });
    onSaved(`${formatRupiah(value)} dipindah ke ${targetPocket?.name}.`);
  });
  const submit = () => {
    if (!source || !target || source === target) return setError("Pilih dua kantong yang berbeda.");
    if (!value) return setError("Isi jumlah dulu.");
    if (sourcePocket && value > balanceOf(sourcePocket)) return setError(`Saldo ${sourcePocket.name} cuma ${formatRupiah(balanceOf(sourcePocket))}.`);
    void save("Saldo belum dipindah. Coba lagi.");
  };
  const chip = (pocket: PocketItem, selected: boolean, pick: () => void) => (
    <Chip key={pocket.id} solid selected={selected} lead={<RoleTile role={pocket.uses_unallocated_cash ? undefined : pocket.role} size={28} />} onClick={pick}>
      {pocket.name}<span className={styles.tag}>{formatRupiah(balanceOf(pocket))}</span>
    </Chip>
  );
  return (
    <Dialog title={to && from ? "Isi kantong" : "Pindah saldo"} subtitle={`Kantong ${accountName} · saldo rekening tidak berubah`}
      onClose={onClose} onSubmit={submit} error={error}
      footer={<><Button onClick={onClose}>Batal</Button><Button type="submit" variant="ink" disabled={saving}>{saving ? "Memindahkan…" : "Pindahkan"}</Button></>}>
      <ChoiceGroup label="Dari kantong">
        {pockets.map((pocket) => chip(pocket, pocket.id === source, () => { setSource(pocket.id); if (pocket.id === target) setTarget(undefined); }))}
      </ChoiceGroup>
      <ChoiceGroup label="Ke kantong">
        {pockets.filter((pocket) => pocket.id !== source).map((pocket) => chip(pocket, pocket.id === target, () => setTarget(pocket.id)))}
      </ChoiceGroup>
      <Field label="Jumlah (Rp)" size="lg" inputMode="numeric" placeholder="0" value={amount}
        onChange={(event) => { setAmount(groupDigits(event.target.value)); setError(""); }} />
      {gap > 0 && value !== gap && (
        <Button size="sm" onClick={() => setAmount(groupDigits(gap))}>Isi kekurangan {formatRupiah(gap)}</Button>
      )}
    </Dialog>
  );
}

export function PocketLinkDialog({ pocket, pockets, accountName, categories, bills, goals, formatRupiah, onClose, onSaved }: {
  pocket: PocketItem; pockets: PocketItem[]; accountName: string; categories: CategoryItem[];
  bills: SubscriptionItem[]; goals: GoalItem[]; formatRupiah: (value: number) => string;
  onClose: () => void; onSaved: (message: string) => void;
}) {
  const expense = categories.filter((item) => item.type === "expense");
  const linkedGoal = goals.find((goal) => goal.pocket_id === pocket.id);
  const [picked, setPicked] = useState(() => new Set(expense.filter((item) => item.pocket_id === pocket.id).map((item) => item.id)));
  const [kind, setKind] = useState<"bill" | "goal">(linkedGoal ? "goal" : "bill");
  const currentBills = (pocket.bills ?? []).map((item) => item.id);
  const [chosenBills, setChosenBills] = useState(() => new Set(currentBills));
  const [goal, setGoal] = useState<number | null>(linkedGoal?.id ?? null);
  const ownBills = bills.filter((item) => (item.is_active || currentBills.includes(item.id)) && item.account.toLowerCase() === accountName.toLowerCase());
  const billHome = (item: SubscriptionItem) => item.pocket_id != null && item.pocket_id !== pocket.id ? pockets.find((other) => other.id === item.pocket_id)?.name : undefined;
  const goalTaken = (item: GoalItem) => item.pocket_id != null && item.pocket_id !== pocket.id;
  const linked = Boolean(currentBills.length || linkedGoal);

  const { saving, error, save } = useSave(async () => {
    const changed = expense.filter((item) => (item.pocket_id === pocket.id) !== picked.has(item.id));
    for (const item of changed) {
      const response = await authFetch(`/api/v1/categories/${item.id}`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pocket_id: picked.has(item.id) ? pocket.id : null }),
      });
      if (!response.ok) throw new Error(await errorText(response, `Kategori ${item.name} belum tersimpan.`));
    }
    const nextBills = kind === "bill" ? Array.from(chosenBills) : [];
    const sameBills = nextBills.length === currentBills.length && nextBills.every((id) => currentBills.includes(id));
    if (!sameBills) await setPocketBills(pocket.id, nextBills);
    const nextGoal = kind === "goal" ? goal : null;
    if ((linkedGoal?.id ?? null) !== nextGoal) {
      if (linkedGoal) await setGoalPocket(linkedGoal.id, null);
      if (nextGoal) await setGoalPocket(nextGoal, pocket.id);
    }
    onSaved(`Kantong ${pocket.name} diperbarui.`);
  });

  const unlink = () => { setChosenBills(new Set()); setGoal(null); };
  const toggleBill = (id: number) => setChosenBills((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const toggleCategory = (id: number) => setPicked((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  return (
    <Dialog title={`Atur kantong ${pocket.name}`} subtitle={`Rekening induk: ${accountName}`} onClose={onClose}
      onSubmit={() => void save("Perubahan belum tersimpan. Coba lagi.")} error={error}
      footer={<>
        {linked && (chosenBills.size > 0 || goal) && <Button onClick={unlink}>Lepas tautan</Button>}
        <span style={{ flex: 1 }} />
        <Button onClick={onClose}>Batal</Button>
        <Button type="submit" variant="ink" disabled={saving}>{saving ? "Menyimpan…" : "Simpan"}</Button>
      </>}>
      <ChoiceGroup label="Kategori yang diambil dari kantong ini">
        {expense.map((item) => {
          const elsewhere = item.pocket_id != null && item.pocket_id !== pocket.id && !picked.has(item.id);
          return (
            <Chip key={item.id} solid selected={picked.has(item.id)} lead={<CategoryTile name={item.name} categories={categories} size={28} />}
              title={elsewhere ? "Sekarang diambil dari kantong lain" : undefined} onClick={() => toggleCategory(item.id)}>
              {item.name}{elsewhere && <span className={styles.tag}>kantong lain</span>}
            </Chip>
          );
        })}
        <p className={styles.hint}>Pengeluaran {accountName} dengan kategori ini otomatis dicatat dari kantong ini. Kategori tanpa kantong masuk ke kas bebas.</p>
      </ChoiceGroup>
      <div className={styles.linkHead}>
        <span className={styles.label}>Tautkan ke</span>
        <Toggle label="Jenis tautan" value={kind} onChange={setKind}
          options={[{ value: "bill", label: "Tagihan" }, { value: "goal", label: "Target tabungan" }]} />
      </div>
      {kind === "bill" ? (
        <div role="group" aria-label="Tagihan" className={styles.radios}>
          {ownBills.length === 0 && <p className={styles.note}>Belum ada tagihan aktif dari {accountName}. Tambahkan di Rencana › Tagihan.</p>}
          {ownBills.map((item) => {
            const home = billHome(item);
            return (
              <button key={item.id} type="button" role="checkbox" aria-checked={chosenBills.has(item.id)} data-pick
                className={styles.radio} onClick={() => toggleBill(item.id)}>
                <span className={styles.check} aria-hidden="true">{chosenBills.has(item.id) && <Glyph name="check" size={12} weight={3} />}</span>
                <span><strong>{item.name}</strong><small>{home && !chosenBills.has(item.id) ? `Sekarang di kantong ${home}` : home ? `Pindah dari kantong ${home}` : !item.is_active ? "Dijeda" : item.category}</small></span>
                <strong>{formatRupiah(item.amount)}</strong>
              </button>
            );
          })}
          <p className={styles.hint}>Bisa pilih beberapa tagihan. Target kantong jadi jumlah semua tagihan aktif di dalamnya.</p>
        </div>
      ) : (
        <div role="radiogroup" aria-label="Target tabungan" className={styles.radios}>
          {goals.length === 0 && <p className={styles.note}>Belum ada target tabungan. Buat di Rencana › Target tabungan.</p>}
          {goals.filter((item) => item.is_active).map((item) => (
            <button key={item.id} type="button" role="radio" aria-checked={goal === item.id} disabled={goalTaken(item)}
              className={styles.radio} onClick={() => setGoal(goal === item.id ? null : item.id)}>
              <span className={styles.dot} aria-hidden="true" />
              <span><strong>{item.name}</strong><small>{goalTaken(item) ? `Sudah ikut kantong ${item.pocket_name ?? "lain"}` : item.target_date ?? "Tanpa tenggat"}</small></span>
              <strong>{formatRupiah(item.target_amount)}</strong>
            </button>
          ))}
          <p className={styles.hint}>Satu target untuk satu kantong. Progres target ikut saldo kantong ini.</p>
        </div>
      )}
    </Dialog>
  );
}

async function setGoalPocket(goalId: number, pocketId: number | null) {
  const response = await authFetch(`/api/v1/goals/${goalId}`, {
    method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pocket_id: pocketId }),
  });
  if (!response.ok) throw new Error(await errorText(response, "Target tabungan belum tertaut."));
}

export function PocketCreateDialog({ accountId, accountName, onClose, onSaved }: {
  accountId: number; accountName: string; onClose: () => void; onSaved: (message: string) => void;
}) {
  const [name, setName] = useState("");
  const [role, setRole] = useState<string>("operasional");
  const [target, setTarget] = useState("");
  const [allocation, setAllocation] = useState("");
  const { saving, error, setError, save } = useSave(async () => {
    await createAccountPocket({ account_id: accountId, name: name.trim(), role, target_amount: parseAmount(target), allocation_amount: parseAmount(allocation) });
    onSaved(`Kantong ${name.trim()} dibuat.`);
  });
  return (
    <Dialog title="Tambah kantong" subtitle={`Di rekening ${accountName}`} onClose={onClose}
      onSubmit={() => name.trim() ? void save("Kantong belum dibuat. Coba lagi.") : setError("Beri nama kantong dulu.")} error={error}
      footer={<><Button onClick={onClose}>Batal</Button><Button type="submit" variant="ink" disabled={saving}>{saving ? "Menyimpan…" : "Buat kantong"}</Button></>}>
      <Field label="Nama kantong" placeholder="Contoh: Belanja harian" value={name} onChange={(event) => setName(event.target.value)} />
      <ChoiceGroup label="Jenis">
        {pocketRoles.map((item) => (
          <Chip key={item.value} solid selected={role === item.value} lead={<RoleTile role={item.value} size={28} />} onClick={() => setRole(item.value)}>{item.label}</Chip>
        ))}
      </ChoiceGroup>
      <div className={styles.pair}>
        <Field label="Target (Rp)" inputMode="numeric" placeholder="0" value={target} onChange={(event) => setTarget(groupDigits(event.target.value))} />
        <Field label="Alokasi per siklus (Rp)" inputMode="numeric" placeholder="0" value={allocation} onChange={(event) => setAllocation(groupDigits(event.target.value))} />
      </div>
      <p className={styles.hint}>Alokasi per siklus dipindah dari kas bebas tiap gaji masuk. Kosongkan kalau mau diisi manual.</p>
    </Dialog>
  );
}

export function PocketTargetsDialog({ accountId, pockets, formatRupiah, onClose, onSaved }: {
  accountId: number; pockets: PocketItem[]; formatRupiah: (value: number) => string;
  onClose: () => void; onSaved: (message: string) => void;
}) {
  const [targets, setTargets] = useState(() => Object.fromEntries(pockets.map((pocket) => [pocket.id, groupDigits(pocket.target_amount ?? 0)])));
  const { saving, error, save } = useSave(async () => {
    await updatePockets(pockets.map((pocket) => ({ id: pocket.id, target_amount: parseAmount(targets[pocket.id] ?? "") })), accountId);
    onSaved("Target kantong disimpan.");
  });
  return (
    <Dialog title="Atur target kantong" onClose={onClose} onSubmit={() => void save("Target belum tersimpan. Coba lagi.")} error={error}
      footer={<><Button onClick={onClose}>Batal</Button><Button type="submit" variant="ink" disabled={saving}>{saving ? "Menyimpan…" : "Simpan target"}</Button></>}>
      {pockets.map((pocket) => (
        <div key={pocket.id} className={styles.targetRow}>
          <RoleTile role={pocket.role} size={34} />
          <span><strong>{pocket.name}</strong><small>Saldo {formatRupiah(balanceOf(pocket))}{pocket.bills?.length ? " · ikut tagihan" : ""}</small></span>
          <input className={styles.targetInput} inputMode="numeric" aria-label={`Target ${pocket.name}`} placeholder="0"
            disabled={Boolean(pocket.bills?.length)} value={targets[pocket.id] ?? ""}
            onChange={(event) => setTargets((current) => ({ ...current, [pocket.id]: groupDigits(event.target.value) }))} />
        </div>
      ))}
    </Dialog>
  );
}

export function PocketNameDialog({ pocket, accountName, onClose, onSaved }: {
  pocket: PocketItem; accountName: string; onClose: () => void; onSaved: (message: string) => void;
}) {
  const [name, setName] = useState(pocket.name);
  const { saving, error, setError, save } = useSave(async () => {
    const response = await authFetch(`/api/v1/pockets/${pocket.id}`, {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: name.trim() }),
    });
    if (!response.ok) throw new Error(await errorText(response, "Nama kantong belum tersimpan."));
    onSaved(`Kantong diganti jadi ${name.trim()}.`);
  });
  return (
    <Dialog title="Ubah nama kantong" subtitle={`Di rekening ${accountName}`} onClose={onClose}
      onSubmit={() => name.trim() ? void save("Nama kantong belum tersimpan.") : setError("Beri nama kantong dulu.")} error={error}
      footer={<><Button onClick={onClose}>Batal</Button><Button type="submit" variant="ink" disabled={saving}>{saving ? "Menyimpan…" : "Simpan"}</Button></>}>
      <Field label="Nama kantong" placeholder="Contoh: Servis motor" value={name} onChange={(event) => { setName(event.target.value); setError(""); }} />
    </Dialog>
  );
}

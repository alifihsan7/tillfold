"use client";

import { Bone } from "@/ui/Skeleton";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import type { AccountItem } from "@/lib/accounts";
import type { GoalItem } from "@/lib/goals";
import { PocketCreateDialog, PocketLinkDialog, PocketMoveDialog, PocketTargetsDialog, RoleTile, roleOf } from "@/dialogs/PocketDialogs";
import { findService, serviceVars } from "@/lib/services";
import { getPockets, type PocketItem, type PocketsSummaryResponse } from "@/lib/api";
import type { CategoryItem } from "@/lib/categories";
import { summarizePocketCash } from "@/lib/pocketCashSummary";
import type { SubscriptionItem } from "@/lib/subscriptions";
import { AccountMark, Button, CategoryTile, Chip, Dropdown } from "@/ui";
import { Glyph } from "@/ui/glyphs";
import styles from "./budget.module.css";

type Dialog =
  | { kind: "move"; from?: number; to?: number }
  | { kind: "targets" }
  | { kind: "create" }
  | { kind: "link"; pocket: PocketItem };

const balanceOf = (pocket: PocketItem) => pocket.balance ?? pocket.remaining_amount ?? 0;
const pocketCount = (data: PocketsSummaryResponse) => {
  const count = summarizePocketCash(data.pockets ?? data.items ?? []).allocatedPockets.length;
  return count ? `${count} kantong` : "Tanpa kantong";
};

export function PocketBoard({ accounts, categories, bills, goals, cycleStart, cycleEnd, refreshSignal, formatRupiah, onToast, onChanged }: {
  accounts: AccountItem[]; categories: CategoryItem[]; bills: SubscriptionItem[]; goals: GoalItem[];
  cycleStart?: string; cycleEnd?: string; refreshSignal: number; formatRupiah: (value: number) => string;
  onToast: (message: string) => void; onChanged: () => void;
}) {
  const choices = accounts.filter((account): account is AccountItem & { id: number } => typeof account.id === "number");
  const [selectedId, setSelectedId] = useState(choices[0]?.id);
  const selected = choices.find((account) => account.id === selectedId) ?? choices[0];
  // Every account's pockets load together, so switching accounts swaps instantly instead of flashing a skeleton.
  const [loaded, setLoaded] = useState<Record<number, PocketsSummaryResponse>>({});
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const ids = choices.map((account) => account.id).join(",");

  const load = useCallback(async (signal?: AbortSignal) => {
    const accountIds = ids ? ids.split(",").map(Number) : [];
    if (!accountIds.length) return;
    setError("");
    try {
      const results = await Promise.all(accountIds.map((id) => getPockets(id, cycleStart, cycleEnd, signal)));
      if (signal?.aborted) return;
      setLoaded(Object.fromEntries(accountIds.map((id, index) => [id, results[index]])));
    } catch (cause) {
      if (!signal?.aborted) setError(cause instanceof Error ? cause.message : "Kantong gagal dimuat.");
    }
  }, [ids, cycleStart, cycleEnd]);

  useEffect(() => {
    const request = new AbortController();
    void load(request.signal);
    return () => request.abort();
  }, [load, refreshSignal]);

  if (!selected) return (
    <section className={styles.board}><div className={styles.loanEmpty}><p>Belum ada rekening</p><p>Tambahkan rekening dulu sebelum membuat kantong.</p></div></section>
  );

  const data = loaded[selected.id] ?? null;
  const pending = !data && !error;
  const pockets = [...(data?.pockets ?? data?.items ?? [])].sort((a, b) => a.name.localeCompare(b.name, "id"));
  const { freePocket, freeBalance, allocatedPockets, allocatedBalance } = summarizePocketCash(pockets);
  const total = data?.total_balance ?? freeBalance + allocatedBalance;
  const saved = (message: string) => { setDialog(null); onToast(message); void load(); onChanged(); };

  return (
    <section className={styles.board} aria-labelledby="pocket-title">
      <div className={styles.boardHead}>
        <div className={styles.boardTitle}>
          <div><AccountMark name={selected.name} type={selected.type} size={34} /><h2 id="pocket-title">Kantong {selected.name}</h2></div>
          <dl className={styles.totals}>
            <div><dt>Total saldo</dt><dd>{pending ? <Bone w={96} h={18} /> : formatRupiah(total)}</dd></div>
            <div><dt>Kas bebas</dt><dd>{pending ? <Bone w={96} h={18} /> : formatRupiah(freeBalance)}</dd></div>
            <div><dt>Saldo di kantong</dt><dd>{pending ? <Bone w={96} h={18} /> : formatRupiah(allocatedBalance)}</dd></div>
          </dl>
        </div>
        <div className={styles.actions}>
          <Button variant="ink" size="md" disabled={pockets.length < 2} onClick={() => setDialog({ kind: "move" })}>
            <Glyph name="transfer" size={15} weight={2.2} />Pindah saldo
          </Button>
          <Button size="md" disabled={allocatedPockets.length === 0} onClick={() => setDialog({ kind: "targets" })}>Atur target</Button>
          <Button size="md" onClick={() => setDialog({ kind: "create" })}><Glyph name="plus" size={15} weight={2.4} />Tambah kantong</Button>
        </div>
      </div>

      <div className={styles.accountPick}>
        <Dropdown label="Rekening induk" prefix="Rekening:" value={String(selected.id)} onChange={(id) => setSelectedId(Number(id))}
          options={choices.map((account) => ({ value: String(account.id), label: account.name, lead: <AccountMark name={account.name} type={account.type} /> }))} />
      </div>
      <div className={`${styles.actions} ${styles.accountChips}`} role="group" aria-label="Rekening induk">
        {choices.map((account) => (
          <Chip key={account.id} solid selected={account.id === selected.id} lead={<AccountMark name={account.name} type={account.type} />}
            onClick={() => setSelectedId(account.id)}>
            {account.name}
            {loaded[account.id] && <span className={styles.chipCount}>{pocketCount(loaded[account.id])}</span>}
          </Chip>
        ))}
      </div>

      {error ? (
        <div className={styles.loanEmpty}><p>Kantong gagal dimuat</p><p>{error}</p><Button size="sm" onClick={() => void load()}>Coba lagi</Button></div>
      ) : pending ? (
        <div className={styles.pockets} aria-busy="true" aria-label="Memuat kantong">
          <Bone h={72} r={22} className={styles.pocketLoading} /><Bone h={180} r={22} className={styles.pocketLoading} /><Bone h={180} r={22} className={styles.pocketLoading} />
        </div>
      ) : (
        <div className={styles.pockets}>
          {freePocket && (
            <div className={styles.free}>
              <div><RoleTile size={34} /><span><strong>{freePocket.name}</strong><small>Belum masuk kantong</small></span></div>
              <span><small>Saldo</small><span className={styles.freeAmount}>{formatRupiah(freeBalance)}</span></span>
              {allocatedPockets.length > 0 && (
                <Button variant="light" size="sm" className={styles.freeAction} aria-label="Alokasikan kas bebas"
                  onClick={() => setDialog({ kind: "move", from: freePocket.id })}>Alokasikan</Button>
              )}
            </div>
          )}
          {allocatedPockets.length === 0 && (
            <div className={styles.noPockets}>
              <p>Belum ada kantong</p>
              <p>Semua saldo {selected.name} masih kas bebas. Bagi ke kantong kalau ada yang mau dipisah, misalnya tagihan atau tabungan.</p>
              <Button variant="ink" size="sm" onClick={() => setDialog({ kind: "create" })}>Tambah kantong</Button>
            </div>
          )}
          {allocatedPockets.map((pocket) => {
            const balance = balanceOf(pocket);
            const target = pocket.target_amount ?? 0;
            const short = Math.max(0, target - balance);
            const linkedCategories = categories.filter((item) => item.pocket_id === pocket.id);
            const goal = goals.find((item) => item.pocket_id === pocket.id);
            const bills = pocket.bills ?? [];
            const billsOff = bills.filter((bill) => bill.status !== "active").length;
            const billMarks = bills.map((bill) => ({ bill, service: findService(bill.name) })).filter(({ service }) => service?.mark).slice(0, 3);
            const fill = target > 0 ? Math.min(100, Math.round(balance / target * 100)) : 0;
            return (
              <article key={pocket.id} className={styles.pocket} aria-label={pocket.name}>
                <div className={styles.pocketHead}>
                  <RoleTile role={pocket.role} size={34} />
                  <div>
                    <h3>{pocket.name}</h3>
                    <span className={styles.sub}>{roleOf(pocket.role).label}</span>
                    {bills.length ? (
                      <button type="button" className={styles.pill} data-linked="true" data-kind="bill" data-off={billsOff === bills.length}
                        aria-label={`Atur kantong ${pocket.name}`} onClick={() => setDialog({ kind: "link", pocket })}>
                        {billMarks.length ? (
                          <span className={styles.tiles}>{billMarks.map(({ bill, service }) => (
                            <span key={bill.id} className={styles.billMark} style={serviceVars(service!) as CSSProperties}><img src={service!.mark} alt="" /></span>
                          ))}</span>
                        ) : <Glyph name="link" size={12} />}
                        <span>{bills.map((bill) => bill.name).join(", ")}{billsOff ? ` · ${billsOff === bills.length ? "tidak aktif" : `${billsOff} tidak aktif`}` : ""}</span>
                      </button>
                    ) : goal && (
                      <button type="button" className={styles.pill} data-linked="true" data-kind="goal"
                        aria-label={`Atur kantong ${pocket.name}`} onClick={() => setDialog({ kind: "link", pocket })}>
                        <Glyph name="target" size={12} /><span>{goal.name}</span>
                      </button>
                    )}
                    <button type="button" className={styles.pill} data-linked={linkedCategories.length > 0}
                      aria-label={`Atur kategori ${pocket.name}`} onClick={() => setDialog({ kind: "link", pocket })}>
                      {linkedCategories.length ? <>
                        <span className={styles.tiles}>{linkedCategories.slice(0, 3).map((item) => <CategoryTile key={item.id} name={item.name} categories={categories} size={22} />)}</span>
                        <span>{linkedCategories.map((item) => item.name).join(", ")}</span>
                      </> : <><Glyph name="plus" size={12} weight={2.4} /><span>Kategori</span></>}
                    </button>
                  </div>
                </div>
                <div>
                  <span className={styles.balanceLabel}>Saldo tersisa</span>
                  <p className={styles.balance} data-negative={balance < 0}>{formatRupiah(balance)}</p>
                </div>
                {pocket.allocation_amount != null && (
                  <dl className={styles.pair}>
                    <div><dt>Alokasi siklus</dt><dd>{formatRupiah(pocket.allocation_amount)}</dd></div>
                    <div><dt>Terpakai</dt><dd>{formatRupiah(pocket.spent_amount ?? 0)}</dd></div>
                  </dl>
                )}
                {target > 0 && (
                  <div className={styles.target}>
                    <div><span>{bills.length ? (bills.length > 1 ? `Target ${bills.length} tagihan` : "Target tagihan") : goal?.target_date ? `Target · ${goal.target_date}` : "Target"}</span><span>{formatRupiah(target)}</span></div>
                    <div className={styles.meter} role="progressbar" aria-label={`Kecukupan ${pocket.name}`} aria-valuenow={fill} aria-valuemin={0} aria-valuemax={100}>
                      <span data-met={short === 0} style={{ width: `${fill}%` }} />
                    </div>
                    <span className={styles.targetNote} data-met={short === 0}>{short === 0 ? "Saldo cukup untuk target" : `Kurang ${formatRupiah(short)}`}</span>
                  </div>
                )}
                <div className={styles.pocketActions}>
                  <Button variant="ink" size="sm" aria-label={`Isi kantong ${pocket.name}`}
                    onClick={() => setDialog({ kind: "move", from: freePocket?.id, to: pocket.id })}>Isi kantong</Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {dialog?.kind === "move" && (
        <PocketMoveDialog accountId={selected.id} accountName={selected.name} pockets={pockets} from={dialog.from} to={dialog.to}
          formatRupiah={formatRupiah} onClose={() => setDialog(null)} onSaved={saved} />
      )}
      {dialog?.kind === "targets" && (
        <PocketTargetsDialog accountId={selected.id} pockets={allocatedPockets} formatRupiah={formatRupiah} onClose={() => setDialog(null)} onSaved={saved} />
      )}
      {dialog?.kind === "create" && (
        <PocketCreateDialog accountId={selected.id} accountName={selected.name} onClose={() => setDialog(null)} onSaved={saved} />
      )}
      {dialog?.kind === "link" && (
        <PocketLinkDialog pocket={dialog.pocket} pockets={pockets} accountName={selected.name} categories={categories} bills={bills}
          goals={goals} formatRupiah={formatRupiah} onClose={() => setDialog(null)} onSaved={saved} />
      )}
    </section>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowLeftRight, Landmark, Link2, Pencil, Plus, Receipt, ShieldCheck, Tag, TrendingUp, Wallet } from "@/components/icons";
import { AddPocketModal } from "@/components/AddPocketModal";
import type { AccountItem } from "@/components/AccountGrid";
import { EditPocketsModal } from "@/components/EditPocketsModal";
import { Button, Chip, ChipGroup, EmptyState, ErrorNote, Meter, Panel } from "@/components/kit";
import { LinkPocketBillModal } from "@/components/LinkPocketBillModal";
import { TransferPocketModal } from "@/components/TransferPocketModal";
import { Skeleton } from "@/components/ui/Skeleton";
import { getPockets, type PocketItem, type PocketsSummaryResponse } from "@/lib/api";
import type { CategoryItem } from "@/lib/categories";
import { categoryTone } from "@/lib/categoryTone";
import { findInstitution, initials } from "@/lib/institutions";
import { summarizePocketCash } from "@/lib/pocketCashSummary";
import { PocketCategoriesModal } from "./PocketCategoriesModal";
import styles from "./budget.module.css";

const roleIcon: Record<string, typeof Wallet> = {
  operasional: Wallet, tagihan: Receipt, tabungan: Landmark, darurat: ShieldCheck, investasi: TrendingUp,
};
const roleLabel: Record<string, string> = {
  operasional: "Belanja", tagihan: "Tagihan", tabungan: "Tabungan", darurat: "Dana darurat", investasi: "Investasi",
};
const roleTone: Record<string, string> = {
  operasional: "amberGold", tagihan: "cyanHub", tabungan: "mintRise", darurat: "coralFall", investasi: "teal",
};

interface PocketBoardProps {
  accounts: AccountItem[];
  categories: CategoryItem[];
  cycleStart?: string;
  cycleEnd?: string;
  refreshSignal?: number;
  formatRupiah: (value: number) => string;
  onToast?: (message: string) => void;
  onDataLoaded?: (data: PocketsSummaryResponse) => void;
  onCategoriesChanged: () => void;
}

type Dialog =
  | { kind: "transfer"; from?: number; to?: number }
  | { kind: "targets" }
  | { kind: "add" }
  | { kind: "bill"; pocketId: number }
  | { kind: "categories"; pocket: PocketItem };

export function PocketBoard({
  accounts, categories, cycleStart, cycleEnd, refreshSignal = 0, formatRupiah, onToast, onDataLoaded, onCategoriesChanged,
}: PocketBoardProps) {
  const choices = accounts.filter((account): account is AccountItem & { id: number } => typeof account.id === "number");
  const [selectedId, setSelectedId] = useState(choices[0]?.id);
  const selected = choices.find((account) => account.id === selectedId) ?? choices[0];
  const [data, setData] = useState<PocketsSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const loaded = useRef(onDataLoaded);
  loaded.current = onDataLoaded;

  const load = useCallback(async (signal?: AbortSignal) => {
    if (!selected) return;
    setLoading(true);
    setError("");
    try {
      const result = await getPockets(selected.id, cycleStart, cycleEnd, signal);
      if (signal?.aborted) return;
      setData(result);
      loaded.current?.(result);
    } catch (cause) {
      if (!signal?.aborted) setError(cause instanceof Error ? cause.message : "Kantong gagal dimuat.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [selected, cycleStart, cycleEnd]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load, refreshSignal]);

  if (!selected) return (
    <Panel title="Kantong"><EmptyState message="Tambahkan rekening dulu sebelum membuat kantong." /></Panel>
  );

  const pockets = [...(data?.pockets ?? data?.items ?? [])].sort((a, b) => a.name.localeCompare(b.name, "id"));
  const { freePocket, freeBalance, allocatedPockets, allocatedBalance } = summarizePocketCash(pockets);
  const total = data?.total_balance ?? data?.total_pocket_balance ?? freeBalance + allocatedBalance;
  const institution = findInstitution(selected.name, selected.type);
  const refresh = (message: string) => { void load(); onToast?.(message); };

  return (
    <Panel order={2}>
      <div className={styles.boardHead}>
        <h2 className={styles.boardTitle}>
          {institution.mark ? <img src={institution.mark} alt="" /> : null}
          Kantong {selected.name}
        </h2>
        <dl className={styles.totals}>
          <div><dt>Total saldo</dt><dd>{formatRupiah(total)}</dd></div>
          <div><dt>Kas bebas</dt><dd>{formatRupiah(freeBalance)}</dd></div>
          <div><dt>Saldo sub-kantong</dt><dd>{formatRupiah(allocatedBalance)}</dd></div>
        </dl>
        <div className={styles.actions}>
          <Button variant="primary" disabled={pockets.length < 2} onClick={() => setDialog({ kind: "transfer" })}
            title={pockets.length < 2 ? "Butuh minimal dua kantong" : undefined}>
            <ArrowLeftRight size={16} aria-hidden="true" /> Pindah saldo
          </Button>
          <Button disabled={pockets.length === 0} onClick={() => setDialog({ kind: "targets" })}>
            <Pencil size={15} aria-hidden="true" /> Atur target
          </Button>
          <Button onClick={() => setDialog({ kind: "add" })}><Plus size={16} aria-hidden="true" /> Tambah kantong</Button>
        </div>
      </div>

      <ChipGroup label="Rekening induk">
        {choices.map((account) => {
          const mark = findInstitution(account.name, account.type).mark;
          return (
            <Chip key={account.id} className={styles.accountChip} selected={account.id === selected.id}
              onClick={() => setSelectedId(account.id)}>
              {mark ? <img src={mark} alt="" /> : <span className={styles.chipMono} aria-hidden="true">{initials(account.name)}</span>}
              {account.name}
              {account.id === selected.id && data && <span className={styles.chipCount}>{allocatedPockets.length} kantong</span>}
            </Chip>
          );
        })}
      </ChipGroup>

      {error ? <ErrorNote message={error} onRetry={() => void load()} /> : loading && !data ? (
        <div className={styles.grid}>{[1, 2, 3].map((item) => <Skeleton key={item} className="h-48 w-full" />)}</div>
      ) : (
        <>
          {freePocket && (
            <div className={styles.free}>
              <div><strong>{freePocket.name}</strong><small>Belum dialokasikan</small></div>
              <div><small>Kas bebas</small><span className={styles.freeAmount}>{formatRupiah(freeBalance)}</span></div>
              {allocatedPockets.length > 0 && (
                <button type="button" className={styles.freeAction} onClick={() => setDialog({ kind: "transfer", from: freePocket.id })}>
                  Alokasikan
                </button>
              )}
            </div>
          )}
          {allocatedPockets.length === 0 ? (
            <EmptyState message="Belum ada kantong. Buat kantong untuk memisahkan uang belanja, tagihan, atau tabungan."
              action={<Button size="sm" onClick={() => setDialog({ kind: "add" })}>Tambah kantong</Button>} />
          ) : (
            <div className={styles.grid}>
              {allocatedPockets.map((pocket, index) => {
                const role = pocket.role ?? "operasional";
                const Icon = roleIcon[role] ?? Wallet;
                const balance = pocket.balance ?? pocket.remaining_amount ?? 0;
                const target = pocket.target_amount ?? 0;
                const linkedCategories = categories.filter((item) => item.pocket_id === pocket.id);
                const billActive = pocket.subscription_status === "active";
                const shortfall = Math.max(0, target - balance);
                return (
                  <article key={pocket.id} className={styles.card} style={{ "--order": index } as CSSProperties} aria-label={pocket.name}>
                    <div className={styles.cardHead}>
                      <span className={styles.cardIcon} data-tone={roleTone[role]} aria-hidden="true"><Icon size={17} /></span>
                      <div>
                        <h3 className={styles.cardName}>{pocket.name}</h3>
                        <p className={styles.cardRole}>{roleLabel[role] ?? role}</p>
                      </div>
                    </div>
                    <div className={styles.links}>
                      {pocket.subscription_id ? (
                        <button type="button" className={styles.link} data-state={billActive ? "on" : "off"}
                          onClick={() => setDialog({ kind: "bill", pocketId: pocket.id })}>
                          <Link2 size={12} aria-hidden="true" />
                          {pocket.subscription_name ?? "Tagihan"}{billActive ? "" : " · tidak aktif"}
                        </button>
                      ) : role === "tagihan" && (
                        <button type="button" className={`${styles.link} ${styles.linkAdd}`}
                          onClick={() => setDialog({ kind: "bill", pocketId: pocket.id })}>
                          <Plus size={12} aria-hidden="true" /> Tautkan tagihan
                        </button>
                      )}
                      <button type="button" className={`${styles.link} ${linkedCategories.length ? "" : styles.linkAdd}`}
                        onClick={() => setDialog({ kind: "categories", pocket })}
                        aria-label={`Atur kategori ${pocket.name}`}>
                        {linkedCategories.length ? (
                          <>
                            <Tag size={12} aria-hidden="true" data-tone={categoryTone(linkedCategories[0].name, categories)} />
                            {linkedCategories[0].name}{linkedCategories.length > 1 ? ` +${linkedCategories.length - 1}` : ""}
                          </>
                        ) : <><Plus size={12} aria-hidden="true" /> Kategori</>}
                      </button>
                    </div>
                    <div>
                      <div className={styles.balanceLabel}>Saldo tersisa</div>
                      <div className={styles.balance} data-negative={balance < 0}>{formatRupiah(balance)}</div>
                    </div>
                    {pocket.allocation_amount != null && (
                      <dl className={styles.pair}>
                        <div><dt>Alokasi siklus</dt><dd>{formatRupiah(pocket.allocation_amount)}</dd></div>
                        <div><dt>Terpakai</dt><dd>{formatRupiah(pocket.spent_amount ?? 0)}</dd></div>
                      </dl>
                    )}
                    {target > 0 && (
                      <>
                        <div className={styles.target}>
                          <span>{pocket.subscription_id ? "Target tagihan" : "Target"}</span>
                          <strong>{formatRupiah(target)}</strong>
                        </div>
                        <Meter value={balance * 100 / target} label={`Kecukupan ${pocket.name}`}
                          color={shortfall === 0 ? "var(--color-positive)" : "var(--color-ink)"} />
                        <p className={styles.targetNote} data-met={shortfall === 0}>
                          {shortfall === 0 ? "Saldo cukup untuk target" : `Kurang ${formatRupiah(shortfall)}`}
                        </p>
                      </>
                    )}
                    <div className={styles.cardActions}>
                      <Button size="sm" variant="primary"
                        onClick={() => setDialog({ kind: "transfer", from: freePocket?.id, to: pocket.id })}>
                        Isi kantong
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {dialog?.kind === "transfer" && (
        <TransferPocketModal accountId={selected.id} accountName={selected.name} isOpen pockets={pockets}
          initialSourcePocketId={dialog.from} initialTargetPocketId={dialog.to} formatRupiah={formatRupiah}
          onClose={() => setDialog(null)}
          onSuccess={(filled) => refresh(filled ? "Kantong sudah diisi" : "Saldo dipindahkan")} />
      )}
      {dialog?.kind === "targets" && (
        <EditPocketsModal accountId={selected.id} isOpen pockets={pockets} formatRupiah={formatRupiah}
          onClose={() => setDialog(null)} onSuccess={() => refresh("Target kantong diperbarui")}
          onUnlinked={() => refresh("Tautan tagihan dilepas")} />
      )}
      {dialog?.kind === "add" && (
        <AddPocketModal accountId={selected.id} accountName={selected.name}
          onClose={() => setDialog(null)} onCreated={() => refresh("Kantong ditambahkan")} />
      )}
      {dialog?.kind === "bill" && (
        <LinkPocketBillModal pockets={pockets} initialPocketId={dialog.pocketId} accountName={selected.name}
          formatRupiah={formatRupiah} onClose={() => setDialog(null)}
          onSuccess={(_, subscriptionId) => refresh(subscriptionId === null ? "Tautan tagihan dilepas" : "Tagihan ditautkan")} />
      )}
      {dialog?.kind === "categories" && (
        <PocketCategoriesModal pocket={dialog.pocket} pockets={pockets} categories={categories}
          onClose={() => setDialog(null)}
          onSaved={() => { onCategoriesChanged(); onToast?.("Kategori kantong disimpan"); }} />
      )}
    </Panel>
  );
}

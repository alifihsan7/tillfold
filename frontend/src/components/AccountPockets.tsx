import { summarizePocketCash } from "@/lib/pocketCashSummary";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Bot,
  CreditCard,
  Dumbbell,
  Landmark,
  Link2,
  Pencil,
  Plus,
  Smartphone,
  Wallet,
} from "@/components/icons";
import { Skeleton } from "./ui/Skeleton";
import { Button, Chip } from "./ui/controls";
import {
  PocketItem,
  PocketsSummaryResponse,
  getPockets,
} from "@/lib/api";

export type JagoPocketItem = PocketItem;
export type JagoPocketsSummaryResponse = PocketsSummaryResponse;
export const getJagoPockets = getPockets;
import { EditPocketsModal } from "./EditPocketsModal";
import { getPocketStatus, type PocketTone } from "@/lib/pocketStatus";
import { AddPocketModal } from "./AddPocketModal";
import { LinkPocketBillModal } from "./LinkPocketBillModal";
import { TransferPocketModal } from "./TransferPocketModal";
import type { AccountItem } from "./AccountGrid";

export interface PocketsProps {
  accountId?: number;
  accountName?: string;
  cycleStart?: string;
  cycleEnd?: string;
  formatRupiah: (val: number) => string;
  refreshSignal?: number;
  onToast?: (msg: string) => void;
  onDataLoaded?: (data: PocketsSummaryResponse) => void;
  showActions?: boolean;
}

export type JagoPocketsProps = PocketsProps;

export interface AccountPocketsProps extends PocketsProps {
  accounts?: AccountItem[];
}

const POCKET_ORDER = ["utama", "kuota", "visa", "claude", "gym"] as const;

const POCKET_META: Record<
  string,
  { icon: React.ComponentType<{ className?: string }>; accent: string }
> = {
  utama: { icon: Wallet, accent: "text-luma-secondary" },
  kuota: { icon: Smartphone, accent: "text-luma-secondary" },
  visa: { icon: CreditCard, accent: "text-luma-secondary" },
  claude: { icon: Bot, accent: "text-luma-secondary" },
  gym: { icon: Dumbbell, accent: "text-luma-secondary" },
};

function sortPockets(pockets: PocketItem[]): PocketItem[] {
  const order = new Map<string, number>(POCKET_ORDER.map((slug, i) => [slug, i]));
  return [...pockets].sort((a, b) => {
    const ai = order.has(a.slug) ? (order.get(a.slug) as number) : 99;
    const bi = order.has(b.slug) ? (order.get(b.slug) as number) : 99;
    if (ai !== bi) return ai - bi;
    return a.name.localeCompare(b.name);
  });
}

const TARGET_BAR: Record<PocketTone, string> = {
  danger: "bg-luma-coral",
  warning: "bg-luma-gold",
  neutral: "bg-luma-smoke",
  safe: "bg-luma-sage",
};

export function Pockets({
  accountId,
  accountName,
  cycleStart,
  cycleEnd,
  formatRupiah,
  refreshSignal = 0,
  onToast,
  onDataLoaded,
  showActions = true,
}: PocketsProps) {
  const onDataLoadedRef = useRef(onDataLoaded);
  useEffect(() => {
    onDataLoadedRef.current = onDataLoaded;
  }, [onDataLoaded]);

  const [data, setData] = useState<PocketsSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modals state
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [transferSourceId, setTransferSourceId] = useState<number | undefined>();
  const [transferTargetId, setTransferTargetId] = useState<number | undefined>();
  const [linkPocketId, setLinkPocketId] = useState<number | null>(null);

  const requestVersion = useRef(0);

  const fetchPockets = useCallback(async () => {
    const version = ++requestVersion.current;
    setLoading(true);
    setError(null);
    try {
      const res = await getPockets(accountId, cycleStart, cycleEnd);
      if (version !== requestVersion.current) return;
      setData(res);
      onDataLoadedRef.current?.(res);
    } catch (err) {
      if (version !== requestVersion.current) return;
      const msg = err instanceof Error ? err.message : "Gagal memuat kantong rekening";
      setError(msg);
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  }, [accountId, cycleStart, cycleEnd]);

  useEffect(() => {
    fetchPockets();
    return () => {
      requestVersion.current += 1;
    };
  }, [fetchPockets, refreshSignal]);

  const handleEditSuccess = () => {
    void fetchPockets();
    onToast?.("Target komitmen kantong berhasil diperbarui");
  };

  const handleTransferSuccess = () => {
    void fetchPockets();
    onToast?.("Saldo kas berhasil dipindahkan antar-kantong");
  };

  const pockets = useMemo(
    () => (data ? sortPockets(data.pockets ?? data.items ?? []) : []),
    [data]
  );
  const parentName =
    accountName || data?.account_name || pockets[0]?.account_name || undefined;
  const title = parentName ? `Kantong ${parentName}` : "Kantong rekening";

  // Balance breakdown
  const totalAccountBalance =
    data?.total_balance ?? data?.total_pocket_balance ?? data?.total_jago_balance ?? 0;

  const { freePocket: utamaPocket, freeBalance: utamaBalance, allocatedBalance: subPocketsBalance } = useMemo(() => summarizePocketCash(pockets), [pockets]);

  const openTransferModal = (fromId?: number, toId?: number) => {
    setTransferSourceId(fromId);
    setTransferTargetId(toId);
    setIsTransferOpen(true);
  };

  if (loading && !data) {
    return (
      <section
        aria-label={title}
        className="luma-glass p-6 sm:p-7 space-y-5"
        aria-busy="true"
      >
        <div className="flex flex-col items-start gap-4">
          <div>
            <Skeleton className="w-56 h-5 rounded-full" />
            <Skeleton className="w-80 h-3.5 rounded-full mt-1.5" />
          </div>
          {showActions && (
            <div className="flex items-center gap-2">
              <Skeleton className="w-32 h-11 rounded-2xl" />
              <Skeleton className="w-28 h-11 rounded-2xl" />
            </div>
          )}
        </div>
        <div className="ai7-pocket-grid grid gap-3.5 sm:gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="rounded-2xl luma-inset p-4 sm:p-5 space-y-4"
            >
              <div className="flex justify-between items-center gap-2">
                <Skeleton className="w-24 h-4 rounded-full" />
                <Skeleton className="w-10 h-4 rounded-full" />
              </div>
              <div>
                <Skeleton className="w-28 h-6 rounded-full" />
                <Skeleton className="w-16 h-3 rounded-full mt-1.5" />
              </div>
              <Skeleton className="w-full h-1.5 rounded-full" />
              <div className="flex justify-between items-center pt-2 border-t border-luma-smokeline">
                <Skeleton className="w-16 h-3 rounded-full" />
                <Skeleton className="w-16 h-3 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section aria-label={title} className="luma-glass p-6 sm:p-7 space-y-5">
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="ai7-type-section text-luma-ivory tracking-tight flex items-center gap-2">
            <Landmark className="w-5 h-5 text-luma-secondary shrink-0" aria-hidden="true" />
            <span>{title}</span>
          </h2>
          {/* Real Cash Metric Grid */}
          <dl className="mt-3.5 grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-3">
            <div className="tf-pocket-cash-primary min-w-0">
              <dt className="text-xs text-luma-smoke">Total saldo</dt>
              <dd className="text-sm font-semibold text-luma-ivory tabular-nums [overflow-wrap:anywhere]">
                {formatRupiah(totalAccountBalance)}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs text-luma-smoke">Kas bebas</dt>
              <dd className="text-sm font-semibold text-luma-ivory tabular-nums [overflow-wrap:anywhere]">
                {formatRupiah(utamaBalance)}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs text-luma-smoke">Saldo sub-kantong</dt>
              <dd className="text-sm font-semibold text-luma-ivory tabular-nums [overflow-wrap:anywhere]">
                {formatRupiah(subPocketsBalance)}
              </dd>
            </div>
          </dl>
        </div>

        {/* Action Controls */}
        {showActions && (
          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-center">
            <Button variant={pockets.length < 2 ? "secondary" : "primary"} onClick={() => openTransferModal()} disabled={!!error || pockets.length < 2}
              aria-describedby={pockets.length < 2 ? "pocket-transfer-hint" : undefined} icon={<ArrowLeftRight />}>
              Pindah saldo
            </Button>
            <Button variant="secondary" onClick={() => setIsEditOpen(true)} disabled={!!error || pockets.length === 0} icon={<Pencil />}>
              Atur target
            </Button>
            <button
              type="button"
              onClick={() => {
                const targetPocket =
                  pockets.find((pocket) => pocket.role === "tagihan") || pockets[0];
                if (targetPocket) setLinkPocketId(targetPocket.id);
              }}
              disabled={!!error || !parentName || pockets.length === 0}
              title="Hubungkan kantong ke tagihan autodebet berkala"
              className="luma-action-secondary cursor-pointer disabled:cursor-not-allowed flex items-center gap-1.5"
            >
              <Link2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Tagihan</span>
            </button>
            {accountId !== undefined && (
              <button
                type="button"
                onClick={() => setIsAddOpen(true)}
                disabled={!!error}
                className={`${pockets.length < 2 ? "luma-action-primary" : "luma-action-secondary"} cursor-pointer disabled:cursor-not-allowed flex items-center gap-1.5`}
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Tambah</span>
              </button>
            )}
          </div>
        )}
      </div>
      {showActions && pockets.length < 2 && !error && (
        <p id="pocket-transfer-hint" className="text-xs text-luma-smoke">
          Pindah saldo butuh minimal dua kantong. Tambah kantong dulu.
        </p>
      )}

      {/* Error Banner */}
      {error && (
        <div className="p-4 rounded-2xl bg-luma-coral/10 border border-luma-coral/30 text-sm text-luma-coral flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={fetchPockets}
            className="luma-touch min-w-[44px] px-4 py-2 rounded-full text-xs font-semibold bg-luma-coral/15 border border-luma-coral/40 hover:bg-luma-coral/25 active:scale-95 transition shrink-0 cursor-pointer"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {/* Pocket Cards Grid */}
      {pockets.length === 0 && !error ? (
        <div className="p-6 rounded-2xl luma-inset text-center text-sm text-luma-smoke">
          Belum ada kantong aktif. Tambahkan kantong untuk mempartisi alokasi saldo kas rekening ini.
        </div>
      ) : (
        <div className="ai7-pocket-grid grid gap-3.5 sm:gap-4">
          {pockets.map((pocket) => {
            const balance = pocket.balance ?? pocket.remaining_amount ?? 0;
            const target = pocket.target_amount ?? 0;
            const isUtama = pocket === utamaPocket;
            const spent = pocket.spent_amount ?? 0;
            const linked = !!pocket.subscription_id;
            const activeBill = pocket.subscription_status === "active";
            const showTarget = !isUtama && target > 0;
            const { tone, percentage } = getPocketStatus(balance, target, isUtama);
            const fill = percentage ?? 0;
            const shortfall = Math.max(0, target - balance);

            const meta = POCKET_META[pocket.slug] ?? {
              icon: Wallet,
              accent: "text-luma-secondary",
            };
            const Icon = meta.icon;

            return (
              <article key={pocket.slug} aria-label={pocket.name} className="min-w-0 rounded-2xl luma-inset p-4 sm:p-5 flex flex-col gap-4">
                <header className="flex items-start gap-2.5">
                  <span className={`fold-pocket-mark size-9 flex items-center justify-center shrink-0 ${meta.accent}`}>
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold leading-snug text-luma-ivory [overflow-wrap:anywhere]">{pocket.name}</h3>
                    {linked ? (
                      <p className={`mt-0.5 text-xs [overflow-wrap:anywhere] ${activeBill ? "text-luma-smoke" : "text-luma-coral"}`}>
                        {pocket.subscription_name || "Tagihan terhubung"}{!activeBill && " · Tautan tidak aktif"}
                      </p>
                    ) : pocket.role && pocket.role !== "operasional" && (
                      <p className="mt-0.5 text-xs capitalize text-luma-smoke">{pocket.role}</p>
                    )}
                  </div>
                </header>

                <div className="space-y-3 tabular-nums">
                  <dl>
                    <dt className="text-xs text-luma-smoke">{isUtama ? "Kas bebas" : "Saldo tersisa"}</dt>
                    <dd className={`ai7-type-metric mt-0.5 text-xl font-semibold tracking-tight sm:text-2xl [overflow-wrap:anywhere] ${balance < 0 ? "text-luma-coral" : "text-luma-ivory"}`}>
                      {formatRupiah(balance)}
                    </dd>
                  </dl>
                  {(showTarget || (!isUtama && spent > 0)) && (
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                      {pocket.allocation_amount != null && (
                        <div className="min-w-0">
                          <dt className="text-luma-smoke">Alokasi siklus</dt>
                          <dd className="mt-0.5 font-medium text-luma-ivory [overflow-wrap:anywhere]">{formatRupiah(pocket.allocation_amount)}</dd>
                        </div>
                      )}
                      <div className="min-w-0">
                        <dt className="text-luma-smoke">Terpakai siklus ini</dt>
                        <dd className="mt-0.5 font-medium text-luma-ivory [overflow-wrap:anywhere]">{formatRupiah(spent)}</dd>
                      </div>
                    </dl>
                  )}
                  {showTarget && (
                    <div className="space-y-1.5 text-xs">
                      <dl className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                        <dt className="text-luma-smoke">{activeBill ? "Target tagihan" : "Target"}</dt>
                        <dd className="font-medium text-luma-ivory [overflow-wrap:anywhere]">{formatRupiah(target)}</dd>
                      </dl>
                      <div
                        className="h-1.5 overflow-hidden rounded-full bg-luma-smoke/20"
                        role="progressbar"
                        aria-valuenow={fill}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`Kecukupan saldo untuk target ${pocket.name}`}
                      >
                        <div style={{ width: `${fill}%` }} className={`h-full rounded-full transition-[width] duration-500 ${TARGET_BAR[tone]}`} />
                      </div>
                      <p className={shortfall === 0 ? "text-luma-sage" : "text-luma-smoke"}>
                        {shortfall === 0 ? "Saldo cukup untuk target" :
                          balance === 0 ? "Saldo belum cukup untuk target" : `Kurang ${formatRupiah(shortfall)}`}
                      </p>
                    </div>
                  )}
                </div>

                <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
                  {isUtama ? (
                    <button
                      type="button"
                      onClick={() => openTransferModal(pocket.id, undefined)}
                      className="inline-flex min-h-11 items-center gap-1.5 font-medium text-luma-ivory transition cursor-pointer"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Alokasikan saldo</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (balance > 0) {
                          openTransferModal(pocket.id, utamaPocket?.id);
                        } else {
                          openTransferModal(utamaPocket?.id, pocket.id);
                        }
                      }}
                      className="inline-flex min-h-11 items-center gap-1.5 font-medium text-luma-smoke hover:text-luma-ivory transition cursor-pointer"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{balance <= 0 && utamaPocket ? "Isi saldo" : "Pindah saldo"}</span>
                    </button>
                  )}

                  {(!isUtama || pocket.subscription_id) && parentName && (
                    <button
                      type="button"
                      onClick={() => setLinkPocketId(pocket.id)}
                      className="inline-flex min-h-11 items-center font-medium text-luma-smoke hover:text-luma-ivory transition cursor-pointer"
                      aria-label={`Atur hubungan tagihan ${pocket.name}`}
                    >
                      {pocket.subscription_id ? "Atur tagihan" : "Tautkan tagihan"}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Target Edit Modal */}
      <EditPocketsModal
        accountId={accountId}
        isOpen={isEditOpen}
        pockets={pockets}
        formatRupiah={formatRupiah}
        onClose={() => setIsEditOpen(false)}
        onSuccess={handleEditSuccess}
        onUnlinked={(pocket, updated) => {
          const fresh = (updated.pockets ?? updated.items)?.find(item => item.id === pocket.id);
          setData(previous => previous && {
            ...previous,
            pockets: (previous.pockets ?? previous.items ?? []).map(item => item.id === pocket.id ? {
              ...item,
              target_amount: fresh?.target_amount ?? item.target_amount,
              subscription_id: null,
              subscription_name: null,
              subscription_status: null,
              subscription_billing_cycle: null,
            } : item),
          });
          void fetchPockets();
          onToast?.("Tautan tagihan dilepas");
        }}
      />

      {/* Transfer / Allocation Modal */}
      <TransferPocketModal
        accountId={accountId}
        accountName={parentName}
        isOpen={isTransferOpen}
        pockets={pockets}
        initialSourcePocketId={transferSourceId}
        initialTargetPocketId={transferTargetId}
        formatRupiah={formatRupiah}
        onClose={() => setIsTransferOpen(false)}
        onSuccess={handleTransferSuccess}
      />

      {/* Add Pocket Modal */}
      {isAddOpen && accountId !== undefined && (
        <AddPocketModal
          accountId={accountId}
          accountName={parentName || "Rekening"}
          onClose={() => setIsAddOpen(false)}
          onCreated={() => {
            void fetchPockets();
            onToast?.("Kantong berhasil ditambahkan");
          }}
        />
      )}

      {/* Link Bill Modal */}
      {linkPocketId !== null && parentName && (
        <LinkPocketBillModal
          pockets={pockets}
          initialPocketId={linkPocketId}
          accountName={parentName}
          formatRupiah={formatRupiah}
          onClose={() => setLinkPocketId(null)}
          onSuccess={(_, subscriptionId) => {
            void fetchPockets();
            onToast?.(subscriptionId === null ? "Tautan tagihan dilepas" : "Hubungan tagihan berhasil disimpan");
          }}
        />
      )}
    </section>
  );
}

export function AccountPockets({
  accounts,
  accountId,
  accountName,
  ...props
}: AccountPocketsProps) {
  // If accounts array is provided with items, render account selector tabs
  const available = useMemo(
    () => (accounts ? accounts.filter((account) => typeof account.id === "number") : []),
    [accounts]
  );

  const [selectedId, setSelectedId] = useState<number | undefined>(() => {
    if (accountId !== undefined) return accountId;
    return available[0]?.id;
  });

  useEffect(() => {
    if (accountId !== undefined) {
      setSelectedId(accountId);
    } else if (available.length > 0 && (selectedId === undefined || !available.some((a) => a.id === selectedId))) {
      setSelectedId(available[0]?.id);
    }
  }, [accountId, available, selectedId]);

  if (accounts && accounts.length > 0) {
    const selected = available.find((account) => account.id === selectedId) || available[0];

    if (!selected) {
      return (
        <p className="luma-data-state text-luma-smoke">
          Tambahkan rekening terlebih dahulu sebelum membuat kantong.
        </p>
      );
    }

    return (
      <div className="space-y-4">
        <fieldset className="min-w-0">
          <legend className="text-xs text-luma-smoke font-medium mb-2">
            Rekening induk
          </legend>
          <div className="flex flex-wrap gap-2">
            {available.map((account) => (
              <Chip key={account.id} selected={account.id === selected.id} onClick={() => setSelectedId(account.id)}>
                {account.name}
              </Chip>
            ))}
          </div>
        </fieldset>
        <Pockets
          key={selected.id}
          {...props}
          accountId={selected.id}
          accountName={selected.name}
        />
      </div>
    );
  }

  // Single account mode
  return (
    <Pockets
      {...props}
      accountId={accountId}
      accountName={accountName}
    />
  );
}

// Aliases for backward compatibility
export const JagoPockets = AccountPockets;
export const OperationalPockets = AccountPockets;
export default AccountPockets;

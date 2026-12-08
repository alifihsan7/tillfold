"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Calendar, Check, ChevronLeft, ChevronRight, Receipt } from "@/components/icons";
import { Band, Button, Chip, ChipGroup, Dropdown, ErrorNote, EmptyState, Figure, IconButton, Panel, SearchField, Segmented } from "@/components/kit";
import { TransactionCalendar } from "@/components/TransactionCalendar";
import type { Transaction } from "@/components/TransactionTable";
import { DateField } from "@/components/ui/DateField";
import { Skeleton } from "@/components/ui/Skeleton";
import { authFetch } from "@/lib/api";
import type { CategoryItem } from "@/lib/categories";
import type { CashFlowRange } from "@/lib/dailyCashFlow";
import { faceVars, findInstitution } from "@/lib/institutions";
import { useTransactionHighlights } from "@/lib/useTransactionHighlights";
import { TransactionRows } from "./TransactionRows";
import styles from "./ledger.module.css";

export interface LedgerAccount {
  name: string;
  balance: number;
  type?: string;
}

interface TransactionLedgerProps {
  refreshSignal: Transaction[];
  accounts: LedgerAccount[];
  calendarAccounts: { id: string; label: string }[];
  categories: CategoryItem[];
  cycle?: { start: string; end: string; label: string };
  initialFilter?: CashFlowRange;
  toneOf: (category: string) => string;
  formatRupiah: (value: number) => string;
  onEdit: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => void;
  onBackToReport?: () => void;
}

type Kind = "all" | "expense" | "income" | "transfer" | "adjustment";
type Range = "all" | "cycle" | "this_month" | "last_7_days" | "last_30_days" | "custom";
type Sort = "date-desc" | "date-asc" | "amount-desc" | "amount-asc";

interface History { items: Transaction[]; total: number; income: number; expense: number; net: number; opening_balance?: number }

const pageSize = 25;
const kinds: { value: Kind; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "expense", label: "Pengeluaran" },
  { value: "income", label: "Pemasukan" },
  { value: "transfer", label: "Transfer" },
  { value: "adjustment", label: "Penyesuaian" },
];
const sorts: { value: Sort; label: string }[] = [
  { value: "date-desc", label: "Terbaru" },
  { value: "date-asc", label: "Terlama" },
  { value: "amount-desc", label: "Nominal terbesar" },
  { value: "amount-asc", label: "Nominal terkecil" },
];

function shiftDay(day: string, offset: number) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function rangeDates(range: Range, today: string, cycle?: { start: string; end: string }, custom?: { start: string; end: string }) {
  if (range === "cycle" && cycle) return cycle;
  if (range === "this_month") return { start: `${today.slice(0, 7)}-01`, end: today };
  if (range === "last_7_days") return { start: shiftDay(today, -6), end: today };
  if (range === "last_30_days") return { start: shiftDay(today, -29), end: today };
  if (range === "custom") return custom;
  return undefined;
}

export function TransactionLedger({
  refreshSignal, accounts, calendarAccounts, categories, cycle, initialFilter, toneOf, formatRupiah, onEdit, onDelete, onBackToReport,
}: TransactionLedgerProps) {
  const [view, setView] = useState<"list" | "calendar">("list");
  const [search, setSearch] = useState("");
  const [account, setAccount] = useState("all");
  const [kind, setKind] = useState<Kind>((initialFilter?.type as Kind) ?? "all");
  const [category, setCategory] = useState(initialFilter?.category ?? "all");
  const [range, setRange] = useState<Range>(initialFilter ? "custom" : cycle ? "cycle" : "all");
  const [custom, setCustom] = useState({ start: initialFilter?.start ?? "", end: initialFilter?.end ?? "" });
  const [sort, setSort] = useState<Sort>("date-desc");
  const [page, setPage] = useState(1);
  const [history, setHistory] = useState<History>({ items: [], total: 0, income: 0, expense: 0, net: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const loadedQuery = useRef<string | null>(null);
  const { newIds, observe } = useTransactionHighlights();
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const dates = rangeDates(range, today, cycle, custom);

  const reset = <T,>(setter: (value: T) => void) => (value: T) => { setter(value); setPage(1); };

  useEffect(() => {
    if (view !== "list") return;
    const controller = new AbortController();
    const params = new URLSearchParams({ skip: String((page - 1) * pageSize), limit: String(pageSize), sort });
    if (account !== "all") params.set("account", account);
    if (kind !== "all") params.set("type", kind);
    if (category !== "all") params.set("category", category);
    if (search.trim()) params.set("search", search.trim());
    if (dates?.start) params.set("start_date", dates.start);
    if (dates?.end) params.set("end_date", dates.end);
    const query = params.toString();
    const timer = window.setTimeout(async () => {
      setLoading(query !== loadedQuery.current);
      setError("");
      try {
        const response = await authFetch(`/api/v1/transactions/history?${query}`, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error("Riwayat gagal dimuat.");
        const data: History = await response.json();
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, Math.ceil(data.total / pageSize));
        if (page > lastPage) { setPage(lastPage); return; }
        loadedQuery.current = query;
        observe(data.items, query);
        setHistory(data);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Riwayat gagal dimuat.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, search.trim() ? 250 : 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [view, refreshSignal, retry, page, sort, account, kind, category, search, dates?.start, dates?.end, observe]);

  const categoryOptions = useMemo(() => {
    const names = new Set([...categories.map((item) => item.name), ...(initialFilter?.category ? [initialFilter.category] : [])]);
    return [{ value: "all", label: "Semua kategori" }, ...Array.from(names).sort().map((name) => ({ value: name, label: name }))];
  }, [categories, initialFilter?.category]);

  const rangeOptions: { value: Range; label: string }[] = [
    ...(cycle ? [{ value: "cycle" as const, label: cycle.label || "Siklus aktif" }] : []),
    { value: "this_month", label: "Bulan ini" },
    { value: "last_7_days", label: "7 hari terakhir" },
    { value: "last_30_days", label: "30 hari terakhir" },
    { value: "all", label: "Semua waktu" },
    { value: "custom", label: "Pilih tanggal" },
  ];

  const total = accounts.reduce((sum, item) => sum + item.balance, 0);
  const pages = Math.max(1, Math.ceil(history.total / pageSize));
  const rangeLabel = rangeOptions.find((option) => option.value === range)?.label;
  const flowTotal = Math.max(0, history.income) + Math.max(0, history.expense);

  return (
    <div className={styles.page}>
      {initialFilter && (
        <div className={styles.notice}>
          <span>Dibuka dari laporan. Filternya bisa kamu ubah.</span>
          {onBackToReport && <Button size="sm" onClick={onBackToReport}>Kembali ke laporan</Button>}
        </div>
      )}

      <Band label="Ringkasan hasil filter">
        <Figure lead label={`Selisih · ${rangeLabel}`}
          value={`${history.net >= 0 ? "+" : "−"}${formatRupiah(Math.abs(history.net))}`} />
        <Figure label="Pemasukan" tone="in" value={formatRupiah(history.income)} />
        <Figure label="Pengeluaran" tone="out" value={formatRupiah(history.expense)} />
        {flowTotal > 0 && (
          <div className={styles.bar} aria-hidden="true">
            {history.income > 0 && <span className={styles.barIn} style={{ flexGrow: history.income }} />}
            {history.expense > 0 && <span className={styles.barOut} style={{ flexGrow: history.expense }} />}
          </div>
        )}
      </Band>

      <div className={styles.rail} role="group" aria-label="Filter rekening">
        {[{ name: "all", balance: total, type: undefined }, ...accounts].map((item, index) => {
          const all = item.name === "all";
          const institution = findInstitution(item.name, item.type);
          const selected = account === item.name;
          return (
            <button key={item.name} type="button" aria-pressed={selected}
              className={`${styles.tile} ${all ? styles.tileAll : ""}`}
              onClick={() => { setAccount(item.name); setPage(1); }}
              style={{ ...(all ? {} : faceVars(institution)), "--order": index } as CSSProperties}>
              <span className={styles.tileTop}>
                {!all && institution.logo && !/\d/.test(item.name)
                  ? <img className={styles.tileLogo} src={institution.logo} alt={item.name} />
                  : <span className={styles.tileName}>{all ? "Semua rekening" : item.name}</span>}
                {selected && <span className={styles.check} aria-hidden="true"><Check size={12} /></span>}
              </span>
              <span className={styles.tileBalance}>{formatRupiah(item.balance)}</span>
            </button>
          );
        })}
      </div>

      <Panel className={styles.filters} aria-label="Filter transaksi">
        <div className={styles.searchRow}>
          <SearchField label="Cari transaksi" placeholder="Cari keterangan, kategori, atau rekening"
            value={search} onChange={reset(setSearch)} />
          <Segmented label="Tampilan transaksi" value={view} onChange={setView} options={[
            { value: "list", label: "Daftar", icon: <Receipt size={16} aria-hidden="true" /> },
            { value: "calendar", label: "Kalender", icon: <Calendar size={16} aria-hidden="true" /> },
          ]} />
        </div>
        {view === "list" && (
          <div className={styles.filterRow}>
            <ChipGroup label="Jenis transaksi">
              {kinds.map((option) => (
                <Chip key={option.value} selected={kind === option.value} onClick={() => reset(setKind)(option.value)}>
                  {option.label}
                </Chip>
              ))}
            </ChipGroup>
            <span className={styles.divider} aria-hidden="true" />
            <Dropdown label="Kategori" value={category} options={categoryOptions} onChange={reset(setCategory)} />
            <Dropdown label="Rentang waktu" value={range} options={rangeOptions} onChange={reset(setRange)} />
            <Dropdown label="Urutan" prefix="Urutkan:" value={sort} options={sorts} onChange={reset(setSort)} align="end" />
          </div>
        )}
        {view === "list" && range === "custom" && (
          <div className={styles.range}>
            <DateField label="Tanggal mulai" value={custom.start} onChange={(start) => { setCustom((value) => ({ ...value, start })); setPage(1); }} />
            <DateField label="Tanggal selesai" value={custom.end} onChange={(end) => { setCustom((value) => ({ ...value, end })); setPage(1); }} />
          </div>
        )}
      </Panel>

      {view === "calendar" ? (
        <Panel title="Kalender transaksi">
          <TransactionCalendar accounts={calendarAccounts} account={account} onAccountChange={(value) => { setAccount(value); setPage(1); }}
            refreshSignal={refreshSignal} formatRupiah={formatRupiah} onEdit={onEdit} onDelete={onDelete} />
        </Panel>
      ) : (
        <Panel aria-label="Daftar transaksi">
          <p className="sr-only" role="status" aria-live="polite">{loading ? "Memuat riwayat" : `${history.total} transaksi ditemukan`}</p>
          {error ? <ErrorNote message={error} onRetry={() => setRetry((value) => value + 1)} /> : loading ? (
            <div className={styles.skeleton}>{[1, 2, 3, 4, 5].map((item) => <Skeleton key={item} className="h-11 w-full" />)}</div>
          ) : history.items.length === 0 ? (
            <EmptyState message="Tidak ada transaksi yang cocok dengan filter ini." />
          ) : (
            <TransactionRows grouped transactions={history.items} newIds={newIds} toneOf={toneOf}
              formatRupiah={formatRupiah} onEdit={onEdit} onDelete={onDelete} />
          )}
          {history.total > 0 && !error && (
            <div className={styles.footer}>
              <span>{(page - 1) * pageSize + 1}–{Math.min(page * pageSize, history.total)} dari {history.total}</span>
              {pages > 1 && (
                <span className={styles.pager}>
                  <IconButton label="Halaman sebelumnya" disabled={loading || page === 1} onClick={() => setPage((value) => value - 1)}>
                    <ChevronLeft size={16} aria-hidden="true" />
                  </IconButton>
                  {page} / {pages}
                  <IconButton label="Halaman berikutnya" disabled={loading || page === pages} onClick={() => setPage((value) => value + 1)}>
                    <ChevronRight size={16} aria-hidden="true" />
                  </IconButton>
                </span>
              )}
            </div>
          )}
        </Panel>
      )}
    </div>
  );
}

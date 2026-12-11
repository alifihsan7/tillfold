"use client";

import { slidePressed } from "@/lib/motion";
import { Bone, SkeletonRows, skeletonStyles } from "@/ui/Skeleton";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Dashboard } from "@/app/dashboard/useFinanceDashboard";
import type { Transaction } from "@/lib/transactions";
import { authFetch } from "@/lib/api";
import { faceVars, findInstitution } from "@/lib/institutions";
import { todayWib } from "@/lib/transactionCalendar";
import { useTransactionHighlights } from "@/lib/useTransactionHighlights";
import { AccountMark, Button, CategoryTile, Chip, Dropdown, Field, RoundButton, uiStyles } from "@/ui";
import { Glyph } from "@/ui/glyphs";
import { TransactionRow, flowOf } from "../shared/TransactionRow";
import { TransactionCalendar } from "./TransactionCalendar";
import styles from "./transactions.module.css";

// Phones show this many account tiles before the rest fold behind a button.
const railPeek = 5;

type Kind = "all" | "expense" | "income" | "transfer" | "adjustment";
type Range = "all" | "cycle" | "this_month" | "last_7_days" | "last_30_days" | "custom";
type Sort = "date-desc" | "date-asc" | "amount-desc" | "amount-asc";
interface History { items: Transaction[]; total: number; income: number; expense: number; net: number; transfer?: number }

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
const dayLabel = (date: string) => new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })
  .format(new Date(`${date}T12:00:00Z`));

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

export function Transactions({ dash, onEdit }: { dash: Dashboard; onEdit: (tx: Transaction) => void }) {
  const { navigateView, setTxToDelete, categories, customAccounts, transactions, summary, reportFilter, formatRupiah } = dash;
  const cycle = summary.start_date && summary.end_date
    ? { start: summary.start_date, end: summary.end_date, label: summary.period_label || "Siklus aktif" } : undefined;
  const [view, setView] = useState<"list" | "calendar">("list");
  const [search, setSearch] = useState("");
  const [allTiles, setAllTiles] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [account, setAccount] = useState(reportFilter?.account ?? "all");
  const [kind, setKind] = useState<Kind>((reportFilter?.type as Kind) ?? "all");
  const [category, setCategory] = useState(reportFilter?.category ?? "all");
  const [chosenRange, setRange] = useState<Range | null>(reportFilter ? "custom" : null);
  const [custom, setCustom] = useState({ start: reportFilter?.start ?? "", end: reportFilter?.end ?? "" });
  const [sort, setSort] = useState<Sort>("date-desc");
  const [page, setPage] = useState(1);
  const [history, setHistory] = useState<History>({ items: [], total: 0, income: 0, expense: 0, net: 0 });
  const [loading, setLoading] = useState(true);
  // Until the first answer arrives the totals are unknown, so they show placeholders instead of Rp 0.
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const loadedQuery = useRef<string | null>(null);
  const { newIds, observe } = useTransactionHighlights();
  const today = todayWib();
  const defaultRange: Range = cycle ? "cycle" : "all";
  const range = chosenRange ?? defaultRange;
  const dates = rangeDates(range, today, cycle, custom);
  const filtered = Boolean(search.trim()) || kind !== "all" || category !== "all" || range !== defaultRange || account !== "all" || sort !== "date-desc";
  const typeOf = (name: string) => customAccounts.find((item) => item.name.toLowerCase() === name.toLowerCase())?.type;

  const update = <T,>(setter: (value: T) => void) => (value: T) => { setter(value); setPage(1); };
  const resetAll = () => {
    setSearch(""); setKind("all"); setCategory("all"); setRange(null); setAccount("all"); setSort("date-desc"); setPage(1);
  };

  useEffect(() => {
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
        setReady(true);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Riwayat gagal dimuat.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, search.trim() ? 250 : 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [transactions, retry, page, sort, account, kind, category, search, dates?.start, dates?.end, observe]);

  const categoryOptions = useMemo(() => {
    const names = Array.from(new Set([...categories.map((item) => item.name), ...(reportFilter?.category ? [reportFilter.category] : [])])).sort();
    return [{ value: "all", label: "Semua kategori" },
      ...names.map((name) => ({ value: name, label: name, lead: <CategoryTile name={name} categories={categories} size={28} /> }))];
  }, [categories, reportFilter?.category]);

  const rangeOptions: { value: Range; label: string }[] = [
    ...(cycle ? [{ value: "cycle" as const, label: cycle.label }] : []),
    { value: "this_month", label: "Bulan ini" },
    { value: "last_7_days", label: "7 hari terakhir" },
    { value: "last_30_days", label: "30 hari terakhir" },
    { value: "all", label: "Semua waktu" },
    { value: "custom", label: "Pilih rentang…" },
  ];

  const accounts = (summary.accounts ?? []).map((entry) => ({ name: entry.account, balance: entry.balance, type: typeOf(entry.account) }));
  const total = accounts.reduce((sum, item) => sum + item.balance, 0);
  const accountOptions = [{ value: "all", label: "Semua rekening" },
    ...accounts.map((item) => ({ value: item.name, label: item.name, lead: <AccountMark name={item.name} type={item.type} /> }))];
  const filterCount = [kind !== "all", category !== "all", range !== defaultRange, account !== "all", sort !== "date-desc"].filter(Boolean).length;
  const pages = Math.max(1, Math.ceil(history.total / pageSize));
  const rangeLabel = range === "custom" ? "Rentang" : rangeOptions.find((option) => option.value === range)?.label;
  const transfer = history.transfer ?? history.items.filter((tx) => tx.type === "transfer_out").reduce((sum, tx) => sum + tx.amount, 0);
  const flow = history.income + history.expense;
  const byDate = sort.startsWith("date");
  const groups = byDate
    ? history.items.reduce<{ date: string; rows: Transaction[] }[]>((list, tx) => {
        const last = list[list.length - 1];
        if (last?.date === tx.date) last.rows.push(tx); else list.push({ date: tx.date, rows: [tx] });
        return list;
      }, [])
    : [{ date: "", rows: history.items }];
  const groupNet = (rows: Transaction[]) => rows.reduce((sum, tx) => {
    const kind = flowOf(tx.type);
    return kind === "in" ? sum + tx.amount : kind === "out" ? sum - tx.amount : sum;
  }, 0);
  const signed = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${formatRupiah(Math.abs(value))}`;

  return (
    <div className={styles.page}>
      {reportFilter && (
        <div className={styles.notice}>
          <span>Dibuka dari laporan. Filternya bisa kamu ubah.</span>
          <Button size="sm" onClick={() => navigateView("Laporan")}>Kembali ke laporan</Button>
        </div>
      )}

      <div className={styles.summaryWrap}>
        <section className={styles.summary} aria-labelledby="ledger-summary">
          <div className={styles.net}>
            <h2 id="ledger-summary">Selisih · {rangeLabel}{ready && <span className={styles.total}> · {history.total} transaksi</span>}</h2>
            <p aria-live="polite">{ready ? signed(history.net) : <Bone w={190} h={40} className={skeletonStyles.night} />}</p>
          </div>
          <dl className={styles.figures}>
            <div><dt>Pemasukan</dt><dd data-flow="in">{ready ? formatRupiah(history.income) : <Bone w={84} h={18} className={skeletonStyles.night} />}</dd></div>
            <div><dt>Pengeluaran</dt><dd data-flow="out">{ready ? formatRupiah(history.expense) : <Bone w={84} h={18} className={skeletonStyles.night} />}</dd></div>
            <div><dt>Transfer</dt><dd>{ready ? formatRupiah(transfer) : <Bone w={84} h={18} className={skeletonStyles.night} />}</dd></div>
          </dl>
          <div className={styles.barWrap}>
            <div className={styles.bar} aria-hidden="true">
              <span className={styles.barIn} style={{ flexGrow: flow ? history.income : 1 }} />
              <span className={styles.barOut} style={{ flexGrow: flow ? history.expense : 1 }} />
            </div>
          </div>
        </section>
        <div className={styles.fold} aria-hidden="true" />
      </div>

      <div className={styles.rail} role="group" aria-label="Filter rekening" data-open={allTiles || undefined}>
        {[{ name: "all", balance: total, type: undefined as string | undefined }, ...accounts].map((item, index) => {
          const all = item.name === "all";
          const institution = findInstitution(item.name, item.type);
          const selected = account === item.name;
          const showLogo = !all && institution.logo && !/\d/.test(item.name);
          return (
            <button key={item.name} type="button" aria-pressed={selected} className={`${styles.tile} ${all ? styles.tileAll : ""}`}
              data-extra={index > railPeek && !selected ? true : undefined}
              aria-label={all ? "Semua rekening" : `Rekening ${item.name}`}
              style={{ ...(all ? {} : faceVars(institution)) } as CSSProperties}
              onClick={() => update(setAccount)(selected && !all ? "all" : item.name)}>
              {showLogo ? <img className={styles.tileLogo} src={institution.logo} alt="" /> : <span className={styles.tileName}>{all ? "Semua" : item.name}</span>}
              <span className={styles.tileFigures}><small>Saldo</small><strong>{formatRupiah(item.balance)}</strong></span>
              {selected && <span className={styles.tileCheck} aria-hidden="true"><Glyph name="check" size={12} weight={3} /></span>}
            </button>
          );
        })}
        {accounts.length > railPeek && (
          <button type="button" className={styles.railMore} aria-expanded={allTiles} onClick={() => setAllTiles(!allTiles)}>
            {allTiles ? "Ringkas" : `+${accounts.filter((item, index) => index >= railPeek && item.name !== account).length} rekening lain`}
          </button>
        )}
      </div>

      <section className={styles.filters} aria-label="Filter transaksi">
        <div className={styles.searchRow}>
          <label className={styles.search}>
            <span className="sr-only">Cari transaksi</span>
            <Glyph name="search" size={16} />
            <input className={uiStyles.field} type="search" placeholder="Cari keterangan, kategori, atau rekening"
              value={search} onChange={(event) => update(setSearch)(event.target.value)} />
          </label>
          <Button size="md" className={styles.filterToggle} aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}>
            Filter{filterCount > 0 && ` (${filterCount})`}
          </Button>
          <div className={styles.views} role="group" aria-label="Tampilan">
            <button type="button" aria-pressed={view === "list"} onClick={(event) => slidePressed(event.currentTarget, () => setView("list"))}><Glyph name="list" size={15} />Daftar</button>
            <button type="button" aria-pressed={view === "calendar"} onClick={(event) => slidePressed(event.currentTarget, () => setView("calendar"))}><Glyph name="calendar" size={15} />Kalender</button>
          </div>
        </div>
        <div className={styles.filterPanel} data-open={filtersOpen || undefined}>
        <div className={styles.accountPick}>
          <Dropdown label="Rekening" value={account} fallback="all" options={accountOptions} onChange={update(setAccount)} />
        </div>
        {view === "list" && (
          <div className={styles.filterRow}>
            <div className={styles.filterRow} role="group" aria-label="Jenis">
              {kinds.map((option) => (
                <Chip key={option.value} solid selected={kind === option.value} onClick={() => update(setKind)(option.value)}>{option.label}</Chip>
              ))}
            </div>
            <span className={styles.divider} aria-hidden="true" />
            <Dropdown label="Kategori" value={category} fallback="all" options={categoryOptions} onChange={update(setCategory)} />
            <Dropdown label="Waktu" value={range} fallback={defaultRange} options={rangeOptions} onChange={update(setRange)} />
            <Dropdown label="Urutan" prefix="Urutkan:" value={sort} fallback="date-desc" options={sorts} onChange={update(setSort)} />
            {filtered && <Button size="sm" onClick={resetAll}><Glyph name="close" size={13} weight={2.4} />Hapus filter</Button>}
          </div>
        )}
        {view === "list" && range === "custom" && (
          <div className={styles.range}>
            <Field label="Dari tanggal" type="date" value={custom.start} max={custom.end || undefined}
              onChange={(event) => { setCustom((value) => ({ ...value, start: event.target.value })); setPage(1); }} />
            <Field label="Sampai tanggal" type="date" value={custom.end} min={custom.start || undefined}
              onChange={(event) => { setCustom((value) => ({ ...value, end: event.target.value })); setPage(1); }} />
          </div>
        )}
        </div>
      </section>

      {view === "calendar" ? (
        <TransactionCalendar account={account} refreshSignal={transactions} categories={categories} typeOf={typeOf}
          formatRupiah={formatRupiah} onEdit={onEdit} onDelete={setTxToDelete} />
      ) : (
        <section className={styles.list} aria-label="Daftar transaksi" aria-busy={loading}>
          <p className="sr-only" role="status" aria-live="polite">{loading ? "Memuat riwayat" : `${history.total} transaksi ditemukan`}</p>
          {error ? (
            <div className={styles.empty}>
              <p className={styles.error}>{error}</p>
              <Button variant="ink" size="md" onClick={() => setRetry((value) => value + 1)}>Coba lagi</Button>
            </div>
          ) : loading ? (
            <SkeletonRows count={6} />
          ) : history.items.length === 0 ? (
            <div className={styles.empty}>
              <p>Tidak ada transaksi yang cocok.</p>
              <p>Coba kata kunci lain atau hapus filter.</p>
              {filtered && <Button variant="ink" size="md" onClick={resetAll}>Hapus filter</Button>}
            </div>
          ) : groups.map((group) => (
            <div key={group.date || "sorted"} className={styles.group}>
              <div className={styles.groupHead}>
                <h3>{byDate ? dayLabel(group.date) : sort === "amount-desc" ? "Nominal terbesar dulu" : "Nominal terkecil dulu"}</h3>
                {byDate && <span data-single={group.rows.length === 1 || undefined}>{signed(groupNet(group.rows))}</span>}
              </div>
              {group.rows.map((tx) => (
                <TransactionRow key={tx.id} tx={tx} categories={categories} accountType={typeOf(tx.account)} showDate={!byDate}
                  fresh={newIds.has(tx.id)} formatRupiah={formatRupiah} onEdit={onEdit} onDelete={setTxToDelete} />
              ))}
            </div>
          ))}
          {history.total > 0 && !error && (
            <div className={styles.pager}>
              <span>{(page - 1) * pageSize + 1}–{Math.min(page * pageSize, history.total)} dari {history.total} transaksi</span>
              {pages > 1 && (
                <div>
                  <RoundButton label="Halaman sebelumnya" variant="soft" size="sm" disabled={loading || page === 1}
                    onClick={() => setPage((value) => value - 1)}><Glyph name="chevronLeft" size={16} /></RoundButton>
                  {page} / {pages}
                  <RoundButton label="Halaman berikutnya" variant="soft" size="sm" disabled={loading || page === pages}
                    onClick={() => setPage((value) => value + 1)}><Glyph name="chevronRight" size={16} /></RoundButton>
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

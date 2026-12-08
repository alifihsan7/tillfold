"use client";

import { BurnRateChart } from "@/components/BurnRateChart";
import { DailyCashFlowChart } from "@/components/DailyCashFlowChart";
import { Band, EmptyState, Figure, Meter, Panel } from "@/components/kit";
import { Skeleton } from "@/components/ui/Skeleton";
import type { MonthlySummary } from "@/app/dashboard/dashboardModel";
import type { CategoryItem } from "@/lib/categories";
import { categoryTone } from "@/lib/categoryTone";
import type { CashFlowRange } from "@/lib/dailyCashFlow";
import { formatDateRange, formatPercent } from "@/lib/format";
import styles from "./reports.module.css";

type Share = MonthlySummary["categories"][number];

interface ReportBoardProps {
  summary: MonthlySummary;
  categories: CategoryItem[];
  loading?: boolean;
  formatRupiah: (value: number) => string;
  onOpenTransactions: (range: CashFlowRange) => void;
}

const paceText = { ahead: "Belanja di bawah rencana", on_track: "Belanja sesuai rencana", warning: "Belanja melewati rencana" };
const topLimit = 5;

export function ReportBoard({ summary, categories, loading, formatRupiah, onOpenTransactions }: ReportBoardProps) {
  const start = summary.start_date ?? "";
  const end = summary.end_date ?? "";
  const money = (value: number) => value < 0 ? `-${formatRupiah(Math.abs(value))}` : formatRupiah(value);
  const safe = summary.safe_to_spend;
  const rateNote = summary.income > 0 && Math.abs(summary.savings_rate) <= 100
    ? `${formatPercent(summary.savings_rate)} dari pemasukan tersisa` : null;

  const shareList = (title: string, rows: Share[], type: "expense" | "income", empty: string, order: number) => (
    <Panel title={title} hint={rows.length ? `${rows.length} kategori` : undefined} order={order}>
      {loading ? <Skeleton className="h-40 w-full" /> : rows.length === 0 ? <EmptyState message={empty} /> : (
        <ol className={styles.list}>
          {[...rows].sort((a, b) => b.total - a.total).slice(0, topLimit).map((row, index) => (
            <li key={row.category}>
              <button type="button" className={styles.item} data-tone={categoryTone(row.category, categories)}
                aria-label={`Lihat transaksi ${row.category}`}
                onClick={() => onOpenTransactions({ start, end, category: row.category, type })}>
                <span className={styles.badge} aria-hidden="true">{index + 1}</span>
                <span className={styles.label}>{row.category}</span>
                <span className={styles.total}>{money(row.total)}</span>
                <span className={styles.share}>
                  <Meter value={row.percentage} color="var(--tone-fg)" />
                  {formatPercent(row.percentage)}
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );

  return (
    <div className={styles.page} aria-busy={loading}>
      <Band label="Hasil periode">
        <div className={styles.figures}>
          <Figure lead label={`Selisih · ${formatDateRange(start, end) || summary.period_label || "periode ini"}`}
            value={loading ? "…" : money(summary.net)} tone={summary.net < 0 ? "out" : undefined} />
          <Figure label="Pemasukan" value={money(summary.income)} tone="in" />
          <Figure label="Pengeluaran" value={money(summary.expense)} tone="out" />
        </div>
        {rateNote && <p className={styles.note}>{rateNote}</p>}
        {(summary.opening_balance ?? 0) > 0 && (
          <p className={styles.note}>Saldo awal {formatRupiah(summary.opening_balance ?? 0)} tidak dihitung sebagai pemasukan.</p>
        )}
      </Band>

      {loading ? <Skeleton className="h-72 w-full" /> : (
        <DailyCashFlowChart key={`${start}-${end}`} days={summary.daily_trend ?? []} start={start} end={end}
          formatRupiah={formatRupiah} onOpenTransactions={onOpenTransactions} />
      )}

      <div className={styles.split}>
        {shareList("Pengeluaran terbesar", summary.categories, "expense", "Belum ada pengeluaran di periode ini.", 2)}
        {shareList("Sumber pemasukan", summary.income_categories ?? [], "income", "Belum ada pemasukan di periode ini.", 3)}
      </div>

      <Panel title="Laju belanja" order={4}>
        {safe && safe.pocket_budget > 0 ? (
          <>
            <p className={styles.pace} data-state={safe.pace_status}>
              <span>{paceText[safe.pace_status]}</span>
              <span>{safe.days_remaining > 0
                ? <>Sisa {safe.days_remaining} hari · <strong>{money(safe.safe_daily)} per hari</strong></>
                : "Siklus selesai"}</span>
            </p>
            <BurnRateChart summary={summary} formatRupiah={formatRupiah} />
          </>
        ) : <EmptyState message="Laju belanja muncul setelah anggaran siklus diatur." />}
      </Panel>
    </div>
  );
}

"use client";

import type { Dashboard } from "@/app/dashboard/useFinanceDashboard";
import type { CashFlowRange } from "@/lib/dailyCashFlow";
import { formatPercent } from "@/lib/format";
import { todayWib } from "@/lib/transactionCalendar";
import { FoldedCard } from "../shared/FoldedCard";
import { CashFlowPanel } from "./CashFlowPanel";
import { CategoryPanel } from "./CategoryPanel";
import { PacePanel } from "./PacePanel";
import { spanLabel } from "./reportDates";
import styles from "./reports.module.css";

const DAY = 86_400_000;

function daysBetween(start: string, end: string): number {
  const span = Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`);
  return Number.isFinite(span) && span >= 0 ? Math.round(span / DAY) + 1 : 0;
}

export function Reports({ dash }: { dash: Dashboard }) {
  const { summary, categories, customAccounts, transactions, selectedPeriod, setSelectedPeriod, setReportFilter, navigateView, showToast, loading, formatRupiah } = dash;
  const typeOf = (name: string) => customAccounts.find((account) => account.name.toLowerCase() === name.toLowerCase())?.type;
  const start = summary.start_date ?? "";
  const end = summary.end_date ?? "";
  const today = todayWib();
  const elapsed = start && start <= today ? daysBetween(start, end < today ? end : today) : 0;
  const net = summary.net;
  const signed = (value: number) => `${value >= 0 ? "+" : "-"}${formatRupiah(Math.abs(value))}`;
  const range = start && end ? spanLabel(start, end) : summary.period_label || "periode ini";

  const openTransactions = (filter: CashFlowRange) => { setReportFilter(filter); navigateView("Transaksi"); };
  const pickCurrentCycle = () =>
    setSelectedPeriod({ id: "cycle_current", type: "cycle", label: "Siklus aktif", start: "", end: "", is_current: true });

  return (
    <div className={styles.page} aria-busy={loading}>
      <FoldedCard labelledBy="result-title" className={styles.result}>
        <div className={styles.resultMain}>
          <h2 id="result-title">Hasil periode · {range}</h2>
          <p data-tone={net >= 0 ? "positive" : "negative"}>{signed(net)}</p>
          <small>
            {net >= 0 && summary.income > 0
              ? `${formatPercent(Math.round(net / summary.income * 1000) / 10)} dari pemasukan · pemasukan dikurangi pengeluaran`
              : net < 0 ? "Pengeluaran lebih besar dari pemasukan · pemasukan dikurangi pengeluaran" : "Pemasukan dikurangi pengeluaran"}
          </small>
        </div>
        <dl className={styles.resultStats}>
          <div><dt>Pemasukan</dt><dd data-tone="positive">{formatRupiah(summary.income)}</dd></div>
          <div><dt>Pengeluaran</dt><dd data-tone="negative">{formatRupiah(summary.expense)}</dd></div>
          <div><dt>Rata-rata belanja per hari</dt><dd>{formatRupiah(elapsed ? Math.round(summary.expense / elapsed) : 0)}</dd></div>
        </dl>
        {(summary.opening_balance ?? 0) > 0 && (
          <p className={styles.resultNote}>Saldo awal {formatRupiah(summary.opening_balance ?? 0)} tidak dihitung sebagai pemasukan.</p>
        )}
      </FoldedCard>

      {/* Sibling keys must differ: a shared key makes React keep the old panel beside the new one on every period change. */}
      {start && end && (
        <CashFlowPanel key={`flow-${start}-${end}`} trend={summary.daily_trend ?? []} start={start} end={end} today={today}
          transactions={transactions} show={formatRupiah} onOpen={openTransactions} onNotice={showToast} />
      )}

      <CategoryPanel shares={summary.categories} byAccount={summary.expense_by_account ?? []} categories={categories}
        total={summary.expense} typeOf={typeOf} show={formatRupiah}
        onOpen={(category, account) => openTransactions({ start, end, category, account, type: "expense" })} />

      <PacePanel key={`pace-${start}-${end}`} budget={summary.safe_to_spend} isCycle={selectedPeriod.type === "cycle"} today={today}
        show={formatRupiah} onPickCycle={pickCurrentCycle} />
    </div>
  );
}

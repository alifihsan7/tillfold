"use client";

import { TransactionLedger } from "@/components/transactions/TransactionLedger";
import { categoryTone } from "@/lib/categoryTone";
import type { Dashboard } from "./useFinanceDashboard";

export function TransactionsView({ dash }: { dash: Dashboard }) {
  const {
    navigateView, setTxToDelete, setTxToEdit, categories, customAccounts, transactions, summary, reportFilter,
    currentUser, formatRupiah, allAccountTabs,
  } = dash;
  if (!currentUser) return null;

  const accounts = (summary.accounts ?? []).map((entry) => ({
    name: entry.account,
    balance: entry.balance,
    type: customAccounts.find((account) => account.name.toLowerCase() === entry.account.toLowerCase())?.type,
  }));

  return (
    <TransactionLedger
      key={currentUser.id}
      refreshSignal={transactions}
      accounts={accounts}
      calendarAccounts={allAccountTabs}
      categories={categories}
      cycle={summary.start_date && summary.end_date
        ? { start: summary.start_date, end: summary.end_date, label: summary.period_label || "Siklus aktif" }
        : undefined}
      initialFilter={reportFilter ?? undefined}
      toneOf={(category) => categoryTone(category, categories)}
      formatRupiah={formatRupiah}
      onEdit={setTxToEdit}
      onDelete={setTxToDelete}
      onBackToReport={() => navigateView("Laporan")}
    />
  );
}

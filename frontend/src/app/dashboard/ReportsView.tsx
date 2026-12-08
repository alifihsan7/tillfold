"use client";

import { ReportBoard } from "@/components/reports/ReportBoard";
import type { Dashboard } from "./useFinanceDashboard";

export function ReportsView({ dash }: { dash: Dashboard }) {
  const { navigateView, loading, summary, categories, setReportFilter, currentUser, formatRupiah } = dash;
  if (!currentUser) return null;

  return (
    <ReportBoard summary={summary} categories={categories} loading={loading} formatRupiah={formatRupiah}
      onOpenTransactions={(range) => { setReportFilter(range); navigateView("Transaksi"); }} />
  );
}

"use client";

import React from "react";
import { AnalyticsView } from "@/components/AnalyticsView";
import type { Dashboard } from "./useFinanceDashboard";

export function ReportsView({ dash }: { dash: Dashboard }) {
  const {
    setActiveNav,
    loading,
    summary,
    setReportFilter,
    currentUser,
    formatRupiah,
  } = dash;
  // The dashboard renders this view only for a signed-in user.
  if (!currentUser) return null;

  return (
    <>
        <div className="animate-fadeIn">
          <AnalyticsView
            summary={{
              ...summary,
              period_type: summary.period_type || "cycle",
              period_label: summary.period_label || "",
              start_date: summary.start_date || "",
              end_date: summary.end_date || "",
              month_num: 10,
              year: 2026,
              daily_trend: summary.daily_trend || [],
              accounts: (summary.accounts || []).map((a) => ({
                name: a.account,
                type: "regular",
                balance: a.balance,
                expense: a.expense,
              })),
            }}
            formatRupiah={formatRupiah}
            loading={loading}
            onOpenTransactions={(range) => { setReportFilter(range); setActiveNav("Transaksi"); window.location.hash = "#/transactions"; }}
          />
        </div>
    </>
  );
}

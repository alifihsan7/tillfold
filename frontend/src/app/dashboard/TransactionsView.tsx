"use client";

import React from "react";
import { TransactionLedgerView } from "@/components/TransactionLedgerView";
import type { Dashboard } from "./useFinanceDashboard";

export function TransactionsView({ dash }: { dash: Dashboard }) {
  const {
    setActiveNav,
    loading,
    setTxToDelete,
    setTxToEdit,
    categories,
    transactions,
    summary,
    reportFilter,
    currentUser,
    formatRupiah,
    allAccountTabs,
  } = dash;
  // The dashboard renders this view only for a signed-in user.
  if (!currentUser) return null;

  return (
    <>
        <div className="animate-fadeIn">
          <TransactionLedgerView
            key={currentUser.id}
            transactions={transactions}
            initialFilter={reportFilter ?? undefined}
            onBackToReport={() => { setActiveNav("Laporan"); window.location.hash = "#/reports"; }}
            accounts={allAccountTabs}
            categories={categories}
            currentCycle={
              summary.start_date && summary.end_date
                ? {
                    start_date: summary.start_date,
                    end_date: summary.end_date,
                    label: summary.period_label || "",
                  }
                : undefined
            }
            formatRupiah={formatRupiah}
            onEdit={(tx) => setTxToEdit(tx)}
            onDelete={(tx) => setTxToDelete(tx)}
            loading={loading}
          />
        </div>
    </>
  );
}

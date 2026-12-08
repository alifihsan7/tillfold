"use client";

import React from "react";
import {
  CheckCircle2,
  ArrowRight,
} from "@/components/icons";
import { LumaOverview } from "@/components/LumaOverview";
import { SpendingBudgetTopUpModal, type SpendingBudgetTopUpSnapshot } from "@/components/SpendingBudgetTopUpModal";
import { todayWib } from "@/lib/transactionCalendar";
import { LumaAccountStrip } from "@/components/LumaAccountStrip";
import { LumaRecentTransactions } from "@/components/LumaRecentTransactions";
import type { Dashboard } from "./useFinanceDashboard";
import { Button } from "@/components/ui/controls";

export function OverviewView({ dash }: { dash: Dashboard }) {
  const {
    setActiveNav,
    setSettingsSubTab,
    hideOverviewBalances,
    setHideOverviewBalances,
    setIsModalOpen,
    setIsPaycheckModalOpen,
    setIsTransferModalOpen,
    setWalletTransferSource,
    setWalletReconcileId,
    customAccounts,
    activeAccounts,
    loading,
    activePaycheckSession,
    setTxToDelete,
    setTxToEdit,
    transactions,
    newTransactionIds,
    overviewError,
    summary,
    selectedPeriod,
    currentUser,
    setIsAuthModalOpen,
    pocketsRefreshSignal,
    fetchData,
    showToast,
    formatRupiah,
    overviewAccount,
    overviewPockets,
  } = dash;
  const [topUp, setTopUp] = React.useState<SpendingBudgetTopUpSnapshot | null>(null);
  const budget = summary.safe_to_spend;
  const today = todayWib();
  const topUpOption = selectedPeriod.type === "cycle" && budget?.pocket_account &&
    budget.cycle_start <= today && today <= budget.cycle_end && budget.days_remaining > 0 && (budget.unbudgeted_cash ?? 0) > 0
    ? {
        account: budget.pocket_account,
        cycleStart: budget.cycle_start,
        available: budget.unbudgeted_cash ?? 0,
        currentDailyLimit: budget.safe_daily,
        daysRemaining: budget.days_remaining,
        remainingBudget: budget.pocket_remaining,
        budgetAfterSpending: budget.pocket_budget - budget.pocket_spent,
      }
    : null;

  return (
    <>
        <div className="fold-page animate-fadeIn">
          {activePaycheckSession && activePaycheckSession.status === "in_progress" && (
            <div className="luma-glass !rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <CheckCircle2 className="w-5 h-5 shrink-0 text-luma-secondary" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm text-luma-ivory">
                      Distribusi gajian sedang berjalan
                    </span>
                    <span className="ui-badge">
                      {activePaycheckSession.completed_steps} dari {activePaycheckSession.total_steps} selesai
                    </span>
                  </div>
                  <p className="text-xs text-luma-smoke truncate mt-0.5">
                    Total Rp {activePaycheckSession.total_amount.toLocaleString("id-ID")} · Lanjutkan checklist transfer
                  </p>
                </div>
              </div>
              <Button variant="primary"
                onClick={() => setIsPaycheckModalOpen(true)} className="shrink-0 self-end sm:self-center"
              >
                <span>Lanjutkan checklist</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          )}

          <LumaOverview
            totalBalance={summary.total_balance ?? (summary.income - summary.expense)}
            income={summary.income}
            openingBalance={summary.opening_balance ?? 0}
            expense={summary.expense}
            accountCount={summary.accounts?.length ?? 0}
            safeDaily={summary.safe_to_spend?.safe_daily ?? 0}
            pocketAccount={summary.safe_to_spend?.pocket_account || "Belanja"}
            pocketRemaining={summary.safe_to_spend?.pocket_remaining || 0}
            pocketBudget={summary.safe_to_spend?.pocket_budget ?? null}
            dayOfCycle={summary.safe_to_spend?.day_of_cycle || 1}
            cycleDays={summary.safe_to_spend?.cycle_days || 14}
            daysRemaining={summary.safe_to_spend?.days_remaining || 0}
            paceStatus={summary.safe_to_spend?.pace_status || "on_track"}
            periodEnded={(summary.safe_to_spend?.days_remaining ?? 1) === 0}
            formatRupiah={formatRupiah}
            loading={loading}
            isGuest={!currentUser}
            error={overviewError}
            onRetry={fetchData}
            onSignIn={() => setIsAuthModalOpen(true)}
            onAddTransaction={() => setIsModalOpen(true)}
            onOpenPaycheck={() => setIsPaycheckModalOpen(true)}
            onTopUpBudget={topUpOption && !hideOverviewBalances ? () => setTopUp(topUpOption) : undefined}
            hideBalance={hideOverviewBalances}
            onToggleBalance={() => setHideOverviewBalances((hidden) => !hidden)}
          />
          {topUp && <SpendingBudgetTopUpModal
            {...topUp}
            formatRupiah={formatRupiah}
            onClose={() => setTopUp(null)}
            onSuccess={() => {
              setTopUp(null);
              showToast("Anggaran belanja ditambah");
              fetchData();
            }}
          />}

          {currentUser && !overviewError && <>
          <div className="fold-lists">
          <LumaRecentTransactions
            transactions={transactions.slice(0, Math.min(10, Math.max(5, (summary.accounts?.length ?? 0) + 1 + (overviewPockets.length > 0 ? 1 : 0))))}
            newTransactionIds={newTransactionIds}
            totalCount={transactions.length}
            formatRupiah={formatRupiah}
            loading={loading}
            onOpenLedger={() => {
              setActiveNav("Transaksi");
              window.location.hash = "#/transactions";
            }}
            onAddTransaction={() => setIsModalOpen(true)}
            onEdit={(tx) => setTxToEdit(tx)}
            onDelete={(tx) => setTxToDelete(tx)}
          />
          <LumaAccountStrip
            hideBalance={hideOverviewBalances}
            featuredName={overviewAccount?.name}
            featuredPockets={overviewPockets}
            cycleStart={summary.start_date}
            cycleEnd={summary.end_date}
            refreshSignal={pocketsRefreshSignal}
            accounts={(summary.accounts || []).map((a) => {
              const found = customAccounts.find((c) => c.name.toLowerCase() === a.account.toLowerCase());
              return {
                id: found?.is_archived ? undefined : found?.id,
                name: a.account,
                balance: a.balance,
                type: found?.type,
              };
            })}
            formatRupiah={formatRupiah}
            loading={loading}
            onReconcile={setWalletReconcileId}
            onTransfer={activeAccounts.length > 1 ? (name) => {
              setWalletTransferSource(name);
              setIsTransferModalOpen(true);
            } : undefined}
            onOpenAccounts={() => {
              setActiveNav("Pengaturan");
              setSettingsSubTab("rekening");
              window.location.hash = "#/settings";
            }}
          />

          </div>
          </>}
        </div>
    </>
  );
}

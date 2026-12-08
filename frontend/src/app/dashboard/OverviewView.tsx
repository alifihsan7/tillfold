"use client";

import { useState } from "react";
import { getAccountRoleBadge } from "@/components/AccountGrid";
import { AccountStack } from "@/components/overview/AccountStack";
import { BalanceHero } from "@/components/overview/BalanceHero";
import { DailyLimit } from "@/components/overview/DailyLimit";
import { PaycheckProgress } from "@/components/overview/PaycheckProgress";
import { RecentActivity } from "@/components/overview/RecentActivity";
import styles from "@/components/overview/overview.module.css";
import { SpendingBudgetTopUpModal, type SpendingBudgetTopUpSnapshot } from "@/components/SpendingBudgetTopUpModal";
import { Skeleton } from "@/components/ui/Skeleton";
import { categoryTone } from "@/lib/categoryTone";
import { todayWib } from "@/lib/transactionCalendar";
import type { Dashboard } from "./useFinanceDashboard";

const recentLimit = 7;

export function OverviewView({ dash }: { dash: Dashboard }) {
  const {
    navigateView, setSettingsSubTab, hideOverviewBalances: hidden, setHideOverviewBalances,
    setIsModalOpen, setIsPaycheckModalOpen, setIsTransferModalOpen, setWalletTransferSource, setWalletReconcileId,
    customAccounts, activeAccounts, categories, loading, activePaycheckSession, setTxToDelete, setTxToEdit,
    transactions, newTransactionIds, overviewError, summary, selectedPeriod, currentUser, setIsAuthModalOpen,
    fetchData, showToast, formatRupiah, overviewAccount,
  } = dash;
  const [topUp, setTopUp] = useState<SpendingBudgetTopUpSnapshot | null>(null);

  if (!currentUser) return (
    <section className={`${styles.panel} ${styles.message} motion-rise`} aria-labelledby="guest-title">
      <h2 id="guest-title">Saldo, batas belanja, dan catatan harian</h2>
      <p>Masuk untuk melihat saldo rekening, batas belanja harian, dan transaksimu.</p>
      <button type="button" className={`${styles.button} ${styles.bannerAction}`} onClick={() => setIsAuthModalOpen(true)}>
        Masuk ke akun
      </button>
    </section>
  );

  if (overviewError) return (
    <section className={`${styles.panel} ${styles.message}`} role="alert">
      <h2>Ringkasan belum dapat dimuat</h2>
      <p>{overviewError}</p>
      <button type="button" className={`${styles.button} ${styles.soft}`} onClick={fetchData}>Coba lagi</button>
    </section>
  );

  if (loading) return (
    <div className={styles.grid} aria-busy="true">
      <span className="sr-only" role="status">Memuat saldo dan transaksimu.</span>
      {[styles.wide, "", styles.wide, ""].map((span, index) => (
        <div key={index} className={`${styles.panel} ${styles.skeleton} ${span}`}><Skeleton className="h-full w-full" /></div>
      ))}
    </div>
  );

  const budget = summary.safe_to_spend;
  const today = todayWib();
  const topUpOption: SpendingBudgetTopUpSnapshot | null = selectedPeriod.type === "cycle" && budget?.pocket_account &&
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

  const accounts = (summary.accounts ?? []).map((entry) => {
    const match = customAccounts.find((account) => account.name.toLowerCase() === entry.account.toLowerCase());
    return {
      id: match?.is_archived ? undefined : match?.id,
      name: entry.account,
      balance: entry.balance,
      type: match?.type,
      role: getAccountRoleBadge(match?.type).label,
    };
  });

  const openAccounts = () => {
    setSettingsSubTab("rekening");
    navigateView("Pengaturan");
  };

  return (
    <div className={styles.page}>
      {activePaycheckSession?.status === "in_progress" && (
        <PaycheckProgress
          completed={activePaycheckSession.completed_steps}
          total={activePaycheckSession.total_steps}
          amount={formatRupiah(activePaycheckSession.total_amount)}
          onContinue={() => setIsPaycheckModalOpen(true)}
        />
      )}

      <div className={styles.grid}>
        <BalanceHero
          total={summary.total_balance ?? summary.income - summary.expense}
          income={summary.income}
          expense={summary.expense}
          openingBalance={summary.opening_balance ?? 0}
          accountCount={accounts.length}
          hidden={hidden}
          formatRupiah={formatRupiah}
          onToggleHidden={() => setHideOverviewBalances((value) => !value)}
          onAddTransaction={() => setIsModalOpen(true)}
          onRecordIncome={() => setIsPaycheckModalOpen(true)}
        />
        <DailyLimit
          data={budget?.pocket_account && budget.pocket_budget != null ? {
            perDay: budget.safe_daily,
            remaining: budget.pocket_remaining,
            budget: budget.pocket_budget,
            accountName: budget.pocket_account,
            dayOfCycle: budget.day_of_cycle,
            cycleDays: budget.cycle_days ?? budget.day_of_cycle,
            daysRemaining: budget.days_remaining,
            overPace: budget.pace_status === "warning",
          } : null}
          hidden={hidden}
          formatRupiah={formatRupiah}
          onTopUp={topUpOption && !hidden ? () => setTopUp(topUpOption) : undefined}
          onSetup={() => setIsPaycheckModalOpen(true)}
        />
        <RecentActivity
          transactions={transactions.slice(0, recentLimit)}
          newIds={newTransactionIds}
          hidden={hidden}
          toneOf={(category) => categoryTone(category, categories)}
          formatRupiah={formatRupiah}
          onOpenAll={() => navigateView("Transaksi")}
          onAdd={() => setIsModalOpen(true)}
          onEdit={setTxToEdit}
          onDelete={setTxToDelete}
        />
        <AccountStack
          accounts={accounts}
          featuredName={overviewAccount?.name ?? budget?.pocket_account}
          hidden={hidden}
          formatRupiah={formatRupiah}
          onManage={openAccounts}
          onReconcile={setWalletReconcileId}
          onTransfer={activeAccounts.length > 1 ? (name) => {
            setWalletTransferSource(name);
            setIsTransferModalOpen(true);
          } : undefined}
        />
      </div>

      {topUp && (
        <SpendingBudgetTopUpModal
          {...topUp}
          formatRupiah={formatRupiah}
          onClose={() => setTopUp(null)}
          onSuccess={() => {
            setTopUp(null);
            showToast("Anggaran belanja ditambah");
            fetchData();
          }}
        />
      )}
    </div>
  );
}

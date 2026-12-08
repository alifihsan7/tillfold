"use client";

import { useState } from "react";
import type { Transaction } from "@/components/TransactionTable";
import type { Dashboard } from "@/app/dashboard/useFinanceDashboard";
import { BudgetTopUpDialog, type BudgetTopUp } from "@/dialogs/BudgetTopUpDialog";
import { todayWib } from "@/lib/transactionCalendar";
import { Button, RoundButton } from "@/ui";
import { Glyph } from "@/ui/glyphs";
import { CardStack } from "../shared/CardStack";
import { TransactionRow } from "../shared/TransactionRow";
import styles from "./overview.module.css";

const recentLimit = 6;
const masked = "Rp ••••••";

function BalanceCard({ total, income, expense, accountCount, hidden, show, onToggle, onAdd, onSalary }: {
  total: number; income: number; expense: number; accountCount: number; hidden: boolean;
  show: (value: number) => string; onToggle: () => void; onAdd: () => void; onSalary: () => void;
}) {
  const flow = income + expense;
  return (
    <div className={`${styles.balanceWrap} ${styles.span2}`}>
      <section className={styles.balance} aria-labelledby="balance-title">
        <div className={styles.balanceHead}>
          <h2 id="balance-title">Total saldo kas</h2>
          <RoundButton label={hidden ? "Tampilkan saldo" : "Sembunyikan saldo"} variant="night" size="sm" aria-pressed={hidden} onClick={onToggle}>
            <Glyph name={hidden ? "eyeOff" : "eye"} size={17} />
          </RoundButton>
        </div>
        <div>
          <p className={styles.total} aria-live="polite">{show(total)}</p>
          <p className={styles.under}>Di {accountCount} rekening</p>
        </div>
        <div className={styles.flow} aria-hidden="true">
          <span className={styles.flowIn} style={{ flexGrow: flow ? income : 1 }} />
          <span className={styles.flowOut} style={{ flexGrow: flow ? expense : 1 }} />
        </div>
        <dl className={styles.figures}>
          <div><dt>Pemasukan</dt><dd>{show(income)}</dd></div>
          <div><dt>Pengeluaran</dt><dd>{show(expense)}</dd></div>
          <div><dt>Selisih</dt><dd>{show(income - expense)}</dd></div>
        </dl>
        <div className={styles.balanceActions}>
          <Button variant="light" onClick={onAdd}><Glyph name="plus" size={16} weight={2.4} />Catat transaksi</Button>
          <Button variant="night" onClick={onSalary}>Catat gaji</Button>
        </div>
      </section>
      <div className={styles.fold} aria-hidden="true" />
    </div>
  );
}

interface Limit {
  perDay: number; remaining: number; budget: number; account: string;
  day: number; days: number; daysLeft: number; over: boolean;
}

function DailyLimitCard({ limit, show, onTopUp, onSetup }: {
  limit: Limit | null; show: (value: number) => string; onTopUp?: () => void; onSetup: () => void;
}) {
  const ratio = limit && limit.budget > 0 ? Math.max(0, Math.min(100, Math.round(limit.remaining / limit.budget * 100))) : 0;
  return (
    <section className={styles.limit} data-state={limit?.over ? "alert" : undefined} aria-labelledby="limit-title">
      <div className={styles.cardHead}>
        <h2 id="limit-title">Batas harian</h2>
        {onTopUp && <Button variant="ink" size="sm" onClick={onTopUp}><Glyph name="plus" size={13} weight={2.6} />Tambah</Button>}
      </div>
      {!limit ? (
        <div className={styles.limitEmpty}>
          <p>Batas harian muncul setelah siklus gajian dan kantong belanja diatur.</p>
          <Button variant="ink" size="md" onClick={onSetup}>Atur siklus gajian</Button>
        </div>
      ) : <>
        <div className={styles.gauge}>
          <svg viewBox="0 0 260 138" aria-hidden="true">
            <path className={styles.gaugeTrack} d="M 20 127 A 110 110 0 0 1 240 127" fill="none" strokeWidth="16" strokeLinecap="round" pathLength={100} />
            <path className={styles.gaugeArc} d="M 20 127 A 110 110 0 0 1 240 127" fill="none" strokeWidth="16" strokeLinecap="round" pathLength={100}
              strokeDasharray={`${ratio} 100`} />
          </svg>
          <div className={styles.gaugeValue}>
            <p className={styles.daily}>{limit.daysLeft === 0 ? "Selesai" : show(limit.perDay)}</p>
            <p className={styles.perDay}>{limit.daysLeft === 0 ? "siklus sudah habis" : "per hari"}</p>
          </div>
          <span role="progressbar" className="sr-only" aria-label={`Sisa anggaran ${limit.account}`}
            aria-valuenow={ratio} aria-valuemin={0} aria-valuemax={100} />
        </div>
        <p className={styles.status} aria-live="polite">
          <span>{limit.over ? "Terlalu boros" : "Masih aman"}</span>
          <span>{limit.daysLeft} hari lagi</span>
        </p>
        <dl className={styles.inset}>
          <div><dt>Sisa di {limit.account}</dt><dd>{show(limit.remaining)}</dd></div>
          <div>
            <dt>Siklus</dt><dd>Hari {limit.day}/{limit.days}</dd>
            <div className={styles.cycleBar} aria-hidden="true"><span style={{ width: `${Math.round(limit.day / Math.max(1, limit.days) * 100)}%` }} /></div>
          </div>
        </dl>
      </>}
    </section>
  );
}

export function Overview({ dash, onAdd, onEdit }: { dash: Dashboard; onAdd: () => void; onEdit: (tx: Transaction) => void }) {
  const {
    navigateView, setSettingsSubTab, hideOverviewBalances: hidden, setHideOverviewBalances, setIsPaycheckModalOpen,
    setIsTransferModalOpen, setWalletTransferSource, setWalletReconcileId, customAccounts, activeAccounts, categories,
    activePaycheckSession, setTxToDelete, transactions, newTransactionIds, summary, selectedPeriod, fetchData, showToast,
    formatRupiah, overviewAccount,
  } = dash;
  const [topUp, setTopUp] = useState<BudgetTopUp | null>(null);
  const [front, setFront] = useState<string>();
  const show = (value: number) => hidden ? masked : formatRupiah(value);
  const typeOf = (name: string) => customAccounts.find((account) => account.name.toLowerCase() === name.toLowerCase())?.type;

  const budget = summary.safe_to_spend;
  const today = todayWib();
  const topUpOption: BudgetTopUp | null = selectedPeriod.type === "cycle" && budget?.pocket_account &&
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

  const accounts = (summary.accounts ?? []).map((entry) => ({ name: entry.account, balance: entry.balance, type: typeOf(entry.account) }));
  const frontName = front ?? overviewAccount?.name ?? budget?.pocket_account ?? accounts[0]?.name ?? "";
  const frontAccount = customAccounts.find((account) => account.name === frontName && !account.is_archived);
  const recent = transactions.slice(0, recentLimit);

  return (
    <div className={styles.page}>
      {activePaycheckSession?.status === "in_progress" && (
        <div role="status" className={styles.banner}>
          <div className={styles.bannerText}>
            <strong>Gaji sedang dibagi</strong>
            <span className={styles.count}>{activePaycheckSession.completed_steps} dari {activePaycheckSession.total_steps} selesai</span>
            <small>{formatRupiah(activePaycheckSession.total_amount)} · lanjutkan transfer</small>
          </div>
          <Button variant="ink" size="md" onClick={() => setIsPaycheckModalOpen(true)}>Tandai transfer</Button>
        </div>
      )}

      <div className={styles.bento}>
        <BalanceCard
          total={summary.total_balance ?? summary.income - summary.expense}
          income={summary.income}
          expense={summary.expense}
          accountCount={accounts.length}
          hidden={hidden}
          show={show}
          onToggle={() => setHideOverviewBalances((value) => !value)}
          onAdd={onAdd}
          onSalary={() => setIsPaycheckModalOpen(true)}
        />
        <DailyLimitCard
          limit={budget?.pocket_account && budget.pocket_budget != null ? {
            perDay: budget.safe_daily,
            remaining: budget.pocket_remaining,
            budget: budget.pocket_budget,
            account: budget.pocket_account,
            day: budget.day_of_cycle,
            days: budget.cycle_days ?? budget.day_of_cycle,
            daysLeft: budget.days_remaining,
            over: budget.pace_status === "warning",
          } : null}
          show={show}
          onTopUp={topUpOption && !hidden ? () => setTopUp(topUpOption) : undefined}
          onSetup={() => setIsPaycheckModalOpen(true)}
        />

        <section className={`${styles.recent} ${styles.span2}`} aria-labelledby="recent-title">
          <div className={styles.recentHead}>
            <h2 id="recent-title">Transaksi terbaru</h2>
            <Button variant="ink" size="sm" onClick={() => navigateView("Transaksi")}>Lihat semua</Button>
          </div>
          {recent.length === 0 ? (
            <div className={styles.empty}>
              <p>Belum ada transaksi.</p>
              <Button variant="ink" size="md" onClick={onAdd}>Catat transaksi</Button>
            </div>
          ) : recent.map((tx) => (
            <TransactionRow key={tx.id} tx={tx} categories={categories} accountType={typeOf(tx.account)} hidden={hidden}
              fresh={newTransactionIds.has(tx.id)} formatRupiah={formatRupiah} onEdit={onEdit} onDelete={setTxToDelete} />
          ))}
        </section>

        <section className={styles.wallet} aria-labelledby="wallet-title">
          <div className={styles.walletHead}>
            <div><h2 id="wallet-title">Rekening kas</h2><small>{accounts.length} rekening</small></div>
            <Button variant="white" size="sm" aria-label="Kelola rekening"
              onClick={() => { setSettingsSubTab("rekening"); navigateView("Pengaturan"); }}>Kelola</Button>
          </div>
          <CardStack accounts={accounts} front={frontName} onFront={setFront} show={show} />
          <div className={styles.walletActions}>
            {frontAccount && (
              <Button variant="white" size="md" onClick={() => setWalletReconcileId(frontAccount.id)}>
                <Glyph name="check" size={15} weight={2.4} />Cocokkan saldo
              </Button>
            )}
            {activeAccounts.length > 1 && (
              <Button variant="ghost" size="md" onClick={() => { setWalletTransferSource(frontName); setIsTransferModalOpen(true); }}>
                <Glyph name="transfer" size={15} weight={2.2} />Transfer
              </Button>
            )}
          </div>
        </section>
      </div>

      {topUp && (
        <BudgetTopUpDialog topUp={topUp} formatRupiah={formatRupiah} onClose={() => setTopUp(null)}
          onSaved={() => { setTopUp(null); showToast("Anggaran belanja ditambah."); fetchData(); }} />
      )}
    </div>
  );
}

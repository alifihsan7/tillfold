"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { Transaction } from "@/lib/transactions";
import type { Dashboard } from "@/app/dashboard/useFinanceDashboard";
import { BudgetTopUpDialog, type BudgetTopUp } from "@/dialogs/BudgetTopUpDialog";
import { todayWib } from "@/lib/transactionCalendar";
import { Button, RoundButton } from "@/ui";
import { Glyph } from "@/ui/glyphs";
import { CardStack } from "../shared/CardStack";
import { LimitCard, limitFrom } from "../shared/LimitCard";
import { OutlookNotices } from "./OutlookNotices";
import { TransactionRow } from "../shared/TransactionRow";
import styles from "./overview.module.css";

const recentLimit = 6;
const recentMost = 20;
// Beside the account stack the list takes that card's height, so it shows as many rows as fit there.
const besideWallet = "(min-width: 1101px)";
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
          <div className={styles.net}><dt>Selisih</dt><dd>{show(income - expense)}</dd></div>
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
        remainingBudget: budget.pocket_remaining + (budget.today_spent ?? 0),
        budgetAfterSpending: budget.pocket_budget - budget.pocket_spent + (budget.today_spent ?? 0),
      }
    : null;

  const accounts = (summary.accounts ?? []).map((entry) => ({ name: entry.account, balance: entry.balance, type: typeOf(entry.account) }));
  const frontName = front ?? overviewAccount?.name ?? budget?.pocket_account ?? accounts[0]?.name ?? "";
  const frontAccount = customAccounts.find((account) => account.name === frontName && !account.is_archived);
  const recentList = useRef<HTMLDivElement>(null);
  const recent = transactions.slice(0, recentMost);

  useLayoutEffect(() => {
    const list = recentList.current;
    if (!list) return;
    const beside = window.matchMedia(besideWallet);
    const fit = () => {
      const rows = Array.from(list.children) as HTMLElement[];
      rows.forEach((row) => { row.style.display = ""; });
      const room = list.clientHeight;
      rows.forEach((row, index) => {
        const fits = beside.matches ? row.offsetTop + row.offsetHeight <= room : index < recentLimit;
        row.style.display = !beside.matches && !fits ? "none" : "";
        row.style.visibility = fits ? "" : "hidden";
      });
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(list);
    beside.addEventListener("change", fit);
    return () => { observer.disconnect(); beside.removeEventListener("change", fit); };
  }, [recent.length]);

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

      <OutlookNotices accounts={activeAccounts} balances={summary.accounts ?? []} spendingAccount={budget?.pocket_account}
        refreshKey={`${summary.start_date}-${summary.total_balance ?? 0}-${transactions[0]?.id ?? 0}`}
        show={show} formatRupiah={formatRupiah}
        onMoved={() => { showToast("Transfer tercatat."); fetchData(); }} />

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
        <LimitCard
          title="Batas harian"
          limit={limitFrom(budget)}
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
          ) : (
            <div ref={recentList} className={styles.recentList}>
              {recent.map((tx) => (
                <TransactionRow key={tx.id} tx={tx} categories={categories} accountType={typeOf(tx.account)} hidden={hidden}
                  fresh={newTransactionIds.has(tx.id)} formatRupiah={formatRupiah} onEdit={onEdit} onDelete={setTxToDelete} />
              ))}
            </div>
          )}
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

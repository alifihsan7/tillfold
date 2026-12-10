"use client";

import { useEffect, useState, type CSSProperties } from "react";
import type { Dashboard } from "@/app/dashboard/useFinanceDashboard";
import { BudgetTopUpDialog, type BudgetTopUp } from "@/dialogs/BudgetTopUpDialog";
import { accountRole } from "@/lib/accounts";
import { authFetch } from "@/lib/api";
import { faceVars, findInstitution } from "@/lib/institutions";
import { todayWib } from "@/lib/transactionCalendar";
import { AccountMark, Button } from "@/ui";
import { Glyph } from "@/ui/glyphs";
import { FoldedCard } from "../shared/FoldedCard";
import { LimitCard, limitFrom, limitStyles } from "../shared/LimitCard";
import { LoanBoard } from "./LoanBoard";
import { PocketBoard } from "./PocketBoard";
import styles from "./budget.module.css";

interface BudgetSuggestion { amount: number; current: number; typical_spent: number; cycles: number; over_budget: number }
const dismissedKey = "tillfold.dismissedBudgetSuggestion";

const stashTypes = [
  { label: "Investasi", types: ["investasi"] },
  { label: "Dana darurat", types: ["darurat", "dana darurat"] },
  { label: "Tabungan", types: ["tabungan"] },
];

export function Budget({ dash }: { dash: Dashboard }) {
  const {
    navigateView, setPlanSubTab, setSettingsSubTab, setIsPaycheckModalOpen, showToast, activeAccounts, customAccounts, categories,
    summary, subsData, goals, selectedPeriod, pocketsRefreshSignal, setPocketsRefreshSignal, loansRefreshSignal, setLoansRefreshSignal,
    fetchData, formatRupiah,
  } = dash;
  const [topUp, setTopUp] = useState<BudgetTopUp | null>(null);
  const [suggestion, setSuggestion] = useState<BudgetSuggestion | null>(null);
  const [dismissed, setDismissed] = useState("");
  useEffect(() => { setDismissed(localStorage.getItem(dismissedKey) ?? ""); }, []);
  useEffect(() => {
    const request = new AbortController();
    authFetch("/api/v1/analytics/budget-suggestion", { signal: request.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { suggestion?: BudgetSuggestion | null } | null) => { if (!request.signal.aborted) setSuggestion(data?.suggestion ?? null); })
      .catch(() => undefined);
    return () => request.abort();
  }, [summary.start_date, pocketsRefreshSignal]);
  const budget = summary.safe_to_spend;
  const today = todayWib();
  const typeOf = (name: string) => customAccounts.find((account) => account.name.toLowerCase() === name.toLowerCase())?.type;
  const balanceOf = (name: string) => summary.accounts?.find((entry) => entry.account === name)?.balance ?? 0;
  const openSettings = (tab: "rekening" | "kantong") => { setSettingsSubTab(tab); navigateView("Pengaturan"); };
  const refreshAll = () => { fetchData(); setPocketsRefreshSignal((value) => value + 1); setLoansRefreshSignal((value) => value + 1); };

  const topUpOption: BudgetTopUp | null = selectedPeriod.type === "cycle" && budget?.pocket_account &&
    budget.cycle_start <= today && today <= budget.cycle_end && budget.days_remaining > 0 && (budget.unbudgeted_cash ?? 0) > 0
    ? {
        account: budget.pocket_account, cycleStart: budget.cycle_start, available: budget.unbudgeted_cash ?? 0,
        currentDailyLimit: budget.safe_daily, daysRemaining: budget.days_remaining, remainingBudget: budget.pocket_remaining + (budget.today_spent ?? 0),
        budgetAfterSpending: budget.pocket_budget - budget.pocket_spent + (budget.today_spent ?? 0),
      }
    : null;

  const shares = summary.salary_distribution ?? [];
  const salary = shares.reduce((sum, share) => sum + share.amount, 0);
  const pending = shares.reduce((sum, share) => sum + share.pending, 0);
  const transfers = shares.filter((share) => share.account.toLowerCase() !== budget?.pocket_account?.toLowerCase());
  const done = transfers.filter((share) => share.pending === 0).length;
  const budgetAccountId = customAccounts.find((account) => account.name === budget?.pocket_account)?.id;
  const budgetCategories = categories.filter((item) => item.type === "expense" && item.pocket_id != null);
  const suggestionKey = suggestion ? `${suggestion.amount}-${suggestion.current}` : "";
  const showSuggestion = suggestion && suggestionKey !== dismissed && budget?.pocket_account;
  const raise = suggestion ? suggestion.amount - suggestion.current : 0;
  const dismissSuggestion = () => { localStorage.setItem(dismissedKey, suggestionKey); setDismissed(suggestionKey); };

  return (
    <div className={styles.page}>
      <div className={styles.top}>
        <LimitCard
          title="Batas belanja harian"
          wide
          limit={limitFrom(budget)}
          show={formatRupiah}
          onTopUp={topUpOption ? () => setTopUp(topUpOption) : undefined}
          onSetup={() => setIsPaycheckModalOpen(true)}
          footer={budget?.pocket_account && (
            <button type="button" className={limitStyles.source} aria-label="Atur sumber batas harian" onClick={() => openSettings("kantong")}>
              <span><small>Dihitung dari </small><b>{budget.pocket_account}{budgetAccountId && budgetCategories.length ? ` · ${budgetCategories.length} kategori berkantong` : ""}</b></span>
              <b>Atur</b>
            </button>
          )}
        />

        <FoldedCard labelledBy="salary-title" className={styles.salary}>
            <div className={styles.salaryHead}>
              <h2 id="salary-title">Pembagian gaji {summary.period_label ?? ""}</h2>
              {transfers.length > 0 && (
                <span className={styles.badge}>{done === transfers.length ? "Semua transfer selesai" : `${done} dari ${transfers.length} transfer selesai`}</span>
              )}
            </div>
            {shares.length === 0 ? (
              <div className={styles.salaryEmpty}>
                <p>Pembagian muncul setelah gaji siklus ini dicatat.</p>
                <Button variant="light" size="md" onClick={() => setIsPaycheckModalOpen(true)}>Catat gaji</Button>
              </div>
            ) : <>
              <div className={styles.salaryTotal}>
                <p>{formatRupiah(salary)}</p>
                {pending > 0 && <span>{formatRupiah(pending)} belum ditransfer</span>}
              </div>
              <div className={styles.segments} aria-hidden="true">
                {shares.map((share) => (
                  <span key={share.account} data-pending={share.pending > 0}
                    style={{ flexGrow: share.amount, "--seg": findInstitution(share.account, typeOf(share.account)).brand } as CSSProperties} />
                ))}
              </div>
              <ul className={styles.shares} aria-label="Rincian pembagian gaji">
                {shares.map((share) => {
                  const base = share.account.toLowerCase() === budget?.pocket_account?.toLowerCase();
                  return (
                    <li key={share.account} className={styles.share}
                      style={{ "--seg": findInstitution(share.account, typeOf(share.account)).brand } as CSSProperties}>
                      <span className={styles.swatch} data-pending={share.pending > 0} aria-hidden="true" />
                      <span className={styles.shareName}>
                        <strong>{share.account} <span>· {Math.round(share.amount / Math.max(1, salary) * 100)}%</span></strong>
                        <small>{base ? `Gaji masuk · ${accountRole(typeOf(share.account))}` : accountRole(typeOf(share.account))}</small>
                      </span>
                      <span className={styles.shareAmount}>{formatRupiah(share.amount)}</span>
                      {share.pending > 0 ? (
                        <button type="button" className={styles.mark} aria-label={`Tandai transfer ke ${share.account} selesai`}
                          onClick={() => setIsPaycheckModalOpen(true)}>Tandai</button>
                      ) : (
                        <span className={styles.done} title={base ? `Tetap di ${share.account}` : "Sudah ditransfer"}><Glyph name="check" size={14} weight={2.6} /></span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>}
        </FoldedCard>
      </div>

      {showSuggestion && (
        <section className={styles.suggestion} aria-labelledby="budget-suggest">
          <div>
            <h2 id="budget-suggest">Usulan anggaran belanja</h2>
            <p>
              {raise > 0
                ? `Biasanya kamu belanja sekitar ${formatRupiah(suggestion.typical_spent)} per siklus.${suggestion.over_budget ? ` Anggaran terlewati di ${suggestion.over_budget} dari ${suggestion.cycles} siklus terakhir.` : ""}`
                : `Belanjamu ${suggestion.cycles} siklus terakhir biasanya sekitar ${formatRupiah(suggestion.typical_spent)}, jauh di bawah anggaran ${formatRupiah(suggestion.current)}.`}
              {` Saat membagi gaji berikutnya, sisakan sekitar ${formatRupiah(suggestion.amount)} di ${budget.pocket_account}.`}
            </p>
          </div>
          <div className={styles.actions}>
            <Button size="sm" onClick={dismissSuggestion}>Abaikan</Button>
            {raise > 0 && topUpOption && (
              <Button variant="ink" size="sm" onClick={() => setTopUp({ ...topUpOption, suggested: raise })}>
                Tambah {formatRupiah(Math.min(raise, topUpOption.available))} siklus ini
              </Button>
            )}
          </div>
        </section>
      )}

      <PocketBoard accounts={activeAccounts} categories={categories} bills={subsData.items} goals={goals}
        cycleStart={summary.start_date} cycleEnd={summary.end_date} refreshSignal={pocketsRefreshSignal}
        formatRupiah={formatRupiah} onToast={showToast} onChanged={fetchData} />

      <LoanBoard accounts={activeAccounts} refreshSignal={loansRefreshSignal} formatRupiah={formatRupiah} onToast={showToast} onChanged={refreshAll} />

      <div className={styles.strip}>
        <section className={styles.stash} data-plain="true" aria-labelledby="bills-title">
          <div><h2 id="bills-title">Tagihan berjalan</h2><span className={styles.count}>{subsData.active_count} aktif</span></div>
          <p className={styles.stashAmount}>{formatRupiah(subsData.total_monthly_commitment)} <small>/ bln</small></p>
          <p>{subsData.active_count} tagihan aktif · {subsData.upcoming_this_week} jatuh tempo pekan ini</p>
          <Button variant="ink" size="sm" onClick={() => { setPlanSubTab("tagihan"); navigateView("Rencana"); }}>Lihat tagihan</Button>
        </section>
        {stashTypes.map((stash) => {
          const owned = activeAccounts.filter((account) => stash.types.includes((account.type ?? "").toLowerCase()));
          const face = owned[0] ? faceVars(findInstitution(owned[0].name, owned[0].type)) : {};
          return (
            <section key={stash.label} className={styles.stash} aria-label={stash.label} style={face as CSSProperties}>
              <div>
                <h2>{stash.label}</h2>
                {owned.length > 0 && <span className={styles.marks}>{owned.map((account) => <AccountMark key={account.name} name={account.name} type={account.type} size={26} />)}</span>}
              </div>
              {owned.length ? <>
                <p className={styles.stashAmount}>{formatRupiah(owned.reduce((sum, account) => sum + balanceOf(account.name), 0))}</p>
                <p>{owned.map((account) => account.name).join(" · ")}</p>
              </> : <>
                <p>Belum ada rekening bertipe {stash.label}.</p>
                <Button variant="white" size="sm" onClick={() => openSettings("rekening")}>Atur tipe rekening</Button>
              </>}
            </section>
          );
        })}
      </div>

      {topUp && (
        <BudgetTopUpDialog topUp={topUp} formatRupiah={formatRupiah} onClose={() => setTopUp(null)}
          onSaved={() => { setTopUp(null); showToast("Anggaran belanja ditambah."); refreshAll(); }} />
      )}
    </div>
  );
}

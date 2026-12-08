"use client";

import type { CSSProperties } from "react";
import { getAccountRoleBadge } from "@/components/AccountGrid";
import { InternalLoansWidget } from "@/components/InternalLoansWidget";
import { PocketBoard } from "@/components/budget/PocketBoard";
import { SalarySplit } from "@/components/budget/SalarySplit";
import { Button, EmptyState, Panel } from "@/components/kit";
import { Skeleton } from "@/components/ui/Skeleton";
import styles from "@/components/budget/budget.module.css";
import type { Dashboard } from "./useFinanceDashboard";

interface Commitment {
  title: string;
  tone: string;
  amount: number | null;
  note: string;
  action?: { label: string; run: () => void };
}

export function BudgetView({ dash }: { dash: Dashboard }) {
  const {
    navigateView, setPlanSubTab, setSettingsSubTab, setIsPaycheckModalOpen, showToast, activeAccounts, customAccounts,
    categories, loading, summary, subsData, currentUser, pocketsRefreshSignal, setPocketsRefreshSignal,
    loansRefreshSignal, setLoansRefreshSignal, pocketsData, setPocketsData, fetchData, formatRupiah,
    totalInvestasiReal, investasiLabels, totalDaruratReal, daruratLabels, totalTabunganReal, tabunganLabels,
  } = dash;
  if (!currentUser) return null;

  const budget = summary.safe_to_spend;
  const typeOf = (name: string) => customAccounts.find((account) => account.name.toLowerCase() === name.toLowerCase())?.type;
  const shares = (summary.salary_distribution ?? []).map((share) => ({
    ...share,
    type: typeOf(share.account),
    role: getAccountRoleBadge(typeOf(share.account)).label,
  }));
  const openSettings = (tab: "rekening" | "kantong") => {
    setSettingsSubTab(tab);
    navigateView("Pengaturan");
  };
  const balanceNote = (labels: string, missing: string) => labels || `Belum ada rekening bertipe ${missing}.`;
  const accountAction = { label: "Atur rekening", run: () => openSettings("rekening") };

  const commitments: Commitment[] = [
    {
      title: "Tagihan berjalan",
      tone: "cyanHub",
      amount: subsData.total_monthly_commitment,
      note: `${subsData.active_count} aktif · ${subsData.upcoming_this_week} jatuh tempo pekan ini`,
      action: {
        label: `Lihat tagihan (${subsData.items.length})`,
        run: () => { setPlanSubTab("tagihan"); navigateView("Rencana"); },
      },
    },
    { title: "Investasi", tone: "teal", amount: investasiLabels ? totalInvestasiReal : null,
      note: balanceNote(investasiLabels, "Investasi"), action: investasiLabels ? undefined : accountAction },
    { title: "Dana darurat", tone: "coralFall", amount: daruratLabels ? totalDaruratReal : null,
      note: balanceNote(daruratLabels, "Dana darurat"), action: daruratLabels ? undefined : accountAction },
    { title: "Tabungan", tone: "mintRise", amount: tabunganLabels ? totalTabunganReal : null,
      note: balanceNote(tabunganLabels, "Tabungan"), action: tabunganLabels ? undefined : accountAction },
  ];

  return (
    <div className={styles.page}>
      <div className={styles.top}>
        <Panel title="Anggaran belanja" order={0} aria-busy={loading}>
          {loading ? <Skeleton className="h-24 w-full" /> : !budget?.pocket_account ? (
            <EmptyState message="Anggaran belanja muncul setelah siklus gajian dan kantong belanja diatur."
              action={<Button size="sm" onClick={() => setIsPaycheckModalOpen(true)}>Atur siklus gajian</Button>} />
          ) : (
            <>
              <p className={styles.splitTotal}>
                <strong>{budget.days_remaining === 0 ? "Siklus selesai" : formatRupiah(budget.safe_daily)}</strong>
                {budget.days_remaining > 0 && <span>per hari · {budget.days_remaining} hari lagi</span>}
              </p>
              <dl className={styles.stats}>
                <div><dt>Anggaran</dt><dd>{formatRupiah(budget.pocket_budget)}</dd></div>
                <div><dt>Terpakai</dt><dd>{formatRupiah(budget.pocket_spent)}</dd></div>
                <div><dt>Sisa</dt><dd>{formatRupiah(budget.pocket_remaining)}</dd></div>
              </dl>
              <div className={styles.source}>
                <span>Dihitung dari <strong>{budget.pocket_account}</strong></span>
                <Button size="sm" onClick={() => openSettings("kantong")}>Atur</Button>
              </div>
            </>
          )}
        </Panel>
        <SalarySplit shares={shares} periodLabel={summary.period_label} formatRupiah={formatRupiah}
          onRecord={() => setIsPaycheckModalOpen(true)} />
      </div>

      <PocketBoard
        cycleStart={summary.start_date}
        cycleEnd={summary.end_date}
        accounts={activeAccounts}
        categories={categories}
        formatRupiah={formatRupiah}
        refreshSignal={pocketsRefreshSignal}
        onToast={showToast}
        onDataLoaded={setPocketsData}
        onCategoriesChanged={fetchData}
      />

      <InternalLoansWidget
        accounts={activeAccounts}
        pockets={pocketsData?.pockets ?? pocketsData?.items}
        formatRupiah={formatRupiah}
        refreshSignal={loansRefreshSignal}
        onToast={showToast}
        onDataChanged={() => {
          fetchData();
          setPocketsRefreshSignal((value) => value + 1);
          setLoansRefreshSignal((value) => value + 1);
        }}
      />

      <section className={styles.strip} aria-label="Komitmen dan simpanan">
        {commitments.map((item, index) => (
          <article key={item.title} className={`${styles.summary} motion-rise`} data-tone={item.tone}
            style={{ "--order": index + 3, "--card-start": "var(--tone-bg)", "--card-end": "var(--tone-bg)",
              "--card-ink": "var(--tone-fg)" } as CSSProperties}>
            <h3>{item.title}</h3>
            {loading ? <Skeleton className="h-7 w-32" />
              : item.amount != null && <span className={styles.summaryAmount}>{formatRupiah(item.amount)}</span>}
            <span className={styles.summaryNote}>{item.note}</span>
            {item.action && <Button size="sm" onClick={item.action.run}>{item.action.label}</Button>}
          </article>
        ))}
      </section>
    </div>
  );
}

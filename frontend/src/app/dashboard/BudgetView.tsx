"use client";

import React from "react";
import { StrataAllocationBar } from "@/components/StrataAllocation";
import { AccountPockets } from "@/components/AccountPockets";
import { InternalLoansWidget } from "@/components/InternalLoansWidget";
import { Skeleton } from "@/components/ui/Skeleton";
import type { Dashboard } from "./useFinanceDashboard";

export function BudgetView({ dash }: { dash: Dashboard }) {
  const {
    setActiveNav,
    setPlanSubTab,
    showToast,
    activeAccounts,
    loading,
    summary,
    subsData,
    currentUser,
    pocketsRefreshSignal,
    setPocketsRefreshSignal,
    loansRefreshSignal,
    setLoansRefreshSignal,
    pocketsData,
    setPocketsData,
    fetchData,
    formatRupiah,
    totalInvestasiReal,
    investasiLabels,
    totalDaruratReal,
    daruratLabels,
    totalTabunganReal,
    tabunganLabels,
  } = dash;
  // The dashboard renders this view only for a signed-in user.
  if (!currentUser) return null;

  return (
    <>
        <div className="space-y-8 animate-fadeIn">
          <section aria-labelledby="budget-daily-title" className="tf-budget-priority luma-matte space-y-3 p-4 sm:p-6" aria-busy={loading}>
            <h2 id="budget-daily-title" className="ai7-type-section">Batas belanja harian</h2>
            {loading ? (
              <Skeleton className="h-8 w-40" />
            ) : !summary.safe_to_spend ? (
              <p className="text-sm text-luma-smoke">Anggaran periode belum tersedia.</p>
            ) : summary.safe_to_spend.days_remaining === 0 ? (
              <p className="text-sm text-luma-smoke">Siklus selesai.</p>
            ) : (
              <>
                <p className="ai7-type-metric">{formatRupiah(summary.safe_to_spend.safe_daily)} <span className="text-sm text-luma-smoke">/ hari</span></p>
                <p className="text-sm text-luma-smoke">
                  {summary.safe_to_spend.pocket_budget <= 0 ? "Dana belanja belum tersedia" :
                    summary.safe_to_spend.pocket_remaining <= 0 ? "Anggaran belanja habis" :
                    `Sisa anggaran belanja ${formatRupiah(summary.safe_to_spend.pocket_remaining)}`}
                  {" · "}{summary.safe_to_spend.days_remaining} hari tersisa
                </p>
              </>
            )}
          </section>
          <StrataAllocationBar
            distribution={summary.salary_distribution ?? []}
            periodLabel={summary.period_label}
            formatRupiah={formatRupiah}
            loading={loading}
          />
          <AccountPockets
            cycleStart={summary.start_date}
            cycleEnd={summary.end_date}
            accounts={activeAccounts}
            formatRupiah={formatRupiah}
            refreshSignal={pocketsRefreshSignal}
            onToast={showToast}
            onDataLoaded={setPocketsData}
          />

          <InternalLoansWidget
            accounts={activeAccounts}
            pockets={pocketsData?.pockets ?? pocketsData?.items}
            formatRupiah={formatRupiah}
            refreshSignal={loansRefreshSignal}
            onToast={showToast}
            onDataChanged={() => {
              fetchData();
              setPocketsRefreshSignal((s) => s + 1);
              setLoansRefreshSignal((s) => s + 1);
            }}
          />

          <div className="luma-matte p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="ai7-type-section text-slateText-primary">
                    Komitmen tagihan dan simpanan
                  </h2>
                </div>
                <p className="text-xs text-slateText-secondary mt-0.5">
                  Alokasi autodebet tagihan berkala, langganan digital, dan komitmen bulanan
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveNav("Rencana");
                  setPlanSubTab("tagihan");
                  window.location.hash = "#/tagihan";
                }}
                className="luma-text-action shrink-0 whitespace-nowrap"
              >
                Lihat tagihan ({subsData.items.length})
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="luma-inset p-5 space-y-3">
                <div className="flex justify-between items-center gap-2">
                  <span className="font-semibold text-slateText-primary text-sm truncate">Tagihan berjalan</span>
                  <span className="ui-badge ui-badge--neutral shrink-0 whitespace-nowrap">
                    Autodebet
                  </span>
                </div>
                {loading ? (
                  <Skeleton className="h-7 w-36 rounded-md" />
                ) : (
                  <div className="ai7-type-metric text-slateText-primary">
                    {formatRupiah(subsData.total_monthly_commitment)} / bln
                  </div>
                )}
                <div className="text-xs text-slateText-muted">
                  {subsData.active_count} tagihan aktif ({subsData.upcoming_this_week} jatuh tempo pekan ini)
                </div>
              </div>

              <div className="luma-inset p-5 space-y-3">
                <div className="flex justify-between items-center gap-2">
                  <span className="font-semibold text-slateText-primary text-sm truncate">Investasi</span>
                </div>
                {loading ? (
                  <Skeleton className="h-7 w-36" />
                ) : investasiLabels ? (
                  <div className="ai7-type-metric text-slateText-primary">
                    {formatRupiah(totalInvestasiReal)}
                  </div>
                ) : null}
                <div className="text-xs text-slateText-muted">
                  {investasiLabels ? `${investasiLabels} • Saldo riil investasi` : "Belum ada rekening bertipe Investasi. Ubah tipe rekening di Pengaturan untuk melihat saldonya di sini."}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="luma-matte p-5 space-y-2">
              <div className="text-slateText-primary font-semibold text-sm">Dana darurat</div>
              {loading ? (
                <Skeleton className="h-8 w-40" />
              ) : daruratLabels ? (
                <div className="ai7-type-metric text-slateText-primary">
                  {formatRupiah(totalDaruratReal)}
                </div>
              ) : null}
              <p className="text-xs text-slateText-muted">
                {daruratLabels ? `${daruratLabels} • Cadangan likuid darurat` : "Belum ada rekening bertipe Dana darurat. Ubah tipe rekening di Pengaturan untuk melihat saldonya di sini."}
              </p>
            </div>
            <div className="luma-matte p-5 space-y-2">
              <div className="text-slateText-primary font-semibold text-sm">Tabungan</div>
              {loading ? (
                <Skeleton className="h-8 w-40" />
              ) : tabunganLabels ? (
                <div className="ai7-type-metric text-slateText-primary">
                  {formatRupiah(totalTabunganReal)}
                </div>
              ) : null}
              <p className="text-xs text-slateText-muted">
                {tabunganLabels ? `${tabunganLabels} • Saldo riil tabungan` : "Belum ada rekening bertipe Tabungan. Ubah tipe rekening di Pengaturan untuk melihat saldonya di sini."}
              </p>
            </div>
          </div>
        </div>
    </>
  );
}

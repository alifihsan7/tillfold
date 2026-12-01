"use client";

import React from "react";
import { GuestView } from "@/components/GuestView";
import { useFinanceDashboard } from "./useFinanceDashboard";
import { DashboardSidebar } from "./DashboardSidebar";
import { DashboardMobileChrome } from "./DashboardMobileChrome";
import { DashboardTopbar } from "./DashboardTopbar";
import { OverviewView } from "./OverviewView";
import { TransactionsView } from "./TransactionsView";
import { BudgetView } from "./BudgetView";
import { PlanView } from "./PlanView";
import { ReportsView } from "./ReportsView";
import { SettingsView } from "./SettingsView";
import { DashboardModals } from "./DashboardModals";
export default function FinanceDashboard({ onLogout }: { onLogout?: () => void }) {
  const dash = useFinanceDashboard();
  const {
    activeNav,
    mainContentRef,
    loading,
    currentUser,
    setIsAuthModalOpen,
  } = dash;

  return (
    <div key={currentUser?.id ?? "guest"} className="luma-app tillfold-fold bg-luma-charcoal text-luma-ivory flex flex-col md:flex-row antialiased font-sans overflow-hidden">
      <DashboardSidebar dash={dash} />

      <DashboardMobileChrome dash={dash} />

      <main id="main-content" data-view={activeNav} ref={mainContentRef} className="luma-main flex-1 overflow-y-auto w-full">
        <DashboardTopbar dash={dash} />

        <div className="luma-page-content fold-content p-3.5 sm:p-5 md:p-6 lg:p-8 xl:p-10 pb-[calc(9rem+env(safe-area-inset-bottom,0px))] md:pb-10 max-w-7xl 2xl:max-w-[1600px] mx-auto w-full space-y-6 sm:space-y-8">
          <div key={activeNav} className="fold-heading fold-page-title animate-fadeIn">
            <h1 className="ai7-type-page tracking-tight text-luma-ivory">
              {activeNav}
            </h1>
            <p className="text-sm text-luma-smoke mt-1 tabular-nums">
              {activeNav === "Ringkasan" && "Saldo kas dan batas belanja harian."}
              {activeNav === "Transaksi" && "Cari dan filter riwayat transaksi."}
              {activeNav === "Anggaran" && "Atur batas belanja dan alokasi pemasukan."}
              {activeNav === "Rencana" && "Target tabungan dan tagihan rutin."}
              {activeNav === "Laporan" && "Arus kas, kategori pengeluaran, dan laju belanja."}
              {activeNav === "Pengaturan" && "Rekening, kantong, kategori, tema, dan profil."}
            </p>
          </div>

        {activeNav === "Ringkasan" && <OverviewView dash={dash} />}

        {!currentUser && activeNav !== "Ringkasan" && (
          <GuestView page={activeNav} loading={loading} onSignIn={() => setIsAuthModalOpen(true)} />
        )}

        {currentUser && <>
        {activeNav === "Transaksi" && <TransactionsView dash={dash} />}

        {activeNav === "Anggaran" && <BudgetView dash={dash} />}

        {activeNav === "Rencana" && <PlanView dash={dash} />}

        {activeNav === "Laporan" && <ReportsView dash={dash} />}

        {activeNav === "Pengaturan" && <SettingsView dash={dash} />}
        </>}
        </div>
      </main>

      <DashboardModals dash={dash} onLogout={onLogout} />
    </div>
  );
}

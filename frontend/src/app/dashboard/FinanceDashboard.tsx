"use client";

import { GuestView } from "@/components/GuestView";
import { PeriodSelector } from "@/components/PeriodSelector";
import { PageHeader, type MenuEntry } from "@/components/shell/PageHeader";
import { SideNav } from "@/components/shell/SideNav";
import { Plus } from "@/components/icons";
import { useFinanceDashboard, type Dashboard } from "./useFinanceDashboard";
import { DashboardMobileChrome } from "./DashboardMobileChrome";
import { OverviewView } from "./OverviewView";
import { TransactionsView } from "./TransactionsView";
import { BudgetView } from "./BudgetView";
import { PlanView } from "./PlanView";
import { ReportsView } from "./ReportsView";
import { SettingsView } from "./SettingsView";
import { DashboardModals } from "./DashboardModals";
import styles from "./FinanceDashboard.module.css";

function accountMenu(dash: Dashboard): MenuEntry[] {
  const {
    currentUser, fetchData, setIsBackupModalOpen, setIsProfileModalOpen, setProfileModalTab,
    handleSyncSheets, isSyncingSheets,
  } = dash;
  if (!currentUser) return [];
  const openProfile = (tab: "profile" | "sheets") => () => { setProfileModalTab(tab); setIsProfileModalOpen(true); };
  const sheetId = currentUser.google_spreadsheet_id;
  return [
    { label: currentUser.full_name, hint: `@${currentUser.username}`, onSelect: openProfile("profile") },
    { label: "Muat ulang data", hint: "Saldo dan transaksi terkini", onSelect: fetchData },
    { label: "Backup & restore", onSelect: () => setIsBackupModalOpen(true) },
    ...(sheetId ? [
      { label: isSyncingSheets ? "Menyinkronkan…" : "Sinkronkan Google Sheets", disabled: isSyncingSheets, onSelect: handleSyncSheets },
      { label: "Buka spreadsheet", href: `https://docs.google.com/spreadsheets/d/${sheetId}` },
    ] : [
      { label: "Tautkan Google Sheets", onSelect: openProfile("sheets") },
    ]),
  ];
}

export default function FinanceDashboard({ onLogout }: { onLogout?: () => void }) {
  const dash = useFinanceDashboard();
  const {
    activeNav, mainContentRef, loading, currentUser, setIsAuthModalOpen, navigateView, sidebarCollapsed, toggleSidebar,
    selectedPeriod, setSelectedPeriod, setIsGlobalSearchOpen, setIsModalOpen,
    isUtilitiesMenuOpen, setIsUtilitiesMenuOpen, utilitiesMenuRef,
  } = dash;
  const onOverview = activeNav === "Ringkasan";

  return (
    <div key={currentUser?.id ?? "guest"} className={`luma-app tillfold-fold ${styles.shell}`}>
      <SideNav active={activeNav} collapsed={sidebarCollapsed} onNavigate={navigateView} onToggle={toggleSidebar} />

      <DashboardMobileChrome dash={dash} />

      <main id="main-content" data-view={activeNav} ref={mainContentRef} className={styles.main}>
        <div className={styles.content}>
          <div className={styles.desktopOnly}>
            <PageHeader
              title={activeNav}
              period={currentUser && (
                <PeriodSelector key={currentUser.id} currentPeriod={selectedPeriod} onSelectPeriod={setSelectedPeriod} />
              )}
              action={currentUser && !onOverview && (
                <button type="button" className={styles.action} onClick={() => setIsModalOpen(true)}>
                  <Plus size={16} aria-hidden="true" /> Catat transaksi
                </button>
              )}
              initial={currentUser?.full_name.charAt(0).toUpperCase()}
              accountLabel={currentUser ? `Akun ${currentUser.full_name}` : "Masuk"}
              menuOpen={isUtilitiesMenuOpen}
              menuRef={utilitiesMenuRef}
              menu={accountMenu(dash)}
              onSearch={currentUser ? () => setIsGlobalSearchOpen(true) : undefined}
              onAccount={() => currentUser ? setIsUtilitiesMenuOpen((open) => !open) : setIsAuthModalOpen(true)}
              onCloseMenu={() => setIsUtilitiesMenuOpen(false)}
            />
          </div>

          <div key={activeNav} className={styles.view}>
            {onOverview && <OverviewView dash={dash} />}
            {!currentUser && !onOverview && (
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
        </div>
      </main>

      <DashboardModals dash={dash} onLogout={onLogout} />
    </div>
  );
}

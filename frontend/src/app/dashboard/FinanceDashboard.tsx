"use client";

import { TransactionDialog } from "@/dialogs/TransactionDialog";
import { Overview } from "@/screens/overview/Overview";
import { Transactions } from "@/screens/transactions/Transactions";
import { Budget } from "@/screens/budget/Budget";
import { Plan, PlanTabs } from "@/screens/plan/Plan";
import { PageSkeleton } from "@/screens/shared/PageSkeleton";
import { SignInPrompt } from "@/screens/shared/SignInPrompt";
import { Sidebar } from "@/shell/Sidebar";
import { PeriodMenu, TopBar, type AccountAction } from "@/shell/TopBar";
import shell from "@/shell/shell.module.css";
import { Button, ConfirmDialog, Toast } from "@/ui";
import { Glyph } from "@/ui/glyphs";
import { useFinanceDashboard, type Dashboard } from "./useFinanceDashboard";
import { Reports } from "@/screens/reports/Reports";
import { Settings, SettingsActions, SettingsTabs } from "@/screens/settings/Settings";
import { DashboardModals } from "./DashboardModals";

function accountActions(dash: Dashboard): AccountAction[] {
  const {
    currentUser, fetchData, setIsBackupModalOpen, setIsProfileModalOpen, setProfileModalTab, handleSyncSheets, isSyncingSheets,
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
    activeNav, mainContentRef, loading, dataReady, currentUser, setIsAuthModalOpen, navigateView, sidebarCollapsed, toggleSidebar,
    selectedPeriod, setSelectedPeriod, chooseSearchResult, txDraft, setTxDraft, isModalOpen, setIsModalOpen, txToEdit, setTxToEdit,
    customAccounts, activeAccounts, categories, overviewAccount, fetchData, showToast, toastMessage, overviewError,
    planSubTab, setIsAddGoalModalOpen, setIsSubModalOpen, txToDelete, setTxToDelete, deleteTxError, setDeleteTxError,
    deleteLoading, handleConfirmDeleteTransaction, formatRupiah,
  } = dash;
  const closeTransaction = () => { setIsModalOpen(false); setTxToEdit(null); setTxDraft(null); };
  const planAdd = activeNav === "Rencana" && (planSubTab === "target"
    ? { label: "Tambah target", open: () => setIsAddGoalModalOpen(true) }
    : { label: "Tambah tagihan", open: () => setIsSubModalOpen(true) });
  const addLabel = planAdd ? planAdd.label : "Catat transaksi";
  const add = planAdd ? planAdd.open : () => setIsModalOpen(true);
  const closeDelete = () => { setTxToDelete(null); setDeleteTxError(""); };
  const salaryDelete = txToDelete?.type === "income" && ["Gaji", "Gaji tambahan"].includes(txToDelete.category);
  const editAccounts = txToEdit && !activeAccounts.some((account) => account.name === txToEdit.account)
    ? [...activeAccounts, ...customAccounts.filter((account) => account.name === txToEdit.account)] : activeAccounts;

  return (
    <div key={currentUser?.id ?? "guest"} className={shell.app}>
      <Sidebar active={activeNav} collapsed={sidebarCollapsed} onNavigate={navigateView} onToggle={toggleSidebar} />

      <main id="main-content" data-view={activeNav} ref={mainContentRef} className={shell.main}>
        <TopBar
          title={activeNav}
          period={currentUser && (activeNav === "Rencana" ? <PlanTabs dash={dash} /> : activeNav === "Pengaturan" ? <SettingsTabs dash={dash} />
            : <PeriodMenu key={currentUser.id} value={selectedPeriod} onChange={setSelectedPeriod} />)}
          action={currentUser && activeNav === "Pengaturan" ? <SettingsActions dash={dash} className={`${shell.action} ${shell.actionTight}`} /> : currentUser && activeNav !== "Ringkasan" && (
            <Button variant="ink" size="md" aria-label={addLabel} className={shell.action} onClick={add}>
              <Glyph name="plus" size={16} weight={2.4} /><span>{addLabel}</span>
            </Button>
          )}
          initial={currentUser?.full_name.charAt(0).toUpperCase()}
          accountLabel={currentUser ? `Akun ${currentUser.full_name}` : "Masuk"}
          actions={accountActions(dash)}
          search={currentUser ? {
            formatRupiah, onChoose: chooseSearchResult, onEdit: setTxDraft,
            onRecorded: (message) => { showToast(message); fetchData(); },
          } : undefined}
          onSignIn={() => setIsAuthModalOpen(true)}
        />

        <div key={activeNav} className={shell.view}>
          {!currentUser && loading ? (
            <PageSkeleton page={activeNav} />
          ) : !currentUser ? (
            <SignInPrompt page={activeNav} onSignIn={() => setIsAuthModalOpen(true)} />
          ) : overviewError && activeNav === "Ringkasan" ? (
            <SignInPrompt page={activeNav} error={overviewError} onRetry={fetchData} />
          ) : !dataReady && !overviewError ? (
            <PageSkeleton page={activeNav} />
          ) : <>
            {activeNav === "Ringkasan" && <Overview dash={dash} onAdd={() => setIsModalOpen(true)} onEdit={setTxToEdit} />}
            {activeNav === "Transaksi" && <Transactions dash={dash} onEdit={setTxToEdit} />}
            {activeNav === "Anggaran" && <Budget dash={dash} />}
            {activeNav === "Rencana" && <Plan dash={dash} />}
            {activeNav === "Laporan" && <Reports dash={dash} />}
            {activeNav === "Pengaturan" && <Settings dash={dash} />}
          </>}
        </div>
      </main>

      {(isModalOpen || txToEdit || txDraft) && (
        <TransactionDialog
          key={txToEdit?.id ?? (txDraft ? `draft-${txDraft.description}-${txDraft.amount}` : "new")}
          transaction={txToEdit}
          draft={txDraft}
          accounts={editAccounts}
          categories={categories}
          defaultAccount={overviewAccount?.name}
          onClose={closeTransaction}
          onSaved={(message) => { closeTransaction(); showToast(message); fetchData(); }}
        />
      )}
      {txToDelete && (
        <ConfirmDialog title="Hapus transaksi?" busy={deleteLoading} error={deleteTxError} onClose={closeDelete} onConfirm={handleConfirmDeleteTransaction}
          message={salaryDelete
            ? `${formatRupiah(txToDelete.amount)} dihapus dari saldo. Kalau gaji ini memulai siklus, periodenya dihitung ulang. Hapus dulu transfer pembagiannya.`
            : `${txToDelete.description} senilai ${formatRupiah(txToDelete.amount)} dihapus. Saldo rekening ikut disesuaikan.`} />
      )}
      <DashboardModals dash={dash} onLogout={onLogout} />
      <Toast message={toastMessage} />
    </div>
  );
}

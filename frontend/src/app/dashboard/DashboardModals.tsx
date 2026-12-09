"use client";

import React from "react";
import { AuthModal } from "@/components/AuthModal";
import { OnboardingWizardModal } from "@/components/OnboardingWizardModal";
import { UserProfileModal } from "@/components/UserProfileModal";
import { GlobalSearchModal } from "@/components/GlobalSearchModal";
import { BackupModal } from "@/components/BackupModal";
import { PaycheckDialog, PaycheckSessionDialog } from "@/dialogs/PaycheckDialogs";
import { TransferDialog } from "@/dialogs/TransferDialog";
import { AccountDialog, MainAccountsDialog, ReconcileDialog } from "@/dialogs/AccountDialogs";
import {
  getAuthToken,
  setStoredUser,
} from "@/lib/api";
import type { Dashboard } from "./useFinanceDashboard";

export function DashboardModals({ dash, onLogout }: { dash: Dashboard; onLogout?: () => void }) {
  const [savedPayrollSource, setSavedPayrollSource] = React.useState<{ account: string }>();
  const {
    profileModalTab,
    summary,
    isGlobalSearchOpen,
    setIsGlobalSearchOpen,
    globalSearchQuery,
    setGlobalSearchQuery,
    isPaycheckModalOpen,
    setIsPaycheckModalOpen,
    isPayrollSettingsOpen,
    setIsPayrollSettingsOpen,
    isTransferModalOpen,
    setIsTransferModalOpen,
    walletTransferSource,
    setWalletTransferSource,
    walletReconcileId,
    setWalletReconcileId,
    isAddAccountModalOpen,
    setIsAddAccountModalOpen,
    accountToEdit,
    setAccountToEdit,
    activeAccounts,
    isBackupModalOpen,
    setIsBackupModalOpen,
    setSelectedPeriod,
    activePaycheckSession,
    currentUser,
    setCurrentUser,
    activeSessionTokenRef,
    sessionSyncRef,
    authNotice,
    setAuthNotice,
    isAuthModalOpen,
    setIsAuthModalOpen,
    isOnboardingModalOpen,
    setIsOnboardingModalOpen,
    isProfileModalOpen,
    setIsProfileModalOpen,
    resetFinancialState,
    endSession,
    fetchData,
    chooseSearchResult,
    handleAccountEditSuccess,
    showToast,
    formatRupiah,
  } = dash;

  return (
    <>

      <GlobalSearchModal isOpen={isGlobalSearchOpen && !!currentUser} query={globalSearchQuery} onQueryChange={setGlobalSearchQuery} onClose={() => setIsGlobalSearchOpen(false)} onChoose={chooseSearchResult} />
      {isPaycheckModalOpen && !activePaycheckSession && !isPayrollSettingsOpen && <PaycheckDialog
        accounts={activeAccounts}
        savedSource={savedPayrollSource?.account}
        formatRupiah={formatRupiah}
        onClose={() => setIsPaycheckModalOpen(false)}
        onRecorded={(cycle) => {
          if (!cycle) { void fetchData(); return; }
          setSelectedPeriod({
            id: `cycle_${cycle.start}`, type: "cycle",
            label: `Siklus (${cycle.start} – ${cycle.end})`,
            start: cycle.start, end: cycle.end, is_current: true,
          });
        }}
        onConfigure={() => setIsPayrollSettingsOpen(true)}
      />}
      {isPaycheckModalOpen && isPayrollSettingsOpen && <MainAccountsDialog
        accounts={activeAccounts.map(({ name }) => name)}
        onClose={() => setIsPayrollSettingsOpen(false)}
        onSaved={(choice) => {
          setSavedPayrollSource({ account: choice.source_account });
          setIsPayrollSettingsOpen(false);
          fetchData();
        }}
      />}
      {isPaycheckModalOpen && !!activePaycheckSession && !isPayrollSettingsOpen && <PaycheckSessionDialog
        formatRupiah={formatRupiah}
        onClose={() => setIsPaycheckModalOpen(false)}
        onChanged={fetchData}
      />}

      {isTransferModalOpen && <TransferDialog
        accounts={activeAccounts}
        initialFrom={walletTransferSource}
        spendingAccount={summary.safe_to_spend?.pocket_account}
        formatRupiah={formatRupiah}
        onClose={() => { setIsTransferModalOpen(false); setWalletTransferSource(undefined); }}
        onSaved={() => { setIsTransferModalOpen(false); setWalletTransferSource(undefined); showToast("Transfer tercatat."); fetchData(); }}
      />}
      {walletReconcileId !== undefined && <ReconcileDialog
        accountId={walletReconcileId}
        formatRupiah={formatRupiah}
        onClose={() => setWalletReconcileId(undefined)}
        onSaved={() => { setWalletReconcileId(undefined); showToast("Saldo dicocokkan."); fetchData(); }}
      />}
      {(isAddAccountModalOpen || accountToEdit) && <AccountDialog
        account={accountToEdit}
        onClose={() => { setIsAddAccountModalOpen(false); setAccountToEdit(null); }}
        onSaved={(updated) => {
          setIsAddAccountModalOpen(false);
          setAccountToEdit(null);
          if (updated) handleAccountEditSuccess(updated);
          else { showToast("Rekening ditambahkan."); fetchData(); }
        }}
      />}

      <AuthModal
        isOpen={isAuthModalOpen}
        notice={authNotice}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={(user, isNewUser) => {
          sessionSyncRef.current += 1;
          activeSessionTokenRef.current = getAuthToken();
          setAuthNotice(null);
          resetFinancialState();
          setCurrentUser(user);
          if (isNewUser || !user.is_onboarded) {
            setIsOnboardingModalOpen(true);
          }
        }}
      />

      <OnboardingWizardModal
        isOpen={isOnboardingModalOpen}
        user={currentUser}
        onClose={() => setIsOnboardingModalOpen(false)}
        onComplete={(updatedUser) => {
          setIsOnboardingModalOpen(false);
          setCurrentUser(updatedUser);
          setStoredUser(updatedUser);
        }}
      />

      {currentUser && <BackupModal isOpen={isBackupModalOpen} onClose={() => setIsBackupModalOpen(false)}
        onRestored={() => {
          setCurrentUser({ ...currentUser, is_onboarded: true });
          setStoredUser({ ...currentUser, is_onboarded: true });
          setIsOnboardingModalOpen(false);
          fetchData();
        }} />}
      {currentUser && (
        <UserProfileModal
          isOpen={isProfileModalOpen}
          onClose={() => setIsProfileModalOpen(false)}
          user={currentUser}
          initialTab={profileModalTab}
          onUserUpdated={(updated) => {
            setCurrentUser(updated);
            fetchData();
          }}
          onLogout={() => { endSession(); onLogout?.(); }}
          onPasswordChanged={() => { endSession(); setAuthNotice("Password diperbarui dan semua sesi lama sudah dicabut. Masuk lagi untuk melanjutkan."); }}
        />
      )}

    </>
  );
}

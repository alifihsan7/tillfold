"use client";

import { DateField } from "@/components/ui/DateField";
import { todayWib } from "@/lib/transactionCalendar";
import React from "react";
import {
  CheckCircle2,
  X,
} from "@/components/icons";
import { BillingScheduleControl } from "@/components/BillingScheduleControl";
import { ReconcileAccountModal } from "@/components/ReconcileAccountModal";
import { AddGoalModal } from "@/components/AddGoalModal";
import { EditGoalModal } from "@/components/EditGoalModal";
import { TransferModal } from "@/components/TransferModal";
import { AddAccountModal } from "@/components/AddAccountModal";
import { EditAccountModal } from "@/components/EditAccountModal";
import { EditTransactionModal } from "@/components/EditTransactionModal";
import { EditSubscriptionModal } from "@/components/EditSubscriptionModal";
import { AddTransactionModal } from "@/components/AddTransactionModal";
import PaycheckModal from "@/components/PaycheckModal";
import { PayrollAccountsModal } from "@/components/PayrollAccountsModal";
import { RecordPaycheckModal } from "@/components/RecordPaycheckModal";
import { CustomModal } from "@/components/ui/CustomModal";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { AuthModal } from "@/components/AuthModal";
import { OnboardingWizardModal } from "@/components/OnboardingWizardModal";
import { UserProfileModal } from "@/components/UserProfileModal";
import { GlobalSearchModal } from "@/components/GlobalSearchModal";
import { BackupModal } from "@/components/BackupModal";
import {
  getAuthToken,
  setStoredUser,
} from "@/lib/api";
import type { Dashboard } from "./useFinanceDashboard";
import { Button } from "@/components/ui/controls";

export function DashboardModals({ dash, onLogout }: { dash: Dashboard; onLogout?: () => void }) {
  const [savedPayrollSource, setSavedPayrollSource] = React.useState<{ account: string }>();
  const {
    profileModalTab,
    summary,
    isModalOpen,
    setIsModalOpen,
    isGlobalSearchOpen,
    setIsGlobalSearchOpen,
    globalSearchQuery,
    setGlobalSearchQuery,
    isPaycheckModalOpen,
    setIsPaycheckModalOpen,
    isPayrollSettingsOpen,
    setIsPayrollSettingsOpen,
    isSubModalOpen,
    setIsSubModalOpen,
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
    toastMessage,
    setToastMessage,
    activeAccounts,
    availableAccountNames,
    isBackupModalOpen,
    setIsBackupModalOpen,
    setSelectedPeriod,
    activePaycheckSession,
    subToDelete,
    setSubToDelete,
    txToDelete,
    setTxToDelete,
    deleteTxError,
    setDeleteTxError,
    txToEdit,
    setTxToEdit,
    isAddGoalModalOpen,
    setIsAddGoalModalOpen,
    goalToEdit,
    setGoalToEdit,
    goalToDelete,
    setGoalToDelete,
    deleteLoading,
    categories,
    dynamicTxCategoryOptions,
    subName,
    setSubName,
    subAmount,
    setSubAmount,
    subCategory,
    setSubCategory,
    subAccount,
    setSubAccount,
    subBillingType,
    setSubBillingType,
    subBillingDay,
    setSubBillingDay,
    subExactDueDate,
    setSubExactDueDate,
    subNotes,
    setSubNotes,
    subToEdit,
    setSubToEdit,
    billAccountOptions,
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
    formatRupiah,
    availableAccountOptions,
    handleCreateSubscription,
    handleConfirmDeleteSubscription,
    handleAccountEditSuccess,
    handleConfirmDeleteTransaction,
    handleConfirmDeleteGoal,
  } = dash;
  const billCategoryOptions = categories.filter((item) => item.type === "expense").map(({ name }) => ({ value: name, label: name }));
  const withCurrent = (options: { value: string; label: string }[], value: string) =>
    value && !options.some((option) => option.value === value) ? [...options, { value, label: value }] : options;

  return (
    <>
      <AddTransactionModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={fetchData}
        accountOptions={availableAccountOptions}
        categories={categories}
        defaultAccount={availableAccountNames[0] || "Rekening Utama"}
      />

      <CustomModal
        isOpen={isSubModalOpen}
        onClose={() => setIsSubModalOpen(false)}
        title="Tambah tagihan rutin"
        subtitle="Pilih akun autodebet dan tanggal jatuh tempo untuk tagihan ini."
        maxWidth="form"
      >
        <form onSubmit={handleCreateSubscription} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] md:items-start">
            <div>
              <label className="block text-xs font-semibold text-luma-smoke mb-1.5">
                Nama tagihan / layanan
              </label>
              <input
                type="text"
                required
                placeholder="Contoh: Internet rumah atau sewa"
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                className="w-full bg-luma-surface border border-luma-smokeline rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm text-luma-ivory focus:outline-none transition"
              />
            </div>

            <BillingScheduleControl value={subBillingType} onChange={(value) => {
              setSubBillingType(value);
              if (value === "exact_date" && !subExactDueDate) {
                const d = new Date(`${todayWib()}T12:00:00Z`);
                d.setUTCDate(d.getUTCDate() + 30);
                setSubExactDueDate(d.toISOString().split("T")[0]);
              }
            }} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-luma-smoke mb-1.5">
                Nominal / periode
              </label>
              <CurrencyInput
                value={subAmount}
                onChange={setSubAmount}
                placeholder="0"
                required
                accent="amber"
                quickAmounts={[25000, 50000, 100000, 225000]}
              />
            </div>

            {subBillingType === "fixed_day" ? (
              <div>
                <label className="block text-xs font-semibold text-luma-smoke mb-1.5">
                  Jatuh tempo (tgl 1-31)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={31}
                  placeholder="Contoh: 25"
                  value={subBillingDay}
                  onChange={(e) => setSubBillingDay(e.target.value)}
                  className="w-full bg-luma-surface border border-luma-smokeline rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm text-luma-ivory font-sans focus:outline-none transition"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-luma-smoke mb-1.5">
                  {subBillingType === "yearly" ? "Tanggal tagihan tahunan" : "Tanggal jatuh tempo"}
                </label>
                <DateField label="Tanggal jatuh tempo"
                  required
                  value={subExactDueDate}
                  onChange={(dateValue) => setSubExactDueDate(dateValue)}
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 relative z-20">
            <div>
              <label className="block text-xs font-semibold text-luma-smoke mb-1.5">
                Kategori
              </label>
              <CustomSelect
                value={subCategory}
                onChange={setSubCategory}
                options={withCurrent(billCategoryOptions, subCategory)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-luma-smoke mb-1.5">
                Rekening pembayaran
              </label>
              <CustomSelect
                value={subAccount}
                onChange={setSubAccount}
                options={billAccountOptions}
              />
              {billAccountOptions.length === 0 && <p className="mt-1 text-xs text-luma-smoke">Tambahkan rekening terlebih dahulu.</p>}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-luma-smoke mb-1.5">
              Catatan tambahan (opsional)
            </label>
            <input
              type="text"
              placeholder="Contoh: Dibayar otomatis"
              value={subNotes}
              onChange={(e) => setSubNotes(e.target.value)}
              className="w-full bg-luma-surface border border-luma-smokeline rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm text-luma-ivory focus:outline-none transition placeholder:text-luma-smoke"
            />
          </div>

          <div className="ui-dialog-actions">
            <Button variant="secondary"
              onClick={() => setIsSubModalOpen(false)}
            >
              Batal
            </Button>
            <Button variant="primary"
              type="submit"
              disabled={billAccountOptions.length === 0}
            >
              Simpan tagihan
            </Button>
          </div>
        </form>
      </CustomModal>

      <GlobalSearchModal isOpen={isGlobalSearchOpen && !!currentUser} query={globalSearchQuery} onQueryChange={setGlobalSearchQuery} onClose={() => setIsGlobalSearchOpen(false)} onChoose={chooseSearchResult} />
      <RecordPaycheckModal
        isOpen={isPaycheckModalOpen && !activePaycheckSession && !isPayrollSettingsOpen}
        accounts={activeAccounts.map(({ name }) => name)}
        savedPayrollSource={savedPayrollSource}
        allocationAccounts={activeAccounts.flatMap((item) => item.id ? [{ id: item.id, name: item.name }] : [])}
        onClose={() => setIsPaycheckModalOpen(false)}
        onSuccess={(cycle) => {
          if (!cycle) {
            void fetchData();
            return;
          }
          setSelectedPeriod({
            id: `cycle_${cycle.start}`, type: "cycle",
            label: `Siklus (${cycle.start} – ${cycle.end})`,
            start: cycle.start, end: cycle.end, is_current: true,
          });
        }}
        onConfigure={() => setIsPayrollSettingsOpen(true)}
      />
      {isPaycheckModalOpen && isPayrollSettingsOpen && <PayrollAccountsModal
        accounts={activeAccounts.map(({ name }) => name)}
        onClose={() => setIsPayrollSettingsOpen(false)}
        onSaved={(account) => {
          setSavedPayrollSource({ account });
          setIsPayrollSettingsOpen(false);
          fetchData();
        }}
      />}
      <PaycheckModal
        isOpen={isPaycheckModalOpen && !!activePaycheckSession && !isPayrollSettingsOpen}
        onClose={() => setIsPaycheckModalOpen(false)}
        onSuccess={fetchData}
      />

      <TransferModal
        key={walletTransferSource ? `wallet:${walletTransferSource}` : "transfer"}
        isOpen={isTransferModalOpen}
        initialFromAccount={walletTransferSource}
        spendingAccount={summary.safe_to_spend?.pocket_account}
        onClose={() => {
          setIsTransferModalOpen(false);
          setWalletTransferSource(undefined);
        }}
        accountOptions={availableAccountOptions}
        onSuccess={fetchData}
      />
      {walletReconcileId !== undefined && <ReconcileAccountModal
        accountId={walletReconcileId}
        onClose={() => setWalletReconcileId(undefined)}
        onSuccess={fetchData}
      />}

      <AddAccountModal
        isOpen={isAddAccountModalOpen}
        onClose={() => setIsAddAccountModalOpen(false)}
        onSuccess={fetchData}
      />

      <EditAccountModal
        isOpen={accountToEdit !== null}
        onClose={() => setAccountToEdit(null)}
        account={accountToEdit}
        onSuccess={handleAccountEditSuccess}
      />

      <ConfirmModal
        isOpen={subToDelete !== null}
        onClose={() => setSubToDelete(null)}
        onConfirm={handleConfirmDeleteSubscription}
        title="Hapus tagihan?"
        message="Tagihan ini akan hilang dari pemantauan bulanan."
        confirmText="Hapus tagihan"
        loading={deleteLoading}
      />

      <EditTransactionModal
        isOpen={txToEdit !== null}
        onClose={() => setTxToEdit(null)}
        transaction={txToEdit}
        onSuccess={fetchData}
        accountOptions={txToEdit && !availableAccountOptions.some((option) => option.value === txToEdit.account)
          ? [...availableAccountOptions, { value: txToEdit.account, label: `${txToEdit.account} (arsip)` }] : availableAccountOptions}
        categoryOptions={dynamicTxCategoryOptions}
      />

      <ConfirmModal
        isOpen={txToDelete !== null}
        onClose={() => { setTxToDelete(null); setDeleteTxError(""); }}
        onConfirm={handleConfirmDeleteTransaction}
        title="Hapus transaksi?"
        message={deleteTxError || (txToDelete?.type === "income" && ["Gaji", "Gaji tambahan"].includes(txToDelete.category)
          ? `Hapus ${formatRupiah(txToDelete.amount)} dari saldo. Jika gaji memulai siklus, periode itu akan dihitung ulang. Hapus transfer pembagian yang masih tercatat terlebih dahulu.`
          : `Hapus "${txToDelete?.description}" senilai ${formatRupiah(txToDelete?.amount || 0)}? Saldo rekening akan disesuaikan.`)}
        confirmText="Hapus transaksi"
        loading={deleteLoading}
      />

      <EditSubscriptionModal
        isOpen={subToEdit !== null}
        onClose={() => setSubToEdit(null)}
        subscription={subToEdit}
        onSuccess={fetchData}
        accountOptions={billAccountOptions}
        categoryOptions={billCategoryOptions}
      />

      <AddGoalModal
        isOpen={isAddGoalModalOpen}
        onClose={() => setIsAddGoalModalOpen(false)}
        onSuccess={fetchData}
        availableAccounts={availableAccountNames}
        pocketAccounts={activeAccounts}
      />

      <EditGoalModal
        goal={goalToEdit}
        isOpen={goalToEdit !== null}
        onClose={() => setGoalToEdit(null)}
        onSuccess={fetchData}
        availableAccounts={goalToEdit?.linked_account && !availableAccountNames.includes(goalToEdit.linked_account)
          ? [...availableAccountNames, goalToEdit.linked_account] : availableAccountNames}
        pocketAccounts={activeAccounts}
      />

      <ConfirmModal
        isOpen={goalToDelete !== null}
        onClose={() => setGoalToDelete(null)}
        onConfirm={handleConfirmDeleteGoal}
        title="Hapus target tabungan?"
        message="Target dan progresnya akan dihapus."
        confirmText="Hapus target"
        loading={deleteLoading}
      />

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

      {toastMessage && (
        <aside
          aria-live="polite"
          className="luma-toast fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 border"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <div className="text-xs sm:text-sm font-medium text-luma-ivory pr-2">
            {toastMessage}
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Tutup notifikasi"
            className="text-luma-smoke hover:text-luma-ivory min-w-9 min-h-9 inline-flex items-center justify-center rounded-full transition"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </aside>
      )}
    </>
  );
}

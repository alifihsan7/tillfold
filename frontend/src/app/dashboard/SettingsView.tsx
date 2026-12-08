"use client";

import { ArrowLeftRight, Check, Copy, CreditCard, ExternalLink, Layers, Plus, RefreshCw, Tag, User } from "@/components/icons";
import { AccountGrid } from "@/components/AccountGrid";
import { CategoryGrid } from "@/components/CategoryGrid";
import { PocketBoard } from "@/components/budget/PocketBoard";
import { Button, LinkButton, Panel, Segmented } from "@/components/kit";
import { ReceiptRadarSettings } from "@/components/ReceiptRadarSettings";
import styles from "@/components/settings/settings.module.css";
import type { Dashboard } from "./useFinanceDashboard";

const tabHash = {
  rekening: "#/settings",
  kantong: "#/pockets",
  kategori: "#/categories",
  profil: "#/profile",
} as const;

const serviceEmail = "tillfold@tillfold.iam.gserviceaccount.com";

export function SettingsView({ dash }: { dash: Dashboard }) {
  const {
    settingsSubTab, setSettingsSubTab, setProfileModalTab, isSyncingSheets, copiedSettingsEmail, setIsTransferModalOpen,
    setIsAddAccountModalOpen, setAccountToEdit, showToast, handleSyncSheets, handleCopySettingsEmail, customAccounts,
    activeAccounts, loading, categories, transactions, summary, currentUser, setIsProfileModalOpen, pocketsRefreshSignal,
    setPocketsData, pocketsCount, fetchData, formatRupiah,
  } = dash;
  if (!currentUser) return null;

  const switchTab = (tab: typeof settingsSubTab) => {
    setSettingsSubTab(tab);
    window.location.hash = tabHash[tab];
  };
  const openProfile = (tab: "profile" | "telegram" | "sheets") => {
    setProfileModalTab(tab);
    setIsProfileModalOpen(true);
  };
  const sheetId = currentUser.google_spreadsheet_id;

  return (
    <div className={styles.page}>
      <div className={styles.bar}>
        <Segmented label="Pengaturan" value={settingsSubTab} onChange={switchTab} options={[
          { value: "rekening", label: `Rekening (${customAccounts.length})`, icon: <CreditCard size={15} aria-hidden="true" /> },
          { value: "kantong", label: `Kantong (${pocketsCount})`, icon: <Layers size={15} aria-hidden="true" /> },
          { value: "kategori", label: `Kategori (${categories.length})`, icon: <Tag size={15} aria-hidden="true" /> },
          { value: "profil", label: "Profil", icon: <User size={15} aria-hidden="true" /> },
        ]} />
        {settingsSubTab === "rekening" && (
          <div className={styles.actions}>
            <Button onClick={() => setIsTransferModalOpen(true)}>
              <ArrowLeftRight size={16} aria-hidden="true" /> Transfer
            </Button>
            <Button variant="primary" onClick={() => setIsAddAccountModalOpen(true)}>
              <Plus size={16} aria-hidden="true" /> Tambah rekening
            </Button>
          </div>
        )}
      </div>

      {settingsSubTab === "rekening" && (
        <Panel title="Rekening dan dompet" hint="Bank, dompet digital, dan uang tunai yang kamu catat.">
          <AccountGrid summary={summary} customAccounts={customAccounts} formatRupiah={formatRupiah} loading={loading}
            onAccountDeleted={fetchData} onArchiveChanged={fetchData} onReconciled={fetchData}
            onEditAccount={(account) => setAccountToEdit(account)} />
        </Panel>
      )}

      {settingsSubTab === "kantong" && (
        <PocketBoard cycleStart={summary.start_date} cycleEnd={summary.end_date} accounts={activeAccounts}
          categories={categories} formatRupiah={formatRupiah} refreshSignal={pocketsRefreshSignal} onToast={showToast}
          onDataLoaded={setPocketsData} onCategoriesChanged={fetchData} />
      )}

      {settingsSubTab === "kategori" && (
        <Panel title="Kategori" hint="Kategori pengeluaran bisa ditautkan ke kantong dari layar Anggaran.">
          <CategoryGrid categories={categories} summaryCategories={summary.categories}
            incomeSummaryCategories={summary.income_categories} formatRupiah={formatRupiah} loading={loading}
            onCategoriesUpdated={fetchData} transactions={transactions} />
        </Panel>
      )}

      {settingsSubTab === "profil" && (
        <>
          <Panel title="Profil" order={0}>
            <div className={styles.identity}>
              <span className={styles.avatar} aria-hidden="true">{currentUser.full_name.charAt(0).toUpperCase()}</span>
              <div className={styles.who}>
                <h3>{currentUser.full_name}</h3>
                <p>@{currentUser.username} · {currentUser.email || "Email belum diisi"}</p>
                <span className={styles.tag} data-on={Boolean(currentUser.telegram_chat_id)}>
                  {currentUser.telegram_chat_id ? "Telegram terhubung" : "Telegram belum terhubung"}
                </span>
              </div>
              <Button variant="primary" onClick={() => openProfile("profile")}>Ubah profil</Button>
            </div>
          </Panel>

          <Panel title="Struk otomatis" order={1}>
            <ReceiptRadarSettings key={currentUser.id} telegramLink={currentUser.telegram_chat_id}
              onConnectTelegram={() => openProfile("telegram")} />
          </Panel>

          <Panel title="Google Sheets" order={2}
            action={<span className={styles.tag} data-on={Boolean(sheetId)}>{sheetId ? "Terhubung" : "Belum terhubung"}</span>}>
            <div className={styles.row}>
              <p className={styles.rowText}>
                <strong>Laporan ke spreadsheet</strong>
                {sheetId ? `ID ${sheetId}` : "Kirim laporan siklus dan transaksinya ke spreadsheet pribadimu."}
              </p>
              <div className={styles.actions}>
                {sheetId && (
                  <>
                    <Button onClick={handleSyncSheets} disabled={isSyncingSheets}>
                      <RefreshCw size={15} aria-hidden="true" /> {isSyncingSheets ? "Menyinkronkan…" : "Sinkronkan"}
                    </Button>
                    <LinkButton href={`https://docs.google.com/spreadsheets/d/${sheetId}`} target="_blank" rel="noopener noreferrer">
                      Buka <ExternalLink size={14} aria-hidden="true" />
                    </LinkButton>
                  </>
                )}
                <Button variant={sheetId ? "soft" : "primary"} onClick={() => openProfile("sheets")}>
                  {sheetId ? "Atur" : "Tautkan"}
                </Button>
              </div>
            </div>
            <div className={styles.share}>
              <p>Bagikan spreadsheet ke email ini sebagai Editor:</p>
              <div className={styles.email}>
                <code>{serviceEmail}</code>
                <Button size="sm" onClick={handleCopySettingsEmail}>
                  {copiedSettingsEmail ? <><Check size={14} aria-hidden="true" /> Tersalin</> : <><Copy size={14} aria-hidden="true" /> Salin</>}
                </Button>
              </div>
              <p>Di Google Sheets, pilih Bagikan, tambahkan email di atas sebagai Editor, lalu tempel link sheet di Atur.</p>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}

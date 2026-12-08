"use client";

import React from "react";
import {
  Plus,
  RefreshCw,
  CreditCard,
  Layers,
  Tag,
  User,
  ArrowLeftRight,
  FileSpreadsheet,
  ExternalLink,
  Copy,
  Check,
} from "@/components/icons";
import { ReceiptRadarSettings } from "@/components/ReceiptRadarSettings";
import { AccountGrid } from "@/components/AccountGrid";
import { CategoryGrid } from "@/components/CategoryGrid";
import { AccountPockets } from "@/components/AccountPockets";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { Dashboard } from "./useFinanceDashboard";
import { Button, SegmentedControl } from "@/components/ui/controls";

const SETTINGS_TAB_HASH = {
  rekening: "#/settings",
  kantong: "#/pockets",
  kategori: "#/categories",
  profil: "#/profile",
} as const;

export function SettingsView({ dash }: { dash: Dashboard }) {
  const {
    setActiveNav,
    settingsSubTab,
    setSettingsSubTab,
    setProfileModalTab,
    isSyncingSheets,
    copiedSettingsEmail,
    setIsTransferModalOpen,
    setIsAddAccountModalOpen,
    setAccountToEdit,
    showToast,
    handleSyncSheets,
    handleCopySettingsEmail,
    customAccounts,
    activeAccounts,
    loading,
    categories,
    transactions,
    summary,
    currentUser,
    setIsAuthModalOpen,
    setIsProfileModalOpen,
    pocketsRefreshSignal,
    setPocketsData,
    pocketsCount,
    fetchData,
    formatRupiah,
  } = dash;
  // The dashboard renders this view only for a signed-in user.
  if (!currentUser) return null;

  return (
    <>
        <div className="space-y-6 animate-fadeIn">
          <div className="fold-subnav flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl
              label="Pengaturan"
              className="ui-segmented--grid"
              value={settingsSubTab}
              onChange={(tab) => {
                setSettingsSubTab(tab);
                window.location.hash = SETTINGS_TAB_HASH[tab];
              }}
              tabs={{ tabId: (tab) => `settings-tab-${tab}`, panelId: () => "settings-tab-content" }}
              options={[
                { value: "rekening", label: "Rekening", icon: <CreditCard />, count: customAccounts.length || summary.accounts?.length || 0 },
                { value: "kantong", label: "Kantong", icon: <Layers />, count: pocketsCount },
                { value: "kategori", label: "Kategori", icon: <Tag />, count: categories.length },
                { value: "profil", label: "Profil", icon: <User /> },
              ]}
            />

            {settingsSubTab === "rekening" && (
              <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
                <Button variant="secondary"
                  onClick={() => setIsTransferModalOpen(true)}
                >
                  <ArrowLeftRight size={16} aria-hidden="true" />
                  <span>Transfer antar rekening</span>
                </Button>
                <Button variant="primary"
                  onClick={() => setIsAddAccountModalOpen(true)}
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>Tambah rekening</span>
                </Button>
              </div>
            )}

          </div>

          <div key={settingsSubTab} className="animate-fadeIn" role="tabpanel" id="settings-tab-content" aria-labelledby={`settings-tab-${settingsSubTab}`} tabIndex={0}>
          {settingsSubTab === "rekening" && (
            <div className="space-y-4 animate-fadeIn">
              <div>
                <h2 className="ai7-type-section text-luma-ivory tracking-tight">
                  Rekening &amp; dompet
                </h2>
                <p className="text-xs text-luma-smoke mt-0.5">
                  Daftar rekening bank fisik, dompet digital, dan pos simpanan kas aktif.
                </p>
              </div>
              <AccountGrid
                summary={summary}
                customAccounts={customAccounts}
                formatRupiah={formatRupiah}
                loading={loading}
                onAccountDeleted={fetchData}
                onArchiveChanged={fetchData}
                onReconciled={fetchData}
                onEditAccount={(acc) => setAccountToEdit(acc)}
              />
            </div>
          )}

          {settingsSubTab === "kantong" && (
            <div className="space-y-4 animate-fadeIn">
              <AccountPockets
                cycleStart={summary.start_date}
                cycleEnd={summary.end_date}
                accounts={activeAccounts}
                formatRupiah={formatRupiah}
                refreshSignal={pocketsRefreshSignal}
                onToast={showToast}
                onDataLoaded={setPocketsData}
              />
            </div>
          )}

          {settingsSubTab === "kategori" && (
            <div className="animate-fadeIn">
              <CategoryGrid
                categories={categories}
                summaryCategories={summary.categories}
                incomeSummaryCategories={summary.income_categories}
                formatRupiah={formatRupiah}
                loading={loading}
                onCategoriesUpdated={fetchData}
                transactions={transactions}
              />
            </div>
          )}

          {settingsSubTab === "profil" && (
            <div className="space-y-6 animate-fadeIn">
              <div className="luma-glass !rounded-3xl p-6 sm:p-7 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-luma-smokeline">
                  <div className="min-w-0 flex-1 flex items-center gap-4">
                    <div className="w-14 h-14 rounded-full bg-luma-sage/15 border border-luma-sage/30 text-luma-sage font-semibold text-xl flex items-center justify-center shrink-0">
                      {currentUser ? currentUser.full_name.charAt(0).toUpperCase() : <User className="w-4 h-4" aria-hidden="true" />}
                    </div>
                    <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      <h2 className="tf-profile-identity ai7-type-section text-luma-ivory tracking-tight">
                        {currentUser?.full_name || "Pengguna tamu"}
                      </h2>
                      <p className="text-xs text-luma-smoke font-sans mt-0.5">
                        {currentUser ? `@${currentUser.username} • ${currentUser.email || "Email belum disetel"}` : "Mode tamu (sesi lokal)"}
                      </p>
                      <div className="flex items-center gap-2 mt-2 flex-wrap">
                        {!currentUser && <span className="ui-badge ui-badge--neutral">Tamu</span>}
                        {currentUser?.telegram_chat_id ? (
                          <span className="ui-badge ui-badge--neutral">
                            Telegram terhubung ({currentUser.telegram_chat_id})
                          </span>
                        ) : currentUser ? (
                          <span className="ui-badge ui-badge--neutral">
                            Telegram belum terhubung
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-auto">
                    {currentUser ? (
                      <Button variant="primary"
                        onClick={() => {
                          setProfileModalTab("profile");
                          setIsProfileModalOpen(true);
                        }} className="text-xs"
                      >
                        Ubah profil dan Telegram
                      </Button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setIsAuthModalOpen(true)}
                        className="luma-touch min-h-[44px] px-4 py-2 rounded-full bg-luma-ivory hover:brightness-95 text-luma-charcoal text-xs font-semibold transition cursor-pointer"
                      >
                        Masuk / daftar
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="ai7-type-card text-luma-ivory tracking-tight">
                    Preferensi antarmuka
                  </h3>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl luma-inset">
                    <div>
                      <div className="text-xs font-semibold text-luma-ivory">Tema tampilan</div>
                      <div className="text-xs text-luma-smoke mt-0.5">
                        Pilih tampilan gelap, terang, atau ikuti tema perangkat.
                      </div>
                    </div>
                    <div className="shrink-0">
                      <ThemeToggle />
                    </div>
                  </div>
                </div>

                <ReceiptRadarSettings
                  key={currentUser.id}
                  telegramLink={currentUser.telegram_chat_id}
                  onConnectTelegram={() => {
                    setProfileModalTab("telegram");
                    setIsProfileModalOpen(true);
                  }}
                />

                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="ai7-type-card text-luma-ivory tracking-tight">
                      Integrasi Google Sheets
                    </h3>
                    {currentUser?.google_spreadsheet_id ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-luma-sage font-medium px-2.5 py-0.5 rounded-full bg-luma-sage/10 border border-luma-sage/25">
                        <span className="w-1.5 h-1.5 rounded-full bg-luma-sage"></span>
                        Terhubung
                      </span>
                    ) : (
                      <span className="ui-badge ui-badge--neutral">
                        Belum terhubung
                      </span>
                    )}
                  </div>

                  <div className="p-4 sm:p-5 rounded-2xl luma-inset space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
      <FileSpreadsheet className="w-5 h-5 shrink-0 text-luma-secondary" aria-hidden="true" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-luma-ivory">Google Sheets Rapor Keuangan</div>
                          <div className="text-xs text-luma-smoke mt-0.5 truncate">
                            {currentUser?.google_spreadsheet_id
                              ? `ID: ${currentUser.google_spreadsheet_id}`
                              : "Kirim laporan siklus dan transaksinya ke spreadsheet pribadi."}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {currentUser?.google_spreadsheet_id && (
                          <>
                            <Button variant="secondary"
                              onClick={handleSyncSheets}
                              disabled={isSyncingSheets} className="text-xs"
                            >
                              <RefreshCw className={`w-3.5 h-3.5 text-luma-sage ${isSyncingSheets ? "animate-spin" : ""}`} />
                              <span>{isSyncingSheets ? "Menyinkronkan…" : "Sinkronkan sekarang"}</span>
                            </Button>
                            <a
                              href={`https://docs.google.com/spreadsheets/d/${currentUser.google_spreadsheet_id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="luma-touch min-h-[38px] px-3.5 py-1.5 rounded-full bg-luma-sage/15 hover:bg-luma-sage/25 text-luma-sage border border-luma-sage/30 text-xs font-semibold transition inline-flex items-center gap-1.5"
                            >
                              <span>Buka spreadsheet</span>
                              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                            </a>
                          </>
                        )}
                        <Button variant="secondary"
                          onClick={() => {
                            if (currentUser) {
                              setProfileModalTab("sheets");
                              setIsProfileModalOpen(true);
                            } else {
                              setIsAuthModalOpen(true);
                            }
                          }} className="text-xs"
                        >
                          {currentUser?.google_spreadsheet_id ? "Atur spreadsheet" : "Tautkan Google Sheets"}
                        </Button>
                      </div>
                    </div>

                    <div className="rounded-xl luma-inset p-3 sm:p-3.5 space-y-2">
                      <p className="text-xs text-luma-smoke">
                        Bagikan akses <span className="text-luma-ivory font-medium">Editor</span> pada spreadsheet-mu ke:
                      </p>
                      <div className="flex items-center justify-between gap-2 rounded-lg luma-readout px-3 py-1.5">
                        <code className="text-xs font-mono text-luma-sage select-all break-all">
                          tillfold@tillfold.iam.gserviceaccount.com
                        </code>
                        <Button
                          variant="secondary"
                          onClick={handleCopySettingsEmail}
                          className="shrink-0"
                          title="Salin email Tillfold"
                        >
                          {copiedSettingsEmail ? (
                            <>
                              <Check className="h-3 w-3 text-luma-sage" />
                              <span className="text-luma-sage font-medium">Tersalin</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3 text-luma-smoke" />
                              <span>Salin</span>
                            </>
                          )}
                        </Button>
                      </div>
                      <p className="text-xs text-luma-smoke">
                        Di Google Sheets, klik <span className="text-luma-ivory font-medium">Bagikan</span>, tambahkan email di atas sebagai <span className="text-luma-ivory font-medium">Editor</span>, lalu simpan link sheet-mu di pengaturan.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          </div>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 sm:p-5 rounded-2xl border border-luma-smokeline bg-luma-surface/60 backdrop-blur-xs">
            <div className="text-sm text-luma-smoke">
              Ingin melihat seluruh mutasi dan riwayat transaksi kas?
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveNav("Transaksi");
                window.location.hash = "#/transactions";
              }}
              className="luma-text-action"
            >
              Buka transaksi
            </button>
          </div>
        </div>
    </>
  );
}

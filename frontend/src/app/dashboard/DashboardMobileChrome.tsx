"use client";

import React from "react";
import {
  Plus,
  RefreshCw,
  ArrowDownLeft,
  User,
  BarChart2,
  LayoutDashboard,
  ArrowLeftRight,
  Menu,
  X,
  FileSpreadsheet,
  ExternalLink,
  Target,
  Receipt,
  Settings,
  WalletCards,
} from "@/components/icons";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/controls";
import type { Dashboard } from "./useFinanceDashboard";

export function DashboardMobileChrome({ dash }: { dash: Dashboard }) {
  const {
    activeNav,
    setSettingsSubTab,
    setProfileModalTab,
    isSyncingSheets,
    setIsModalOpen,
    setIsPaycheckModalOpen,
    setIsTransferModalOpen,
    handleSyncSheets,
    isMobileDrawerOpen,
    setIsMobileDrawerOpen,
    loading,
    navigateView,
    currentUser,
    setIsAuthModalOpen,
    setIsProfileModalOpen,
    fetchData,
  } = dash;

  return (
    <>
      <header className="luma-mobile-header md:hidden sticky top-0 z-30 w-full bg-luma-charcoal border-b border-luma-smokeline/60 px-3.5 py-2.5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <img src="/tillfold.svg" width={28} height={28} alt="" className="shrink-0" />
          <div className="min-w-0">
            <div className="font-semibold text-sm tracking-tight text-luma-ivory leading-none truncate">
              Tillfold
            </div>
            <div className="text-xs text-luma-smoke mt-1 truncate">
              {activeNav}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={fetchData}
            title="Refresh data"
            aria-label="Refresh data"
            className="hidden luma-touch min-w-[44px] items-center justify-center text-luma-smoke hover:text-luma-ivory bg-white/[0.05] border border-luma-smokeline rounded-full transition active:scale-95 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-luma-secondary" : ""}`} />
          </button>
          <ThemeToggle size="sm" />
          <button
            onClick={() => setIsPaycheckModalOpen(true)}
            title="Gajian masuk"
            className="hidden luma-touch px-3 py-1.5 bg-luma-sage/15 text-luma-sage border border-luma-sage/30 font-semibold text-xs rounded-full transition active:scale-95 items-center gap-1 cursor-pointer"
          >
            <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" />
            <span className="whitespace-nowrap">Gajian</span>
          </button>
          <button
            onClick={() => {
              if (currentUser) {
                setProfileModalTab("profile");
                setIsProfileModalOpen(true);
              } else {
                setIsAuthModalOpen(true);
              }
            }}
            title={currentUser ? currentUser.full_name : "Masuk"}
            aria-label={currentUser ? currentUser.full_name : "Masuk atau kelola akun"}
            className="luma-touch min-w-[44px] inline-flex items-center justify-center rounded-full bg-luma-sage/15 border border-luma-sage/30 text-luma-sage font-semibold text-xs shrink-0 cursor-pointer"
          >
            {currentUser ? currentUser.full_name.charAt(0).toUpperCase() : <User className="w-4 h-4" aria-hidden="true" />}
          </button>
          <button
            onClick={() => setIsMobileDrawerOpen(true)}
            title="Buka menu"
            aria-label="Buka menu navigasi"
            className="luma-touch min-w-[44px] inline-flex items-center justify-center text-luma-smoke hover:text-luma-ivory bg-white/[0.05] border border-luma-smokeline rounded-full transition active:scale-95 cursor-pointer"
          >
            <Menu className="w-4 h-4" />
          </button>
        </div>
      </header>

      {isMobileDrawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fold-mobile-drawer-scrim fixed inset-0 bg-black/80"
            onClick={() => setIsMobileDrawerOpen(false)}
          />

          <div className="fold-mobile-drawer relative w-[280px] max-w-[85vw] bg-luma-charcoal border-r border-luma-smokeline/60 p-5 flex flex-col justify-between h-full z-10 overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-luma-smokeline">
                <div className="flex items-center gap-2.5">
                  <img src="/tillfold.svg" width={28} height={28} alt="" />
                  <div>
                    <div className="font-semibold text-base tracking-tight text-luma-ivory leading-none">
                      Tillfold
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <ThemeToggle size="sm" />
                  <button
                    onClick={() => setIsMobileDrawerOpen(false)}
                    aria-label="Tutup menu navigasi"
                    className="luma-touch min-w-[44px] inline-flex items-center justify-center rounded-full text-luma-smoke hover:text-luma-ivory hover:bg-white/[0.06] transition cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <nav className="flex flex-col space-y-1" aria-label="Navigasi utama">
                {[
                  { name: "Ringkasan", icon: LayoutDashboard },
                  { name: "Transaksi", icon: Receipt },
                  { name: "Anggaran", icon: WalletCards },
                  { name: "Rencana", icon: Target },
                  { name: "Laporan", icon: BarChart2 },
                ].map((item) => {
                  const isActive = activeNav === item.name;
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.name}
                      onClick={() => {
                        navigateView(item.name);
                        setIsMobileDrawerOpen(false);
                      }}
                      aria-current={isActive ? "page" : undefined}
                      className={`luma-touch min-h-[44px] flex items-center gap-3 w-full px-4 py-2.5 rounded-full text-xs sm:text-sm transition-all text-left whitespace-nowrap select-none outline-none focus:outline-none focus-visible:outline-none focus:ring-0 ${
                        isActive
                          ? "text-luma-ivory bg-white/[0.08] border border-luma-smokeline font-semibold"
                          : "text-luma-smoke hover:text-luma-ivory border border-transparent hover:border-white/[0.06] hover:bg-white/[0.04] font-medium"
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-luma-secondary" : "text-luma-smoke"}`} />
                      <span className="truncate whitespace-nowrap">{item.name}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="mt-4 pt-3 border-t border-white/[0.08]">
                <nav aria-label="Navigasi sekunder">
                  <button
                    onClick={() => {
                      navigateView("Pengaturan");
                      setSettingsSubTab("rekening");
                      setIsMobileDrawerOpen(false);
                    }}
                    aria-current={activeNav === "Pengaturan" ? "page" : undefined}
                    className={`luma-touch min-h-[44px] flex items-center gap-3 w-full px-4 py-2.5 rounded-full text-xs sm:text-sm transition-all text-left whitespace-nowrap select-none outline-none focus:outline-none focus-visible:outline-none focus:ring-0 ${
                      activeNav === "Pengaturan"
                        ? "text-luma-ivory bg-white/[0.08] border border-white/[0.1] font-semibold"
                        : "text-luma-smoke hover:text-luma-ivory border border-transparent hover:border-white/[0.06] hover:bg-white/[0.04] font-medium"
                    }`}
                  >
                    <Settings className={`w-4 h-4 shrink-0 ${activeNav === "Pengaturan" ? "text-luma-secondary" : "text-luma-smoke"}`} />
                    <span className="truncate whitespace-nowrap">Pengaturan</span>
                  </button>
                </nav>
              </div>

              {currentUser && <div className="mt-6 pt-4 border-t border-luma-smokeline space-y-2">
                <span className="text-xs font-semibold text-luma-smoke block mb-1">
                  Aksi cepat
                </span>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setIsMobileDrawerOpen(false);
                    setIsTransferModalOpen(true);
                  }}
                  className="w-full !justify-start"
                >
                  <ArrowLeftRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Transfer antar rekening</span>
                </Button>
                {currentUser && (
                  currentUser.google_spreadsheet_id ? (
                    <div className="space-y-1.5 pt-1">
                      <button
                        type="button"
                        onClick={handleSyncSheets}
                        disabled={isSyncingSheets}
                        className="luma-touch w-full flex items-center justify-between px-3.5 py-2 text-xs font-medium rounded-full bg-white/[0.05] border border-luma-smokeline text-luma-ivory hover:bg-white/[0.08] transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                        title="Sinkronisasi data ke Google Sheets"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <RefreshCw className={`w-4 h-4 shrink-0 text-luma-sage ${isSyncingSheets ? "animate-spin" : ""}`} />
                          <span className="truncate">{isSyncingSheets ? "Menyinkronkan…" : "Sinkronkan Google Sheets"}</span>
                        </div>
                        <span className="text-xs font-mono text-luma-smoke">POST</span>
                      </button>
                      <a
                        href={`https://docs.google.com/spreadsheets/d/${currentUser.google_spreadsheet_id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="luma-touch w-full flex items-center justify-between px-3.5 py-2 text-xs font-medium rounded-full bg-luma-sage/10 border border-luma-sage/30 text-luma-sage hover:bg-luma-sage/20 transition"
                        title="Buka Google Sheets di tab baru"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileSpreadsheet className="w-4 h-4 shrink-0" />
                          <span className="font-semibold truncate">Buka spreadsheet</span>
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-70" />
                      </a>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileModalTab("sheets");
                        setIsProfileModalOpen(true);
                      }}
                      className="luma-touch w-full flex items-center justify-between px-3.5 py-2 text-xs font-medium rounded-full bg-white/[0.03] border border-dashed border-luma-smokeline text-luma-smoke hover:text-luma-ivory hover:border-luma-sage/40 hover:bg-luma-sage/5 transition cursor-pointer"
                      title="Tautkan spreadsheet Google Sheets-mu"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileSpreadsheet className="w-4 h-4 shrink-0 text-luma-smoke" />
                        <span className="truncate">Tautkan Google Sheets</span>
                      </div>
                      <span className="ui-badge ui-badge--neutral shrink-0">Belum diatur</span>
                    </button>
                  )
                )}
              </div>}
            </div>

            <div className="pt-4 border-t border-luma-smokeline text-xs mt-6">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-luma-sage/15 border border-luma-sage/30 text-luma-sage font-semibold text-xs flex items-center justify-center shrink-0">
                  {currentUser ? currentUser.full_name.charAt(0).toUpperCase() : <User className="w-4 h-4" aria-hidden="true" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-luma-ivory font-semibold truncate">{currentUser?.full_name || "Tamu"}</p>
                  <p className="text-xs text-luma-smoke font-sans truncate">
                    {currentUser?.telegram_chat_id ? `Telegram ID: ${currentUser.telegram_chat_id}` : "Mode tamu"}
                  </p>
                </div>
                {currentUser ? (
                  <span className="inline-flex items-center gap-1.5 text-xs text-luma-sage font-medium px-2 py-0.5 rounded-full bg-luma-sage/10 border border-luma-sage/25 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-luma-sage"></span>
                    Aktif
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs text-luma-smoke font-medium px-2 py-0.5 rounded-full bg-white/[0.04] border border-luma-smokeline shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-luma-smoke"></span>
                    Tamu
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {currentUser && <button
        onClick={() => setIsModalOpen(true)}
        className="md:hidden fixed bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] right-4 z-40 w-12 h-12 rounded-full bg-luma-ivory text-luma-charcoal flex items-center justify-center font-bold transition border border-white/20 cursor-pointer"
        title="Catat transaksi baru"
        aria-label="Catat transaksi baru"
      >
        <Plus className="w-6 h-6" />
      </button>}

      <nav className="luma-bottom-nav md:hidden fixed bottom-0 left-0 right-0 z-40 border-t px-1.5 py-1.5 flex items-center justify-around safe-bottom" aria-label="Navigasi utama">
        {[
          { name: "Ringkasan", icon: LayoutDashboard },
          { name: "Transaksi", icon: Receipt },
          { name: "Anggaran", icon: WalletCards },
          { name: "Rencana", icon: Target },
          { name: "Laporan", icon: BarChart2 },
        ].map((item) => {
          const isActive = activeNav === item.name;
          const Icon = item.icon;
          return (
            <button
              key={item.name}
              onClick={() => navigateView(item.name)}
              aria-current={isActive ? "page" : undefined}
              className={`luma-touch flex flex-col items-center justify-center py-1 px-1.5 rounded-2xl transition min-w-[52px] min-h-[44px] select-none ${
                isActive
                  ? "text-luma-transfer font-semibold"
                  : "text-luma-smoke hover:text-luma-ivory"
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className="text-xs mt-1 leading-tight tracking-tight">{item.name}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}

"use client";

import React from "react";
import {
  Plus,
  Search,
  Download,
  RefreshCw,
  ChevronDown,
  ArrowDownLeft,
  FileSpreadsheet,
  ExternalLink,
} from "@/components/icons";
import { PeriodSelector } from "@/components/PeriodSelector";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/controls";
import type { Dashboard } from "./useFinanceDashboard";

export function DashboardTopbar({ dash }: { dash: Dashboard }) {
  const {
    activeNav,
    setProfileModalTab,
    isSyncingSheets,
    setIsModalOpen,
    setIsGlobalSearchOpen,
    globalSearchQuery,
    setGlobalSearchQuery,
    setIsPaycheckModalOpen,
    handleSyncSheets,
    isUtilitiesMenuOpen,
    setIsUtilitiesMenuOpen,
    utilitiesMenuRef,
    loading,
    setIsBackupModalOpen,
    selectedPeriod,
    setSelectedPeriod,
    currentUser,
    setIsAuthModalOpen,
    setIsProfileModalOpen,
    fetchData,
  } = dash;

  return (
    <>
      <header className="luma-topbar sticky top-0 z-20 bg-luma-charcoal border-b border-luma-smokeline/60 py-2.5 px-4 sm:px-6 lg:px-8">
        <div className="luma-topbar-inner max-w-7xl 2xl:max-w-[1600px] mx-auto w-full flex flex-row items-center justify-between gap-3 sm:gap-4">
          <span className="fold-topbar-title" aria-hidden="true">{activeNav}</span>
          <div className="luma-period-controls flex items-center gap-2 sm:gap-2.5 min-w-0">
            {currentUser ? <PeriodSelector
              key={currentUser.id}
              currentPeriod={selectedPeriod}
              onSelectPeriod={(p) => setSelectedPeriod(p)}
            /> : <span className="text-xs text-luma-smoke">Keuangan pribadi</span>}
            <div className="hidden md:flex items-center">
              <ThemeToggle />
            </div>
          </div>

          <div className="luma-toolbar flex items-center gap-1.5 sm:gap-2.5 shrink-0">

            {currentUser && <form role="search" aria-label="Pencarian Tillfold"
              className="fold-search-form inline-flex min-w-11 items-center rounded-full lg:w-[clamp(10rem,22vw,18rem)]"
              onSubmit={(event) => {
                event.preventDefault();
                setIsUtilitiesMenuOpen(false);
                setIsGlobalSearchOpen(true);
              }}>
              <input type="search" aria-label="Cari di Tillfold" placeholder="Cari di Tillfold" autoComplete="off" maxLength={120}
                value={globalSearchQuery} onChange={(event) => setGlobalSearchQuery(event.target.value)}
                className="hidden w-full min-w-0 flex-1 ps-3.5 pe-1 text-sm text-luma-ivory placeholder:text-luma-smoke lg:block" />
              <button type="submit" aria-label="Buka pencarian" aria-haspopup="dialog" title="Cari (Ctrl+K atau ⌘K)"
                className="flex h-11 w-11 shrink-0 items-center justify-center">
                <Search className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>}
            {currentUser && <div className="relative" ref={utilitiesMenuRef}>
              <button
                type="button"
                onClick={() => setIsUtilitiesMenuOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={isUtilitiesMenuOpen}
                aria-label="Utilitas"
                className="luma-touch py-2 px-3 sm:px-3.5 text-xs font-semibold border border-luma-smokeline bg-luma-coal text-luma-ivory hover:bg-luma-coal transition-colors inline-flex items-center gap-1.5 sm:gap-2 shrink-0 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-luma-smoke shrink-0" />
                <span className="font-semibold hidden sm:inline">Utilitas</span>
                <ChevronDown className={`w-3.5 h-3.5 text-luma-smoke shrink-0 transition-transform duration-200 ${isUtilitiesMenuOpen ? "rotate-180 text-luma-secondary" : ""}`} />
              </button>

              {isUtilitiesMenuOpen && (
                <div role="menu" className="absolute right-0 mt-2 w-60 p-2 border border-luma-smokeline shadow-luma-glass z-50 text-xs space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      fetchData();
                      setIsUtilitiesMenuOpen(false);
                    }}
                    role="menuitem"
                    className="luma-touch w-full flex items-center gap-2.5 px-3 py-2 rounded-2xl text-luma-ivory hover:bg-white/[0.06] transition text-left cursor-pointer"
                  >
                    <RefreshCw className={`w-4 h-4 shrink-0 ${loading ? "animate-spin text-luma-secondary" : "text-luma-smoke"}`} />
                    <div className="text-left">
                      <div className="font-semibold text-xs text-luma-ivory">
                        Refresh data
                      </div>
                      <div className="text-xs text-luma-smoke">Saldo & transaksi terkini</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPaycheckModalOpen(true);
                      setIsUtilitiesMenuOpen(false);
                    }}
                    role="menuitem"
                    className="luma-touch w-full flex items-center gap-2.5 px-3 py-2 rounded-2xl text-luma-ivory hover:bg-white/[0.06] transition text-left cursor-pointer"
                  >
                    <ArrowDownLeft className="w-4 h-4 shrink-0" />
                    <div className="text-left">
                      <div className="font-semibold text-xs">
                        Catat gaji
                      </div>
                      <div className="text-xs text-luma-smoke">Catat pemasukan gaji</div>
                    </div>
                  </button>

                  {currentUser && <button type="button" role="menuitem" onClick={() => {
                    setIsBackupModalOpen(true);
                    setIsUtilitiesMenuOpen(false);
                  }} className="luma-touch w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-luma-ivory hover:bg-white/[0.06] cursor-pointer">
                    <Download className="h-4 w-4 shrink-0" />
                    <span className="text-xs font-semibold">Backup &amp; restore</span>
                  </button>}

                  {currentUser && (
                    currentUser.google_spreadsheet_id ? (
                      <>
                        <button
                          type="button"
                          role="menuitem"
                          disabled={isSyncingSheets}
                          onClick={() => {
                            setIsUtilitiesMenuOpen(false);
                            handleSyncSheets();
                          }}
                          className="luma-touch w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-luma-ivory hover:bg-white/[0.06] cursor-pointer disabled:opacity-50 border-t border-luma-smokeline"
                        >
                          <RefreshCw className={`h-4 w-4 shrink-0 text-luma-sage ${isSyncingSheets ? "animate-spin" : ""}`} />
                          <div className="text-left min-w-0">
                            <div className="font-semibold text-xs text-luma-ivory">
                              {isSyncingSheets ? "Menyinkronkan…" : "Sinkronkan Google Sheets"}
                            </div>
                            <div className="text-xs text-luma-smoke">Kirim laporan siklus aktif</div>
                          </div>
                        </button>
                        <a
                          href={`https://docs.google.com/spreadsheets/d/${currentUser.google_spreadsheet_id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setIsUtilitiesMenuOpen(false)}
                          role="menuitem"
                          className="luma-touch flex items-center gap-2.5 px-3 py-2 rounded-2xl text-luma-sage hover:bg-luma-sage/10 transition"
                        >
                          <FileSpreadsheet className="w-4 h-4 shrink-0" />
                          <div className="text-left min-w-0">
                            <div className="font-semibold text-xs flex items-center gap-1">
                              Buka Spreadsheet
                              <ExternalLink className="w-3 h-3 opacity-70" />
                            </div>
                            <div className="text-xs text-luma-smoke">Lihat laporan di Google Sheets</div>
                          </div>
                        </a>
                      </>
                    ) : (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsUtilitiesMenuOpen(false);
                          setProfileModalTab("sheets");
                          setIsProfileModalOpen(true);
                        }}
                        className="luma-touch w-full flex items-center gap-2.5 px-3 py-2 rounded-2xl text-luma-smoke hover:text-luma-ivory hover:bg-white/[0.04] transition border-t border-luma-smokeline cursor-pointer"
                      >
                        <FileSpreadsheet className="w-4 h-4 shrink-0 text-luma-smoke" />
                        <div className="text-left min-w-0">
                          <div className="font-semibold text-xs text-luma-ivory">Tautkan Google Sheets</div>
                          <div className="text-xs text-luma-smoke">Hubungkan spreadsheet pribadi</div>
                        </div>
                      </button>
                    )
                  )}
                </div>
              )}
            </div>}

            <Button
              variant={activeNav === "Transaksi" || !currentUser ? "primary" : "secondary"}
              onClick={() => currentUser ? setIsModalOpen(true) : setIsAuthModalOpen(true)}
              className="shrink-0 whitespace-nowrap"
            >
              {currentUser && <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />}
              <span>{currentUser ? "Catat transaksi" : "Masuk"}</span>
            </Button>
          </div>
        </div>
      </header>
    </>
  );
}

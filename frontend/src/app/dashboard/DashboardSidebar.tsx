"use client";

import React from "react";
import {
  User,
  BarChart2,
  LayoutDashboard,
  Target,
  Receipt,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  WalletCards,
} from "@/components/icons";
import type { Dashboard } from "./useFinanceDashboard";

export function DashboardSidebar({ dash }: { dash: Dashboard }) {
  const {
    activeNav,
    setProfileModalTab,
    sidebarCollapsed,
    sidebarMotion,
    toggleSidebar,
    navigateView,
    currentUser,
    setIsAuthModalOpen,
    setIsProfileModalOpen,
  } = dash;

  return (
    <>
      <aside id="desktop-sidebar" aria-label="Sidebar" data-collapsed={sidebarCollapsed} data-motion={sidebarMotion} className="luma-sidebar hidden md:flex shrink-0 bg-luma-charcoal p-5 flex-col justify-between overflow-x-hidden overflow-y-auto">
        <div>
          <div className="luma-sidebar-heading flex items-center justify-between gap-1">
            <div className="luma-sidebar-copy">
              <div className="flex items-center gap-2 font-semibold text-base tracking-tight text-luma-ivory leading-none whitespace-nowrap">
                <img src="/tillfold.svg" width={28} height={28} alt="" />
                Tillfold
              </div>
              <div className="text-xs text-luma-smoke mt-2">
                Catatan keuangan pribadi
              </div>
            </div>
            <button type="button" onClick={toggleSidebar} aria-label={sidebarCollapsed ? "Perluas sidebar" : "Ciutkan sidebar"} title={sidebarCollapsed ? "Perluas sidebar" : "Ciutkan sidebar"} aria-expanded={!sidebarCollapsed} aria-controls="desktop-sidebar" className="luma-sidebar-toggle inline-flex items-center justify-center shrink-0 rounded-lg hover:bg-white/10">
              {sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            </button>
          </div>

          <nav aria-label="Navigasi utama" className="mt-8 flex flex-col space-y-1">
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
                  aria-label={item.name}
                  title={sidebarCollapsed ? item.name : undefined}
                  className={`luma-touch flex items-center gap-3 w-full px-4 py-2.5 rounded-full text-xs sm:text-sm transition-all text-left whitespace-nowrap select-none outline-none focus:outline-none focus-visible:outline-none focus:ring-0 ${
                    isActive
                      ? "text-luma-ivory bg-white/[0.08] border border-luma-smokeline font-semibold"
                      : "text-luma-smoke hover:text-luma-ivory border border-transparent hover:border-white/[0.06] hover:bg-white/[0.04] font-medium"
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-luma-secondary" : "text-luma-smoke"}`} />
                  <span className="luma-sidebar-copy truncate whitespace-nowrap">{item.name}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="mt-8 pt-5 border-t border-luma-smokeline space-y-2">
          <nav aria-label="Navigasi sekunder" className="flex flex-col space-y-1">
            <button
              type="button"
              onClick={() => navigateView("Pengaturan")}
              aria-current={activeNav === "Pengaturan" ? "page" : undefined}
              aria-label="Pengaturan"
              title={sidebarCollapsed ? "Pengaturan" : undefined}
              className={`luma-touch flex items-center gap-3 w-full px-4 py-2.5 rounded-full text-xs sm:text-sm transition-all text-left whitespace-nowrap select-none outline-none focus:outline-none focus-visible:outline-none focus:ring-0 ${
                activeNav === "Pengaturan"
                  ? "text-luma-ivory bg-white/[0.08] border border-luma-smokeline font-semibold"
                  : "text-luma-smoke hover:text-luma-ivory border border-transparent hover:border-white/[0.06] hover:bg-white/[0.04] font-medium"
              }`}
            >
              <Settings className={`w-4 h-4 shrink-0 ${activeNav === "Pengaturan" ? "text-luma-secondary" : "text-luma-smoke"}`} />
              <span className="luma-sidebar-copy truncate whitespace-nowrap">Pengaturan</span>
            </button>
          </nav>

          <button
            type="button"
            aria-label={currentUser ? `Profil ${currentUser.full_name}` : "Masuk atau kelola akun"}
            title={sidebarCollapsed ? (currentUser ? currentUser.full_name : "Masuk") : undefined}
            onClick={() => {
              if (currentUser) {
                setProfileModalTab("profile");
                setIsProfileModalOpen(true);
              } else {
                setIsAuthModalOpen(true);
              }
            }}
            className="luma-touch w-full p-3 rounded-3xl bg-white/[0.05] hover:bg-white/[0.08] border border-luma-smokeline transition text-left cursor-pointer group"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-luma-sage/15 border border-luma-sage/30 text-luma-sage font-semibold text-xs flex items-center justify-center shrink-0">
                {currentUser ? currentUser.full_name.charAt(0).toUpperCase() : <User className="w-4 h-4" aria-hidden="true" />}
              </div>
              <div className="luma-sidebar-copy min-w-0 flex-1">
                <p className="text-luma-ivory font-semibold text-xs truncate group-hover:text-luma-ember transition-colors">
                  {currentUser ? currentUser.full_name : "Masuk"}
                </p>
                <p className="text-xs text-luma-smoke font-sans truncate">
                  {currentUser ? `@${currentUser.username}` : "Mode tamu"}
                </p>
              </div>
            </div>
          </button>
        </div>
      </aside>
    </>
  );
}

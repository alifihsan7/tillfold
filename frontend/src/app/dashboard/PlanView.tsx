"use client";

import { SelectionRail } from "@/components/ui/SelectionRail";
import React from "react";
import {
  Plus,
  Bell,
  Target,
} from "@/components/icons";
import { SubscriptionsView } from "@/components/SubscriptionsView";
import { GoalsView } from "@/components/GoalsView";
import {
  handleTabArrowKeys,
} from "./dashboardModel";
import type { Dashboard } from "./useFinanceDashboard";

export function PlanView({ dash }: { dash: Dashboard }) {
  const {
    planSubTab,
    setPlanSubTab,
    setIsSubModalOpen,
    loading,
    goals,
    setIsAddGoalModalOpen,
    setGoalToEdit,
    setGoalToDelete,
    setSubToEdit,
    subsData,
    currentUser,
    fetchData,
    formatRupiah,
    handleDeleteSubscription,
    handleToggleSubscription,
  } = dash;
  // The dashboard renders this view only for a signed-in user.
  if (!currentUser) return null;

  return (
    <>
        <div className="space-y-6 animate-fadeIn">
          <div className="fold-subnav flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <SelectionRail selection={planSubTab} className="ai7-tab-group inline-flex bg-white/[0.04] border border-luma-smokeline" role="tablist" aria-label="Rencana" onKeyDown={handleTabArrowKeys}>
              <button
                type="button"
                role="tab"
                aria-selected={planSubTab === "target"}
                id="plan-tab-target"
                aria-controls="plan-tab-content"
                tabIndex={planSubTab === "target" ? 0 : -1}
                onClick={() => {
                  setPlanSubTab("target");
                  window.location.hash = "#/plan";
                }}
                className={`luma-touch min-h-[44px] flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                  planSubTab === "target"
                    ? "bg-white/[0.1] text-luma-ivory border border-luma-smokeline shadow-xs"
                    : "text-luma-smoke hover:text-luma-ivory hover:bg-white/[0.04] border border-transparent"
                }`}
              >
                <Target className="w-4 h-4 shrink-0 text-luma-secondary" />
                <span>Target tabungan</span>
                <span className="text-xs font-sans font-medium px-2 py-0.5 rounded-full bg-white/[0.06] text-luma-smoke ml-1">
                  {goals.length}
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={planSubTab === "tagihan"}
                id="plan-tab-tagihan"
                aria-controls="plan-tab-content"
                tabIndex={planSubTab === "tagihan" ? 0 : -1}
                onClick={() => {
                  setPlanSubTab("tagihan");
                  window.location.hash = "#/tagihan";
                }}
                className={`luma-touch min-h-[44px] flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                  planSubTab === "tagihan"
                    ? "bg-white/[0.1] text-luma-ivory border border-luma-smokeline shadow-xs"
                    : "text-luma-smoke hover:text-luma-ivory hover:bg-white/[0.04] border border-transparent"
                }`}
              >
                <Bell className="w-4 h-4 shrink-0 text-luma-secondary" />
                <span>Tagihan</span>
                <span className="text-xs font-sans font-medium px-2 py-0.5 rounded-full bg-white/[0.06] text-luma-smoke ml-1">
                  {subsData.items.length}
                </span>
              </button>
            </SelectionRail>

            <div className="flex items-center gap-2">
              {planSubTab === "target" ? (
                <button
                  type="button"
                  onClick={() => setIsAddGoalModalOpen(true)}
                  className="luma-action-primary cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah target</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsSubModalOpen(true)}
                  className="luma-action-primary cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah tagihan</span>
                </button>
              )}
            </div>
          </div>

          <div key={planSubTab} className="animate-fadeIn" role="tabpanel" id="plan-tab-content" aria-labelledby={`plan-tab-${planSubTab}`} tabIndex={0}>
          {planSubTab === "target" && (
            <GoalsView
              goals={goals}
              formatRupiah={formatRupiah}
              onOpenAddModal={() => setIsAddGoalModalOpen(true)}
              onEdit={(goal) => setGoalToEdit(goal)}
              onDelete={(id) => setGoalToDelete(id)}
              loading={loading}
            />
          )}

          {planSubTab === "tagihan" && (
            <SubscriptionsView
              subsData={subsData}
              formatRupiah={formatRupiah}
              onToggleActive={handleToggleSubscription}
              onDelete={handleDeleteSubscription}
              onEdit={(sub) => setSubToEdit(sub)}
              onPaymentChanged={fetchData}
              loading={loading}
            />
          )}
          </div>
        </div>
    </>
  );
}

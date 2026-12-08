"use client";

import React from "react";
import {
  Plus,
  Bell,
  Target,
} from "@/components/icons";
import { SubscriptionsView } from "@/components/SubscriptionsView";
import { GoalsView } from "@/components/GoalsView";
import type { Dashboard } from "./useFinanceDashboard";
import { Button, SegmentedControl } from "@/components/ui/controls";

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
            <SegmentedControl
              label="Rencana"
              value={planSubTab}
              onChange={(tab) => {
                setPlanSubTab(tab);
                window.location.hash = tab === "target" ? "#/plan" : "#/tagihan";
              }}
              tabs={{ tabId: (tab) => `plan-tab-${tab}`, panelId: () => "plan-tab-content" }}
              options={[
                { value: "target", label: "Target tabungan", icon: <Target />, count: goals.length },
                { value: "tagihan", label: "Tagihan", icon: <Bell />, count: subsData.items.length },
              ]}
            />

            <div className="flex items-center gap-2">
              {planSubTab === "target" ? (
                <Button variant="primary"
                  onClick={() => setIsAddGoalModalOpen(true)}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah target</span>
                </Button>
              ) : (
                <Button variant="primary"
                  onClick={() => setIsSubModalOpen(true)}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah tagihan</span>
                </Button>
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

"use client";

import { useEffect, useState } from "react";
import type { Dashboard } from "@/app/dashboard/useFinanceDashboard";
import { BillDialog } from "@/dialogs/BillDialog";
import { BillPaymentDialog } from "@/dialogs/BillPaymentDialog";
import { GoalDialog } from "@/dialogs/GoalDialog";
import { authFetch, getPockets, type PocketItem } from "@/lib/api";
import { allocatedAcrossAccounts } from "@/lib/pocketCashSummary";
import type { RecurringSuggestion, SubscriptionItem } from "@/lib/subscriptions";
import { slideActive } from "@/lib/motion";
import { ConfirmDialog } from "@/ui";
import { BillBoard } from "./BillBoard";
import { GoalBoard } from "./GoalBoard";
import styles from "./plan.module.css";

const dismissedKey = "tillfold.dismissedBillSuggestions";
const readDismissed = (): string[] => {
  try { return JSON.parse(localStorage.getItem(dismissedKey) ?? "[]"); } catch { return []; }
};

const selectedTab = (el: HTMLElement) => el.getAttribute("aria-selected") === "true";

export function PlanTabs({ dash }: { dash: Dashboard }) {
  const { planSubTab, setPlanSubTab, goals, subsData, dataReady } = dash;
  const tabs = [
    { value: "target" as const, label: "Target tabungan", count: goals.length, hash: "#/plan" },
    { value: "tagihan" as const, label: "Tagihan", count: subsData.items.length, hash: "#/tagihan" },
  ];
  return (
    <div role="tablist" aria-label="Rencana" className={styles.tabs}>
      {tabs.map((tab) => (
        <button key={tab.value} type="button" role="tab" aria-selected={planSubTab === tab.value} aria-controls="plan-panel"
          onClick={(event) => slideActive(event.currentTarget, selectedTab, () => { setPlanSubTab(tab.value); window.location.hash = tab.hash; })}>
          {tab.label}<span data-pending={!dataReady || undefined}>{dataReady ? tab.count : null}</span>
        </button>
      ))}
    </div>
  );
}

export function Plan({ dash }: { dash: Dashboard }) {
  const {
    planSubTab, goals, subsData, formatRupiah, activeAccounts, categories, fetchData, showToast, deleteLoading,
    isAddGoalModalOpen, setIsAddGoalModalOpen, goalToEdit, setGoalToEdit, goalToDelete, setGoalToDelete, handleConfirmDeleteGoal,
    isSubModalOpen, setIsSubModalOpen, subToEdit, setSubToEdit, subToDelete, setSubToDelete, handleConfirmDeleteSubscription,
    handleToggleSubscription,
  } = dash;
  const [pockets, setPockets] = useState<PocketItem[]>([]);
  const [paying, setPaying] = useState<SubscriptionItem | null>(null);
  const [reload, setReload] = useState(0);
  const [suggestions, setSuggestions] = useState<RecurringSuggestion[]>([]);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [billDraft, setBillDraft] = useState<RecurringSuggestion | null>(null);

  useEffect(() => setDismissed(readDismissed()), []);
  useEffect(() => {
    const controller = new AbortController();
    authFetch("/api/v1/subscriptions/suggestions", { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : { items: [] }))
      .then((data: { items?: RecurringSuggestion[] }) => setSuggestions(data.items ?? []))
      .catch(() => { if (!controller.signal.aborted) setSuggestions([]); });
    return () => controller.abort();
  }, [reload, subsData.items.length]);

  const dismiss = (suggestion: RecurringSuggestion) => {
    const next = [...dismissed, suggestion.key];
    setDismissed(next);
    localStorage.setItem(dismissedKey, JSON.stringify(next));
  };

  useEffect(() => {
    const controller = new AbortController();
    getPockets(undefined, undefined, undefined, controller.signal)
      .then((data) => setPockets(allocatedAcrossAccounts(data.pockets ?? data.items ?? [])))
      .catch(() => { if (!controller.signal.aborted) setPockets([]); });
    return () => controller.abort();
  }, [reload]);

  const closeGoal = () => { setIsAddGoalModalOpen(false); setGoalToEdit(null); };
  const closeBill = () => { setIsSubModalOpen(false); setSubToEdit(null); setBillDraft(null); };
  const saved = (message: string) => {
    closeGoal();
    closeBill();
    setPaying(null);
    showToast(message);
    fetchData();
    setReload((value) => value + 1);
  };
  const goalGone = goals.find((goal) => goal.id === goalToDelete);
  const billGone = subsData.items.find((bill) => bill.id === subToDelete);

  return (
    <div id="plan-panel" role="tabpanel" className={styles.page}>
      {planSubTab === "target" ? (
        <GoalBoard goals={goals} formatRupiah={formatRupiah} onAdd={() => setIsAddGoalModalOpen(true)}
          onEdit={setGoalToEdit} onDelete={(goal) => setGoalToDelete(goal.id)} />
      ) : (
        <BillBoard data={subsData} categories={categories} pockets={pockets} formatRupiah={formatRupiah}
          onAdd={() => setIsSubModalOpen(true)} onEdit={setSubToEdit} onToggle={handleToggleSubscription}
          onDelete={(bill) => setSubToDelete(bill.id)} onPay={setPaying}
          suggestions={suggestions.filter((item) => !dismissed.includes(item.key))} onAccept={setBillDraft} onDismiss={dismiss} />
      )}

      {(isAddGoalModalOpen || goalToEdit) && (
        <GoalDialog key={`goal-${goalToEdit?.id ?? "new"}`} goal={goalToEdit} accounts={activeAccounts} pockets={pockets} goals={goals}
          onClose={closeGoal} onSaved={saved} />
      )}
      {(isSubModalOpen || subToEdit || billDraft) && (
        <BillDialog key={`bill-${subToEdit?.id ?? billDraft?.key ?? "new"}`} bill={subToEdit} draft={billDraft} accounts={activeAccounts} categories={categories} pockets={pockets} goals={goals}
          onClose={closeBill} onSaved={saved} />
      )}
      {paying && (
        <BillPaymentDialog bill={paying} pocketName={pockets.find((pocket) => pocket.id === paying.pocket_id)?.name}
          formatRupiah={formatRupiah} onClose={() => setPaying(null)} onSaved={saved} />
      )}
      {goalGone && (
        <ConfirmDialog title="Hapus target?" busy={deleteLoading} onClose={() => setGoalToDelete(null)} onConfirm={handleConfirmDeleteGoal}
          message={`${goalGone.name} dihapus dari daftar target. Saldo kantong dan rekening tidak berubah.`} />
      )}
      {billGone && (
        <ConfirmDialog title="Hapus tagihan?" busy={deleteLoading} onClose={() => setSubToDelete(null)} onConfirm={handleConfirmDeleteSubscription}
          message={`${billGone.name} dihapus dari daftar tagihan. Transaksi yang sudah dicatat tetap ada.`} />
      )}
    </div>
  );
}

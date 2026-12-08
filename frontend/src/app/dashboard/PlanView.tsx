"use client";

import { Bell, Plus, Target } from "@/components/icons";
import { Button, Segmented } from "@/components/kit";
import { BillBoard } from "@/components/plan/BillBoard";
import { GoalBoard } from "@/components/plan/GoalBoard";
import styles from "@/components/plan/plan.module.css";
import type { Dashboard } from "./useFinanceDashboard";

export function PlanView({ dash }: { dash: Dashboard }) {
  const {
    planSubTab, setPlanSubTab, setIsSubModalOpen, loading, goals, setIsAddGoalModalOpen, setGoalToEdit, setGoalToDelete,
    setSubToEdit, subsData, currentUser, fetchData, formatRupiah, handleDeleteSubscription, handleToggleSubscription,
  } = dash;
  if (!currentUser) return null;

  const goalsTab = planSubTab === "target";
  const switchTab = (tab: typeof planSubTab) => {
    setPlanSubTab(tab);
    window.location.hash = tab === "target" ? "#/plan" : "#/tagihan";
  };

  return (
    <div className={styles.page}>
      <div className={styles.bar}>
        <Segmented label="Rencana" value={planSubTab} onChange={switchTab} options={[
          { value: "target", label: `Target (${goals.length})`, icon: <Target size={15} aria-hidden="true" /> },
          { value: "tagihan", label: `Tagihan (${subsData.items.length})`, icon: <Bell size={15} aria-hidden="true" /> },
        ]} />
        <Button variant="primary" onClick={() => goalsTab ? setIsAddGoalModalOpen(true) : setIsSubModalOpen(true)}>
          <Plus size={16} aria-hidden="true" /> {goalsTab ? "Tambah target" : "Tambah tagihan"}
        </Button>
      </div>

      {goalsTab ? (
        <GoalBoard goals={goals} loading={loading} formatRupiah={formatRupiah} onAdd={() => setIsAddGoalModalOpen(true)}
          onEdit={setGoalToEdit} onDelete={setGoalToDelete} />
      ) : (
        <BillBoard data={subsData} loading={loading} formatRupiah={formatRupiah} onAdd={() => setIsSubModalOpen(true)}
          onEdit={setSubToEdit} onToggle={handleToggleSubscription} onDelete={handleDeleteSubscription}
          onPaymentChanged={fetchData} />
      )}
    </div>
  );
}

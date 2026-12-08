"use client";

import type { CSSProperties } from "react";
import {
  AlertTriangle, Car, GraduationCap, Heart, Home, Laptop, Pencil, Plane, Plus, ShieldCheck, Sparkles, Target, Trash2,
  TrendingUp, Coins,
} from "@/components/icons";
import type { GoalItem } from "@/components/EditGoalModal";
import { Band, Button, EmptyState, Figure, IconButton, Meter } from "@/components/kit";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatPercent } from "@/lib/format";
import { summarizeGoals } from "@/lib/goalSummary";
import styles from "./plan.module.css";

const glyphs: Record<string, typeof Target> = {
  "🛡️": ShieldCheck, "📈": TrendingUp, "🚨": AlertTriangle, "💻": Laptop, "✨": Sparkles, "✈️": Plane,
  "🚗": Car, "🏠": Home, "🪙": Coins, "🎓": GraduationCap, "❤️": Heart,
};
const tones: Record<string, string> = {
  emerald: "mintRise", cyan: "cyanHub", amber: "amberGold", purple: "purpleLock", rose: "coralFall",
};
const shortDate = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });
const formatDate = (value: string) => shortDate.format(new Date(`${value}T00:00:00`));

interface GoalBoardProps {
  goals: GoalItem[];
  loading?: boolean;
  formatRupiah: (value: number) => string;
  onAdd: () => void;
  onEdit: (goal: GoalItem) => void;
  onDelete: (id: number) => void;
}

function sourceLabel(goal: GoalItem) {
  if (goal.pocket_name) return `Kantong ${goal.pocket_name}`;
  if (goal.linked_account) return `Rekening ${goal.linked_account}`;
  return "Manual";
}

export function GoalBoard({ goals, loading, formatRupiah, onAdd, onEdit, onDelete }: GoalBoardProps) {
  const totals = summarizeGoals(goals);
  const reached = goals.filter((goal) => goal.remaining_amount === 0).length;
  const today = new Date().toLocaleDateString("en-CA");

  return (
    <div className={styles.page}>
      <Band label="Ringkasan target">
        <div className={styles.figures}>
          <Figure lead label="Terkumpul" value={formatRupiah(totals.collected)} />
          <Figure label="Total target" value={formatRupiah(totals.target)} />
          <Figure label="Sisa" value={formatRupiah(totals.remaining)} />
          <Figure label="Tercapai" value={`${reached} dari ${goals.length}`} />
        </div>
        {totals.surplus > 0 && <p className={styles.surplus}>Lebih {formatRupiah(totals.surplus)} di atas target, tidak dihitung ke total.</p>}
      </Band>

      {loading ? (
        <div className={styles.grid}>{[1, 2, 3].map((item) => <Skeleton key={item} className="h-56 w-full" />)}</div>
      ) : goals.length === 0 ? (
        <EmptyState message="Belum ada target. Buat target untuk melacak tabungan, dana darurat, atau barang impian."
          action={<Button variant="primary" onClick={onAdd}><Plus size={16} aria-hidden="true" /> Buat target</Button>} />
      ) : (
        <div className={styles.grid}>
          {goals.map((goal, index) => {
            const Icon = glyphs[goal.icon] ?? Target;
            const done = goal.remaining_amount === 0;
            const late = goal.target_date != null && goal.target_date <= today;
            return (
              <article key={goal.id} className={styles.card} data-done={done} data-tone={tones[goal.color] ?? "mintRise"}
                style={{ "--order": index } as CSSProperties} aria-label={goal.name}>
                <div className={styles.head}>
                  <span className={styles.icon} aria-hidden="true"><Icon size={18} /></span>
                  <div className={styles.title}>
                    <h3 className={styles.name}>{goal.name}</h3>
                    <div className={styles.tags}>
                      <span className={styles.tag}>{goal.category}</span>
                      <span className={styles.tag}>{sourceLabel(goal)}</span>
                    </div>
                  </div>
                  <div className={styles.rowActions}>
                    <IconButton label={`Ubah ${goal.name}`} onClick={() => onEdit(goal)}><Pencil size={15} /></IconButton>
                    <IconButton label={`Hapus ${goal.name}`} onClick={() => onDelete(goal.id)}><Trash2 size={15} /></IconButton>
                  </div>
                </div>

                <div className={styles.amountRow}>
                  <span className={styles.amount}>{formatRupiah(goal.current_amount)}</span>
                  <span className={styles.percent}>{formatPercent(Math.min(100, Number(goal.percentage) || 0))}</span>
                </div>
                <Meter value={Number(goal.percentage) || 0} label={`Progres ${goal.name}`} color="var(--tone-fg)" />
                <p className={styles.meta}>
                  <span>Target {formatRupiah(goal.target_amount)}</span>
                  {!done && <span>Kurang {formatRupiah(goal.remaining_amount)}</span>}
                </p>

                <div className={styles.foot}>
                  {done ? <p className={styles.done}>Target tercapai</p>
                    : goal.estimated_cycles != null ? (
                      <p>
                        Sekitar {goal.estimated_cycles} siklus lagi
                        {goal.estimated_finish_date ? ` · selesai ${formatDate(goal.estimated_finish_date)}` : ""}
                      </p>
                    ) : <p>Perkiraan muncul setelah ada alokasi rutin.</p>}
                  {!done && goal.is_behind_schedule && goal.required_per_cycle ? (
                    <p className={styles.warn} role="note">
                      {late ? `Tenggat lewat, kurang ${formatRupiah(goal.required_per_cycle)}`
                        : `Sisihkan ${formatRupiah(goal.required_per_cycle)} per siklus agar tepat waktu`}
                    </p>
                  ) : null}
                  {goal.target_date && <p>Tenggat {formatDate(goal.target_date)}</p>}
                  {goal.notes && <p className={styles.notes}>{goal.notes}</p>}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

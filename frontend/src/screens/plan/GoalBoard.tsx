"use client";

import type { CSSProperties } from "react";
import type { GoalItem } from "@/lib/goals";
import { kindOf } from "@/dialogs/GoalDialog";
import { formatPercent, formatShortDate } from "@/lib/format";
import { summarizeGoals } from "@/lib/goalSummary";
import { Button, RoundButton } from "@/ui";
import { Glyph } from "@/ui/glyphs";
import { FoldedCard } from "../shared/FoldedCard";
import styles from "./plan.module.css";

const sourceOf = (goal: GoalItem) => goal.pocket_id
  ? { label: `Kantong ${goal.pocket_name ?? ""}`, title: "Progres ikut saldo kantong", glyph: "wallet" as const, linked: true }
  : goal.linked_account
    ? { label: `Rekening ${goal.linked_account}`, title: "Progres ikut saldo rekening", glyph: "link" as const, linked: true }
    : { label: "Manual", title: "Angka terkumpul diisi manual", glyph: "pencil" as const, linked: false };

export function GoalBoard({ goals, formatRupiah, onAdd, onEdit, onDelete }: {
  goals: GoalItem[]; formatRupiah: (value: number) => string;
  onAdd: () => void; onEdit: (goal: GoalItem) => void; onDelete: (goal: GoalItem) => void;
}) {
  const total = summarizeGoals(goals);
  const reached = goals.filter((goal) => goal.current_amount >= goal.target_amount).length;
  const pct = (goal: GoalItem) => Math.min(100, goal.target_amount ? (goal.current_amount / goal.target_amount) * 100 : 0);

  return <>
    <FoldedCard labelledBy="goal-total">
      <div className={styles.sumHead}>
        <div className={styles.sumMain}>
          <h2 id="goal-total">Total terkumpul</h2>
          <p>{formatRupiah(total.collected)}</p>
          <small>{reached} dari {goals.length} target tercapai · {goals.length - reached} masih berjalan</small>
        </div>
        <dl className={styles.sumStats}>
          <div><dt>Total target</dt><dd>{formatRupiah(total.target)}</dd></div>
          <div><dt>Sisa menuju target</dt><dd>{formatRupiah(total.remaining)}</dd></div>
          <div><dt>Rata-rata capaian</dt><dd data-tone-text="positive">{formatPercent(total.averagePercentage)}</dd></div>
        </dl>
      </div>
      {goals.length > 0 && <>
        <div role="img" className={styles.stack} aria-label={`Progres tiap target: ${goals.map((goal) => `${goal.name} ${formatPercent(Math.round(pct(goal)))}`).join(", ")}`}>
          {goals.map((goal) => (
            <span key={goal.id} data-tone={kindOf(goal.category).tone} style={{ "--grow": Math.max(1, Math.round(goal.target_amount / 100000)) } as CSSProperties}>
              <span style={{ width: `${pct(goal)}%` }} />
            </span>
          ))}
        </div>
        <div className={`${styles.legend} ${styles.goalLegend}`}>
          {goals.map((goal) => (
            <span key={goal.id}><i data-tone={kindOf(goal.category).tone} aria-hidden="true" />{goal.name} · {formatPercent(Math.round(pct(goal)))}</span>
          ))}
        </div>
      </>}
    </FoldedCard>

    <section className={styles.panel} aria-labelledby="goal-list">
      <div className={styles.panelHead}>
        <h2 id="goal-list">Target tabungan</h2>
        <span>{goals.length} target</span>
      </div>
      {goals.length === 0 ? (
        <div className={styles.empty}>
          <b>Belum ada target tabungan</b>
          <p>Buat target, lalu tautkan ke kantong supaya progresnya ikut saldo kantong.</p>
          <Button variant="ink" size="md" onClick={onAdd}>Buat target pertama</Button>
        </div>
      ) : (
        <div className={`${styles.grid} ${styles.goalGrid}`}>
          {goals.map((goal) => {
            const kind = kindOf(goal.category);
            const source = sourceOf(goal);
            const percent = pct(goal);
            const done = goal.current_amount >= goal.target_amount;
            return (
              <article key={goal.id} className={styles.card} aria-label={goal.name}>
                <div className={styles.cardHead}>
                  <span className={styles.goalTile} data-tone={kind.tone} aria-hidden="true"><Glyph name={kind.glyph} size={18} /></span>
                  <div className={styles.cardTitle}>
                    <h3>{goal.name}</h3>
                    <div className={styles.pills}>
                      <span className={styles.pill}><i data-tone={kind.tone} aria-hidden="true" />{goal.category}</span>
                      <span className={styles.pill} data-linked={source.linked} title={source.title}><Glyph name={source.glyph} size={11} weight={2.4} />{source.label}</span>
                    </div>
                  </div>
                  <div className={styles.rowActions}>
                    <RoundButton label={`Ubah ${goal.name}`} size="md" onClick={() => onEdit(goal)}><Glyph name="pencil" size={15} /></RoundButton>
                    <RoundButton label={`Hapus ${goal.name}`} size="md" className={styles.danger} onClick={() => onDelete(goal)}><Glyph name="trash" size={15} /></RoundButton>
                  </div>
                </div>
                <div>
                  <div className={styles.amountRow}>
                    <p>{formatRupiah(goal.current_amount)}</p>
                    <span className={`${styles.badge} ${styles.repeat}`} data-tone={done ? "mintRise" : kind.tone}>{formatPercent(Math.round(goal.percentage))}</span>
                  </div>
                  <small className={styles.sub}>dari {formatRupiah(goal.target_amount)}</small>
                </div>
                <div className={styles.progress}>
                  <div role="progressbar" aria-label={`Progres ${goal.name}`} aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100} className={styles.meter}>
                    <span style={{ width: `${percent}%` }} data-done={done} />
                  </div>
                  <div className={styles.meterLine}>
                    <span>{done ? "Tercapai 100%" : `${formatPercent(Math.round(percent))} terkumpul`}</span>
                    <b>{done ? "Selesai" : `Sisa ${formatRupiah(goal.remaining_amount)}`}</b>
                  </div>
                </div>
                <div className={styles.notes}>
                  {done && <p className={`${styles.noteDone} ${styles.repeat}`}><Glyph name="check" size={15} weight={2.6} />Target tercapai.</p>}
                  {!done && goal.estimated_cycles != null && (
                    <p className={styles.estimate}>
                      <span><Glyph name="calendar" size={13} weight={2.2} />Rencana: ~{goal.estimated_cycles} siklus lagi{goal.estimated_months != null ? ` (~${goal.estimated_months.toLocaleString("id-ID", { maximumFractionDigits: 1 })} bln)` : ""}</span>
                      {goal.estimated_finish_date && <b>Est. {formatShortDate(goal.estimated_finish_date)}</b>}
                    </p>
                  )}
                  {!done && goal.estimated_cycles == null && <p className={styles.sub}>Sisihkan dana rutin supaya perkiraan selesainya muncul.</p>}
                  {!done && goal.pace_per_month != null && goal.pace_days != null && (() => {
                    const span = `${Math.max(1, Math.round(goal.pace_days / 30.4))} bln terakhir`;
                    if (goal.pace_per_month > 0) return (
                      <p className={styles.estimate}>
                        <span><Glyph name="chart" size={13} weight={2.2} />Nyata: +{formatRupiah(goal.pace_per_month)}/bln</span>
                        {goal.pace_finish_date ? <b>Est. {formatShortDate(goal.pace_finish_date)}</b> : <b>Masih lama</b>}
                      </p>
                    );
                    return (
                      <p role="note" className={styles.noteBehind}>
                        {goal.pace_per_month < 0
                          ? `Saldonya turun ${formatRupiah(-goal.pace_per_month)}/bln dalam ${span}, jadi belum ada perkiraan dari laju nyata.`
                          : `Belum ada setoran baru dalam ${span}.`}
                      </p>
                    );
                  })()}
                  {!done && goal.is_behind_schedule && goal.required_per_cycle != null && (
                    <p role="note" className={styles.noteBehind}>Perkiraan selesai lewat deadline. Sisihkan {formatRupiah(goal.required_per_cycle)} per siklus supaya tepat waktu.</p>
                  )}
                  {!done && goal.target_date && <p className={styles.sub}><Glyph name="target" size={13} weight={2.2} />Deadline {formatShortDate(goal.target_date)}</p>}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  </>;
}

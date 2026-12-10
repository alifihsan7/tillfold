"use client";

import { useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import type { MonthlySummary } from "@/app/dashboard/dashboardModel";
import { Button } from "@/ui";
import { dayLabel, dayNumber, spanLabel } from "./reportDates";
import styles from "./reports.module.css";

type Budget = NonNullable<MonthlySummary["safe_to_spend"]>;

const width = 560;
const height = 190;
const headroom = 1.12;
const denseFrom = 16;
const statusText = { ahead: "Di bawah target", on_track: "Sesuai rencana", warning: "Melewati target" };

const round = (value: number) => Math.round(value * 10) / 10;

export function PacePanel({ budget, isCycle, today, show, onPickCycle }: {
  budget?: Budget; isCycle: boolean; today: string; show: (value: number) => string; onPickCycle: () => void;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const days = budget?.burn_chart ?? [];
  const elapsed = days.filter((day) => day.date <= today).length;
  const ready = isCycle && budget && budget.pocket_budget > 0 && elapsed > 0;

  if (!ready) {
    return (
      <section className={styles.panel} aria-labelledby="pace-title">
        <div className={styles.panelHead}>
          <div>
            <h2 id="pace-title">Laju belanja dan batas harian</h2>
            <p>{isCycle ? "Belum ada anggaran belanja untuk siklus ini." : "Belum tersedia untuk periode bulanan."}</p>
          </div>
        </div>
        <div className={styles.paceEmpty}>
          <p>{isCycle ? "Laju belanja muncul setelah kantong belanja siklus ini diisi."
            : "Laju belanja dihitung per siklus gajian. Pilih periode siklus untuk melihatnya."}</p>
          {!isCycle && <Button variant="ink" size="md" onClick={onPickCycle}>Lihat siklus berjalan</Button>}
        </div>
      </section>
    );
  }

  const total = days.length;
  const last = elapsed - 1;
  const spent = days[last].cumulative_spent;
  const running = budget.days_remaining > 0 && today <= budget.cycle_end;
  const projected = running ? budget.projected_spent ?? Math.round(spent / elapsed * total) : spent;
  const range = running && budget.projected_low != null && budget.projected_high != null
    ? { low: budget.projected_low, high: budget.projected_high } : null;
  const left = budget.pocket_budget - spent;
  const over = budget.pace_status === "warning";
  const scale = Math.max(budget.pocket_budget, projected, spent, range?.high ?? 0) * headroom;
  const x = (index: number) => (index + 0.5) / total * width;
  const y = (value: number) => height - value / scale * height;
  const line = (values: number[]) => `M0 ${height} ${values.map((value, index) => `L${round(x(index))} ${round(y(value))}`).join(" ")}`;
  const spentLine = line(days.slice(0, elapsed).map((day) => day.cumulative_spent));
  // Days ahead follow the projection line, so any day of the cycle can be picked.
  const reach = running ? total - 1 : last;
  const chosen = picked != null && picked <= reach ? picked : last;
  const future = chosen > last;
  const cumulativeAt = (index: number) => index < 0 ? 0 : index <= last ? days[index].cumulative_spent
    : Math.round(spent + (projected - spent) * (index - last) / Math.max(1, total - 1 - last));
  const pickedDay = days[chosen];
  const cumulative = cumulativeAt(chosen);
  const daySpent = cumulative - cumulativeAt(chosen - 1);
  const gap = cumulative - pickedDay.ideal_pace;
  const better = (bad: boolean) => bad ? "bad" : "good";

  // A day's limit is what was left of the budget that morning, spread over the days still to go.
  const dayLimit = Math.max(0, Math.round((budget.pocket_budget - cumulativeAt(chosen - 1)) / (total - chosen)));
  const dayGap = daySpent - dayLimit;
  const verdict = (diff: number) => diff > 0 ? `Lewat ${show(diff)}` : `Hemat ${show(-diff)}`;
  const marker = (value: number): CSSProperties => ({ left: `${x(chosen) / width * 100}%`, top: `${y(value)}px` });

  const pickAt = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const index = Math.floor((event.clientX - box.left) / box.width * total);
    setPicked(Math.max(0, Math.min(reach, index)));
  };
  const step = (event: KeyboardEvent<HTMLDivElement>) => {
    const move = { ArrowLeft: -1, ArrowRight: 1, Home: -chosen, End: reach - chosen }[event.key];
    if (move == null) return;
    event.preventDefault();
    const next = Math.max(0, Math.min(reach, chosen + move));
    setPicked(next);
    (event.currentTarget.children[next] as HTMLElement | undefined)?.focus();
  };

  return (
    <section className={styles.panel} data-state={over ? "alert" : undefined} aria-labelledby="pace-title">
      <div className={styles.panelHead}>
        <div>
          <h2 id="pace-title">Laju belanja dan batas harian</h2>
          <p>Kantong belanja · {budget.pocket_account} · {spanLabel(budget.cycle_start, budget.cycle_end)}</p>
        </div>
        <span className={styles.paceBadge} data-status={budget.pace_status}>{statusText[budget.pace_status]}</span>
      </div>

      {running && (
        <p className={styles.paceLead}>
          Perkiraan akhir siklus <b>{show(projected)}</b>
          {range && <>, kisaran {show(range.low)} sampai {show(range.high)}</>}
          {projected > budget.pocket_budget ? `, lewat ${show(projected - budget.pocket_budget)} dari anggaran.` : "."}
        </p>
      )}
      {!running && (
        <p className={styles.paceLead}>
          {left < 0 ? "Siklus selesai. Belanja lewat dari anggaran" : "Siklus selesai. Anggaran tersisa"} <b>{show(Math.abs(left))}</b>
        </p>
      )}

      <div className={styles.paceBody}>
        <div className={styles.dayGrid} aria-live="polite">
          <p className={styles.dayTitle}>Hari ke-{chosen + 1} · {dayLabel(pickedDay.date)}{future && <span> · perkiraan</span>}</p>
          <table>
            <thead>
              <tr><td /><th scope="col">Kumulatif</th><th scope="col">Harian</th></tr>
            </thead>
            <tbody>
              <tr><th scope="row">{future ? "Perkiraan" : "Terpakai"}</th><td>{show(cumulative)}</td><td>{show(daySpent)}</td></tr>
              <tr><th scope="row">Batas</th><td>{show(pickedDay.ideal_pace)}</td><td>{show(dayLimit)}</td></tr>
            </tbody>
            <tfoot>
              <tr><td /><td data-tone={better(gap > 0)}>{verdict(gap)}</td><td data-tone={better(dayGap > 0)}>{verdict(dayGap)}</td></tr>
            </tfoot>
          </table>
        </div>

        <div className={styles.burn}>
          <div className={styles.burnPlot}>
            <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
              <line className={styles.budgetLine} x1="0" x2={width} y1={round(y(budget.pocket_budget))} y2={round(y(budget.pocket_budget))} />
              <path className={styles.idealLine} d={line(days.map((day) => day.ideal_pace))} />
              <path className={styles.spentArea} d={`${spentLine} L${round(x(last))} ${height} Z`} />
              {range && <path className={styles.projectionRange} d={`M${round(x(last))} ${round(y(spent))} L${round(x(total - 1))} ${round(y(range.high))} L${round(x(total - 1))} ${round(y(range.low))} Z`} />}
              {running && <path className={styles.projectionLine} d={`M${round(x(last))} ${round(y(spent))} L${round(x(total - 1))} ${round(y(projected))}`} />}
              <path className={styles.spentLine} d={spentLine} />
              <line className={styles.guide} x1={round(x(chosen))} x2={round(x(chosen))} y1="0" y2={height} />
            </svg>
            <span className={styles.budgetTag} style={{ top: `${y(budget.pocket_budget) - 20}px` }} aria-hidden="true">
              Anggaran {show(budget.pocket_budget)}
            </span>
            <span className={styles.marker} data-line="ideal" style={marker(days[chosen].ideal_pace)} aria-hidden="true" />
            <span className={styles.marker} data-line="spent" data-future={future || undefined} style={marker(cumulative)} aria-hidden="true" />
            <div className={styles.burnHits} role="group" aria-label="Pilih hari, geser atau pakai panah kiri dan kanan"
              onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); pickAt(event); }}
              onPointerMove={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) pickAt(event); }}
              onKeyDown={step}>
              {days.map((day, index) => {
                const ahead = index > reach;
                return (
                  <button key={day.date} type="button" aria-pressed={index === chosen} tabIndex={index === chosen ? 0 : -1}
                    aria-label={`${dayLabel(day.date)}${ahead ? ", siklus sudah selesai"
                      : index > last ? `, perkiraan terpakai ${show(cumulativeAt(index))}`
                      : `, terpakai ${show(day.cumulative_spent)}, batas ideal ${show(day.ideal_pace)}`}`}
                    disabled={ahead} />
                );
              })}
            </div>
          </div>
          <div className={styles.ticks} data-dense={total > denseFrom || undefined} aria-hidden="true">
            {days.map((day, index) => (
              <span key={day.date} data-selected={index === chosen || undefined} data-future={index > last || undefined}>{dayNumber(day.date)}</span>
            ))}
          </div>
          <div className={styles.burnLegend}>
            <span><i data-line="spent" />Terpakai</span>
            <span><i data-line="ideal" />Batas ideal</span>
            {running && <span><i data-line="projection" />Proyeksi</span>}
            {range && <span><i data-line="range" />Kisaran</span>}
          </div>
        </div>
      </div>
    </section>
  );
}

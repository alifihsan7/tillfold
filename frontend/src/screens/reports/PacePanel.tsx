"use client";

import { useState, type CSSProperties } from "react";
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
  const projected = running ? Math.round(spent / elapsed * total) : spent;
  const left = budget.pocket_budget - spent;
  const over = budget.pace_status === "warning";
  const idealDaily = Math.round(budget.pocket_budget / total);
  const scale = Math.max(budget.pocket_budget, projected, spent) * headroom;
  const x = (index: number) => (index + 0.5) / total * width;
  const y = (value: number) => height - value / scale * height;
  const line = (values: number[]) => `M0 ${height} ${values.map((value, index) => `L${round(x(index))} ${round(y(value))}`).join(" ")}`;
  const spentLine = line(days.slice(0, elapsed).map((day) => day.cumulative_spent));
  const chosen = picked != null && picked <= last ? picked : last;
  const gap = days[chosen].cumulative_spent - days[chosen].ideal_pace;
  const better = (bad: boolean) => bad ? "bad" : "good";

  // The cards read as of the day picked on the chart; with nothing picked that is today.
  const isLatest = chosen === last;
  const on = dayLabel(days[chosen].date);
  const daysIn = chosen + 1;
  const spentAt = days[chosen].cumulative_spent;
  const idealAt = days[chosen].ideal_pace;
  const averageAt = Math.round(spentAt / daysIn);
  const projectedAt = running ? Math.round(spentAt / daysIn * total) : spent;
  const overDays = days.slice(0, daysIn).filter((day) => day.cumulative_spent > day.ideal_pace);

  const stats = [
    {
      label: isLatest ? "Terpakai" : `Terpakai sampai ${on}`, value: show(spentAt),
      sub: `${Math.round(spentAt / budget.pocket_budget * 100)}% dari ${show(budget.pocket_budget)}`,
    },
    {
      label: !isLatest ? `Batas ideal ${on}` : running ? "Batas ideal hari ini" : "Batas ideal akhir siklus",
      value: show(idealAt), tone: better(spentAt > idealAt),
      sub: spentAt <= idealAt ? `${show(idealAt - spentAt)} lebih hemat` : `${show(spentAt - idealAt)} lebih boros`,
    },
    {
      label: isLatest ? "Rata-rata per hari" : `Rata-rata sampai ${on}`, value: show(averageAt),
      sub: `Idealnya ${show(idealDaily)}`, tone: better(averageAt > idealDaily),
    },
    running
      ? {
          label: isLatest ? "Proyeksi akhir siklus" : `Proyeksi dari laju ${on}`, value: show(projectedAt),
          tone: better(projectedAt > budget.pocket_budget),
          sub: projectedAt <= budget.pocket_budget ? `Sisa sekitar ${show(budget.pocket_budget - projectedAt)} di laju ini`
            : `Lewat sekitar ${show(projectedAt - budget.pocket_budget)} di laju ini`,
        }
      : {
          label: "Hari di atas batas ideal", value: `${overDays.length} dari ${daysIn} hari`, tone: better(overDays.length > 0),
          sub: overDays.length ? `Mulai ${dayLabel(overDays[0].date)}` : "Selalu di bawah batas",
        },
  ];
  const marker = (value: number): CSSProperties => ({ left: `${x(chosen) / width * 100}%`, top: `${y(value)}px` });

  return (
    <section className={styles.panel} data-state={over ? "alert" : undefined} aria-labelledby="pace-title">
      <div className={styles.panelHead}>
        <div>
          <h2 id="pace-title">Laju belanja dan batas harian</h2>
          <p>Kantong belanja · {budget.pocket_account} · {spanLabel(budget.cycle_start, budget.cycle_end)}</p>
        </div>
        <span className={styles.paceBadge} data-status={budget.pace_status}>{statusText[budget.pace_status]}</span>
      </div>

      <p className={styles.paceLead}>
        {running ? <>Sisa anggaran dibagi {budget.days_remaining} hari: <b>{show(budget.safe_daily)} per hari</b></>
          : <>{left < 0 ? "Siklus selesai. Belanja lewat dari anggaran" : "Siklus selesai. Anggaran tersisa"} <b>{show(Math.abs(left))}</b></>}
      </p>

      <div className={styles.paceBody}>
        <dl className={styles.paceStats}>
          {stats.map((stat) => (
            <div key={stat.label}>
              <dt>{stat.label}</dt>
              <dd>{stat.value}</dd>
              <dd data-tone={stat.tone}>{stat.sub}</dd>
            </div>
          ))}
        </dl>

        <div className={styles.burn}>
          <div className={styles.burnPlot}>
            <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
              <line className={styles.budgetLine} x1="0" x2={width} y1={round(y(budget.pocket_budget))} y2={round(y(budget.pocket_budget))} />
              <path className={styles.idealLine} d={line(days.map((day) => day.ideal_pace))} />
              <path className={styles.spentArea} d={`${spentLine} L${round(x(last))} ${height} Z`} />
              {running && <path className={styles.projectionLine} d={`M${round(x(last))} ${round(y(spent))} L${round(x(total - 1))} ${round(y(projected))}`} />}
              <path className={styles.spentLine} d={spentLine} />
              <line className={styles.guide} x1={round(x(chosen))} x2={round(x(chosen))} y1="0" y2={height} />
            </svg>
            <span className={styles.budgetTag} style={{ top: `${y(budget.pocket_budget) - 20}px` }} aria-hidden="true">
              Anggaran {show(budget.pocket_budget)}
            </span>
            <span className={styles.marker} data-line="ideal" style={marker(days[chosen].ideal_pace)} aria-hidden="true" />
            <span className={styles.marker} data-line="spent" style={marker(days[chosen].cumulative_spent)} aria-hidden="true" />
            <div className={styles.burnHits}>
              {days.map((day, index) => {
                const future = index > last;
                return (
                  <button key={day.date} type="button" aria-pressed={index === chosen}
                    aria-label={`${dayLabel(day.date)}${future ? ", tanggal mendatang"
                      : `, terpakai ${show(day.cumulative_spent)}, batas ideal ${show(day.ideal_pace)}`}`}
                    onClick={() => !future && setPicked(index)} disabled={future} />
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
          </div>
          <p className={styles.burnNote} aria-live="polite">
            <b>{dayLabel(days[chosen].date)} (hari ke-{chosen + 1})</b> · terpakai {show(days[chosen].cumulative_spent)}, batas ideal {show(days[chosen].ideal_pace)}.{" "}
            <span data-tone={better(gap > 0)}>{show(Math.abs(gap))} {gap > 0 ? "di atas" : "di bawah"} batas ideal.</span>
          </p>
        </div>
      </div>
    </section>
  );
}

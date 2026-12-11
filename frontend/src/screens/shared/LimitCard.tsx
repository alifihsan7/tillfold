"use client";

import type { CSSProperties, ReactNode } from "react";
import { Button } from "@/ui";
import { Glyph } from "@/ui/glyphs";
import styles from "./limit.module.css";

export interface Limit {
  perDay: number; todaySpent: number; remaining: number; budget: number; spent: number; account: string;
  day: number; days: number; daysLeft: number; over: boolean;
}

export const limitFrom = (budget?: {
  pocket_account?: string; pocket_budget: number; pocket_spent: number; pocket_remaining: number; safe_daily: number; today_spent?: number;
  day_of_cycle: number; cycle_days?: number; days_remaining: number; pace_status: string;
} | null): Limit | null => budget?.pocket_account && budget.pocket_budget != null ? {
  perDay: budget.safe_daily, todaySpent: budget.today_spent ?? 0, remaining: budget.pocket_remaining, budget: budget.pocket_budget, spent: budget.pocket_spent,
  account: budget.pocket_account, day: budget.day_of_cycle, days: budget.cycle_days ?? budget.day_of_cycle,
  daysLeft: budget.days_remaining, over: budget.pace_status === "warning",
} : null;

export function LimitCard({ title, limit, show, wide, onTopUp, onSetup, footer }: {
  title: string; limit: Limit | null; show: (value: number) => string; wide?: boolean;
  onTopUp?: () => void; onSetup: () => void; footer?: ReactNode;
}) {
  const ratio = limit && limit.budget > 0 ? Math.max(0, Math.min(100, Math.round(limit.remaining / limit.budget * 100))) : 0;
  return (
    <section className={styles.limit} data-state={limit?.over ? "alert" : undefined} aria-labelledby="limit-title">
      <div className={styles.cardHead}>
        <h2 id="limit-title">{title}</h2>
        {onTopUp && <Button variant="ink" size="sm" aria-label="Tambah anggaran" onClick={onTopUp}><Glyph name="plus" size={13} weight={2.6} />Tambah</Button>}
      </div>
      {!limit ? (
        <div className={styles.limitEmpty}>
          <p>Batas harian muncul setelah siklus gajian dan kantong belanja diatur.</p>
          <Button variant="ink" size="md" onClick={onSetup}>Atur siklus gajian</Button>
        </div>
      ) : <>
        <div className={styles.gauge}>
          <svg viewBox="0 0 260 138" aria-hidden="true">
            <path className={styles.gaugeTrack} d="M 20 127 A 110 110 0 0 1 240 127" fill="none" strokeWidth="16" strokeLinecap="round" pathLength={100} />
            <path className={styles.gaugeArc} d="M 20 127 A 110 110 0 0 1 240 127" fill="none" strokeWidth="16" strokeLinecap="round" pathLength={100}
              strokeDasharray={`${ratio} 100`} />
          </svg>
          <div className={styles.gaugeValue}>
            <p className={styles.daily}>{limit.daysLeft === 0 ? "Selesai" : show(limit.perDay)}</p>
            <p className={styles.perDay}>{limit.daysLeft === 0 ? "siklus sudah habis" : "per hari"}</p>
          </div>
          <span role="progressbar" className="sr-only" aria-label={`Sisa anggaran ${limit.account}`}
            aria-valuenow={ratio} aria-valuemin={0} aria-valuemax={100} />
        </div>
        {limit.daysLeft > 0 && (
          <p className={styles.todayLeft} data-over={limit.todaySpent > limit.perDay || undefined}>
            {limit.todaySpent > limit.perDay ? <>Lewat <b>{show(limit.todaySpent - limit.perDay)}</b> hari ini</> : <>Sisa hari ini <b>{show(limit.perDay - limit.todaySpent)}</b></>}
          </p>
        )}
        <p className={styles.status} aria-live="polite">
          <span>{limit.over ? "Terlalu boros" : "Masih aman"}</span>
          <span>{limit.daysLeft} hari lagi</span>
        </p>
        {wide ? (
          <dl className={styles.inset} data-wide style={{ "--columns": 3 } as CSSProperties}>
            <div><dt>Anggaran</dt><dd>{show(limit.budget)}</dd></div>
            <div><dt>Terpakai</dt><dd>{show(limit.spent)}</dd></div>
            <div><dt>Sisa kantong</dt><dd>{show(limit.remaining)}</dd></div>
          </dl>
        ) : (
          <dl className={styles.inset}>
            <div><dt>Sisa di {limit.account}</dt><dd>{show(limit.remaining)}</dd></div>
            <div>
              <dt>Siklus</dt><dd>Hari {limit.day}/{limit.days}</dd>
              <div className={styles.cycleBar} aria-hidden="true"><span style={{ width: `${Math.round(limit.day / Math.max(1, limit.days) * 100)}%` }} /></div>
            </div>
          </dl>
        )}
        {footer}
      </>}
    </section>
  );
}

export const limitStyles = styles;

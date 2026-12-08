"use client";

import { Plus } from "@/components/icons";
import { HiddenAmount } from "@/components/ui/HiddenAmount";
import { useCountUp } from "@/lib/useCountUp";
import styles from "./overview.module.css";

const arc = "M 20 127 A 110 110 0 0 1 240 127";

export interface DailyLimitData {
  perDay: number;
  remaining: number;
  budget: number;
  accountName: string;
  dayOfCycle: number;
  cycleDays: number;
  daysRemaining: number;
  overPace: boolean;
}

interface DailyLimitProps {
  data: DailyLimitData | null;
  hidden: boolean;
  formatRupiah: (value: number) => string;
  onTopUp?: () => void;
  onSetup: () => void;
}

export function DailyLimit({ data, hidden, formatRupiah, onTopUp, onSetup }: DailyLimitProps) {
  const perDay = useCountUp(data?.perDay ?? 0);
  const amount = (value: number) => hidden ? <HiddenAmount /> : formatRupiah(value);

  if (!data) return (
    <section className={`${styles.panel} ${styles.limit} motion-rise`} style={{ "--order": 1 } as React.CSSProperties}
      aria-labelledby="limit-title">
      <h2 id="limit-title" className={styles.limitTitle}>Batas harian</h2>
      <div className={styles.empty}>
        <p>Batas harian muncul setelah siklus gajian diatur.</p>
        <button type="button" className={`${styles.button} ${styles.soft}`} onClick={onSetup}>Atur siklus gajian</button>
      </div>
    </section>
  );

  const ended = data.daysRemaining === 0;
  const ratio = data.budget > 0 ? Math.min(100, Math.max(0, data.remaining * 100 / data.budget)) : 0;
  const cycle = Math.min(100, data.dayOfCycle * 100 / Math.max(1, data.cycleDays));

  return (
    <section className={`${styles.panel} ${styles.limit} motion-rise`} data-state={data.overPace ? "alert" : "calm"}
      style={{ "--order": 1 } as React.CSSProperties} aria-labelledby="limit-title">
      <div className={styles.panelHead}>
        <h2 id="limit-title" className={styles.limitTitle}>Batas harian</h2>
        {onTopUp && (
          <button type="button" className={styles.pill} onClick={onTopUp} aria-label="Tambah anggaran" title="Tambah anggaran">
            <Plus size={13} aria-hidden="true" /> Tambah
          </button>
        )}
      </div>
      <div className={styles.gauge}>
        <svg viewBox="0 0 260 138" aria-hidden="true">
          <path className={styles.gaugeTrack} d={arc} fill="none" strokeWidth="16" strokeLinecap="round" pathLength="100" />
          {!hidden && ratio > 0 && (
            <path className={styles.gaugeArc} d={arc} fill="none" strokeWidth="16" strokeLinecap="round" pathLength="100"
              strokeDasharray={`${ratio} 100`} />
          )}
        </svg>
        <div className={styles.gaugeValue}>
          <p className={styles.daily}>{ended ? "Selesai" : amount(perDay)}</p>
          {!ended && <p className={styles.perDay}>per hari</p>}
        </div>
        {!hidden && <span className="sr-only" role="progressbar" aria-label={`Sisa anggaran ${data.accountName}`}
          aria-valuenow={Math.round(ratio)} aria-valuemin={0} aria-valuemax={100} />}
      </div>
      <p className={styles.status} aria-live="polite">
        <span className={styles.statusText}>{ended ? "Siklus selesai" : data.overPace ? "Terlalu boros" : "Masih aman"}</span>
        {!ended && <span>{data.daysRemaining} hari lagi</span>}
      </p>
      <dl className={styles.inset}>
        <div><dt>Sisa di {data.accountName}</dt><dd>{amount(data.remaining)}</dd></div>
        <div>
          <dt>Siklus</dt>
          <dd>Hari {data.dayOfCycle}/{data.cycleDays}</dd>
          <div className={styles.progress} aria-hidden="true"><span style={{ width: `${cycle}%` }} /></div>
        </div>
      </dl>
    </section>
  );
}

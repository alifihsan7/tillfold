"use client";

import { slidePressed } from "@/lib/motion";
import { useMemo, useState } from "react";
import type { Transaction } from "@/lib/transactions";
import { cashFlowDays, type CashFlowDay, type CashFlowRange } from "@/lib/dailyCashFlow";
import { Button } from "@/ui";
import { dayLabel, spanLabel, spanTick } from "./reportDates";
import styles from "./reports.module.css";

type Grain = "daily" | "weekly";

interface Bucket { start: string; end: string; income: number; expense: number; future: boolean }

const weekLength = 7;
const denseFrom = 16;

// Weeks count from the period start so a cycle that starts mid-week still reads 1–7, 8–14.
function bucketsOf(days: CashFlowDay[], grain: Grain, today: string): Bucket[] {
  const size = grain === "daily" ? 1 : weekLength;
  const buckets: Bucket[] = [];
  for (let index = 0; index < days.length; index += size) {
    const group = days.slice(index, index + size);
    buckets.push({
      start: group[0].date, end: group[group.length - 1].date,
      income: group.reduce((sum, day) => sum + day.income, 0),
      expense: group.reduce((sum, day) => sum + day.expense, 0),
      future: group[0].date > today,
    });
  }
  return buckets;
}

const barHeight = (value: number, max: number) => value > 0 ? Math.max(4, Math.round(value / max * 100)) : 0;

export function CashFlowPanel({ trend, start, end, today, transactions, show, onOpen, onNotice }: {
  trend: CashFlowDay[]; start: string; end: string; today: string; transactions: Transaction[];
  show: (value: number) => string; onOpen: (range: CashFlowRange) => void; onNotice: (message: string) => void;
}) {
  const [grain, setGrain] = useState<Grain>("daily");
  const [showIncome, setShowIncome] = useState(true);
  const [showExpense, setShowExpense] = useState(true);
  const [picked, setPicked] = useState<number | null>(null);

  const days = useMemo(() => cashFlowDays(trend, start, end), [trend, start, end]);
  const buckets = useMemo(() => bucketsOf(days, grain, today), [days, grain, today]);
  if (buckets.length === 0) return null;

  const past = buckets.filter((bucket) => !bucket.future);
  const lastPast = Math.max(0, past.length - 1);
  const selected = picked != null && buckets[picked] && !buckets[picked].future ? picked : lastPast;
  const chosen = buckets[selected];
  const maxIncome = Math.max(1, ...buckets.map((bucket) => bucket.income));
  const maxExpense = Math.max(1, ...buckets.map((bucket) => bucket.expense));
  const peak = past.reduce<Bucket | null>((top, bucket) => bucket.expense > (top?.expense ?? 0) ? bucket : top, null);
  const upcoming = buckets.length - past.length;
  const unit = grain === "daily" ? "tanggal" : "pekan";
  const labelOf = (bucket: Bucket) => grain === "daily" ? dayLabel(bucket.start, true) : spanLabel(bucket.start, bucket.end);
  const count = transactions.filter((tx) => (tx.type === "income" || tx.type === "expense")
    && tx.date.slice(0, 10) >= chosen.start && tx.date.slice(0, 10) <= chosen.end).length;
  const net = chosen.income - chosen.expense;

  const toggle = (on: boolean, other: boolean, set: (value: boolean) => void) => () => {
    if (on && !other) { onNotice("Minimal satu data tetap tampil."); return; }
    set(!on);
  };
  const pick = (index: number) => {
    if (buckets[index].future) { onNotice("Tanggal mendatang, belum ada transaksi."); return; }
    setPicked(index);
  };
  const changeGrain = (next: Grain) => { setGrain(next); setPicked(null); };

  return (
    <section className={styles.panel} aria-labelledby="flow-title">
      <div className={styles.panelHead}>
        <div>
          <h2 id="flow-title">{grain === "daily" ? "Arus kas harian" : "Arus kas mingguan"}</h2>
          <p className={styles.extra}>Pemasukan dan pengeluaran sepanjang periode. Transfer dan saldo awal di luar arus kas.</p>
        </div>
        <div className={styles.controls}>
          <button type="button" className={styles.seriesToggle} data-series="in" aria-pressed={showIncome}
            aria-label="Tampilkan atau sembunyikan pemasukan" onClick={toggle(showIncome, showExpense, setShowIncome)}>
            <i aria-hidden="true" />Pemasukan
          </button>
          <button type="button" className={styles.seriesToggle} data-series="out" aria-pressed={showExpense}
            aria-label="Tampilkan atau sembunyikan pengeluaran" onClick={toggle(showExpense, showIncome, setShowExpense)}>
            <i aria-hidden="true" />Pengeluaran
          </button>
          <div role="group" aria-label="Rincian grafik" className={styles.segments}>
            <button type="button" aria-pressed={grain === "daily"} onClick={(event) => slidePressed(event.currentTarget, () => changeGrain("daily"))}>Harian</button>
            <button type="button" aria-pressed={grain === "weekly"} onClick={(event) => slidePressed(event.currentTarget, () => changeGrain("weekly"))}>Mingguan</button>
          </div>
        </div>
      </div>

      <div className={styles.flowBody}>
        <div className={styles.flowChart} data-dense={buckets.length > denseFrom || undefined}>
          <div className={styles.bars}>
            <span className={styles.axisLine} aria-hidden="true" />
            {buckets.map((bucket, index) => (
              <button key={`${grain}-${bucket.start}`} type="button" className={styles.barColumn} aria-pressed={index === selected}
                data-future={bucket.future || undefined} onClick={() => pick(index)}
                aria-label={`${labelOf(bucket)}${bucket.future ? ", tanggal mendatang"
                  : `, pemasukan ${show(bucket.income)}, pengeluaran ${show(bucket.expense)}`}`}
               >
                <span className={styles.inHalf}>
                  <span className={styles.inBar} style={{ height: `${showIncome ? barHeight(bucket.income, maxIncome) : 0}%` }} />
                </span>
                <span className={styles.outHalf}>
                  {bucket.future ? <span className={styles.futureBar} />
                    : <span className={styles.outBar} style={{ height: `${showExpense ? barHeight(bucket.expense, maxExpense) : 0}%` }} />}
                </span>
              </button>
            ))}
          </div>
          <div className={styles.ticks} aria-hidden="true">
            {buckets.map((bucket, index) => (
              <span key={bucket.start} data-selected={index === selected || undefined} data-future={bucket.future || undefined}>
                {spanTick(bucket.start, bucket.end)}
              </span>
            ))}
          </div>
          <p className={`${styles.caption} ${styles.extra}`}>
            Pemasukan di atas garis, pengeluaran di bawah. Skala atas dan bawah dibuat terpisah supaya pengeluaran harian tetap terbaca.
            {upcoming > 0 && " Garis putus-putus berarti tanggal mendatang."}
          </p>
        </div>

        <aside className={styles.detail} aria-live="polite">
          <div>
            <p>{grain === "daily" ? "Tanggal dipilih" : "Pekan dipilih"}</p>
            <h3>{labelOf(chosen)}</h3>
          </div>
          {chosen.future ? <p>Tanggal mendatang. Belum ada transaksi.</p> : <>
            <dl>
              <div><dt>Pemasukan</dt><dd data-flow="in">{show(chosen.income)}</dd></div>
              <div><dt>Pengeluaran</dt><dd data-flow="out">{show(chosen.expense)}</dd></div>
              <div className={styles.detailNet}><dt>Selisih</dt><dd>{net >= 0 ? "+" : "-"}{show(Math.abs(net))}</dd></div>
            </dl>
            <p>{count ? `${count} transaksi, tanpa transfer` : "Tidak ada transaksi"}</p>
            <Button variant="ink" size="md" className={styles.detailAction}
              onClick={() => onOpen({ start: chosen.start, end: chosen.end, type: "cash_flow" })}>Lihat transaksi</Button>
          </>}
        </aside>
      </div>

      {(peak || upcoming > 0) && (
        <p className={`${styles.note} ${styles.extra}`}>
          {peak && `Pengeluaran tertinggi: ${labelOf(peak)}, ${show(peak.expense)}.`}
          {upcoming > 0 && ` ${upcoming} ${unit} lagi belum berjalan.`}
        </p>
      )}
    </section>
  );
}

"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import type { Transaction } from "@/components/TransactionTable";
import { authFetch } from "@/lib/api";
import type { CategoryItem } from "@/lib/categories";
import { compactRupiah, expenseHeatLevel, monthCells, shiftCalendarMonth, todayWib } from "@/lib/transactionCalendar";
import { Button, RoundButton } from "@/ui";
import { Glyph } from "@/ui/glyphs";
import { TransactionRow } from "../shared/TransactionRow";
import styles from "./transactions.module.css";

interface DayTotals { date: string; count: number; income: number; expense: number }
interface CalendarData { days: DayTotals[] }

const weekdays = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const heatKey = ["#fbe9e1", "#f6cdbe", "#efa98f", "#e0805f"];
const monthLabel = (year: number, month: number) => new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" })
  .format(new Date(Date.UTC(year, month - 1, 15)));
const longDate = (date: string) => new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })
  .format(new Date(`${date}T12:00:00Z`));

export function TransactionCalendar({ account, refreshSignal, categories, typeOf, formatRupiah, onEdit, onDelete }: {
  account: string;
  refreshSignal: unknown;
  categories: CategoryItem[];
  typeOf: (name: string) => string | undefined;
  formatRupiah: (value: number) => string;
  onEdit: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => void;
}) {
  const today = todayWib();
  const [period, setPeriod] = useState({ year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) });
  const [selected, setSelected] = useState(today);
  const [data, setData] = useState<CalendarData | null>(null);
  const [detail, setDetail] = useState<Transaction[]>([]);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const { year, month } = period;
  const cells = useMemo(() => monthCells(year, month), [year, month]);
  const byDate = useMemo(() => new Map(data?.days.map((day) => [day.date, day])), [data]);
  const maximum = Math.max(0, ...(data?.days.map((day) => day.expense) ?? []));
  const chosen = byDate.get(selected);

  useEffect(() => {
    const request = new AbortController();
    setError("");
    const query = new URLSearchParams({ year: String(year), month: String(month), account });
    authFetch(`/api/v1/transactions/calendar?${query}`, { signal: request.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Kalender gagal dimuat.");
        const result: CalendarData = await response.json();
        if (!request.signal.aborted) setData(result);
      })
      .catch((cause) => { if (!request.signal.aborted) setError(cause instanceof Error ? cause.message : "Kalender gagal dimuat."); });
    return () => request.abort();
  }, [year, month, account, refreshSignal, retry]);

  useEffect(() => {
    const request = new AbortController();
    const query = new URLSearchParams({ start_date: selected, end_date: selected, account, limit: "100" });
    authFetch(`/api/v1/transactions/history?${query}`, { signal: request.signal, cache: "no-store" })
      .then((response) => response.ok ? response.json() : null)
      .then((result) => { if (!request.signal.aborted) setDetail(result?.items ?? []); })
      .catch(() => undefined);
    return () => request.abort();
  }, [selected, account, refreshSignal]);

  const move = (delta: number) => { const next = shiftCalendarMonth(year, month, delta); if (next) setPeriod(next); };
  const goToday = () => { setPeriod({ year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) }); setSelected(today); };

  return (
    <div className={styles.calendarLayout}>
      <section className={styles.calendar} aria-labelledby="calendar-title">
        <div className={styles.calendarHead}>
          <h2 id="calendar-title">{monthLabel(year, month)}</h2>
          <div>
            <RoundButton label="Bulan sebelumnya" variant="soft" size="sm" onClick={() => move(-1)}><Glyph name="chevronLeft" size={16} /></RoundButton>
            <Button size="sm" onClick={goToday}>Hari ini</Button>
            <RoundButton label="Bulan berikutnya" variant="soft" size="sm" onClick={() => move(1)}><Glyph name="chevronRight" size={16} /></RoundButton>
          </div>
        </div>
        {error ? (
          <div className={styles.empty}>
            <p className={styles.error}>{error}</p>
            <Button variant="ink" size="md" onClick={() => setRetry((value) => value + 1)}>Coba lagi</Button>
          </div>
        ) : <>
          <div className={styles.weekdays} aria-hidden="true">{weekdays.map((day) => <span key={day}>{day}</span>)}</div>
          <div className={styles.cells} role="group" aria-label={`Kalender transaksi ${monthLabel(year, month)}`}>
            {cells.map((date, index) => {
              if (!date) return <span key={`blank-${index}`} className={styles.blank} />;
              const day = byDate.get(date);
              const expense = day?.expense ?? 0;
              const income = day?.income ?? 0;
              const amount = expense > 0 ? `−${compactRupiah(expense)}` : income > 0 ? `+${compactRupiah(income)}` : "";
              return (
                <button key={date} type="button" className={styles.cell} disabled={date > today} aria-pressed={date === selected}
                  data-heat={expenseHeatLevel(expense, maximum)} data-income={income > 0 && expense === 0}
                  aria-label={`${longDate(date)}${expense ? `, pengeluaran ${formatRupiah(expense)}` : ""}`}
                  onClick={() => setSelected(date)}>
                  <span>{Number(date.slice(8))}</span>
                  <span>{amount}</span>
                </button>
              );
            })}
          </div>
          <div className={styles.legend}>
            <span>Pengeluaran per hari:</span><span>rendah</span>
            {heatKey.map((color) => <i key={color} aria-hidden="true" style={{ "--heat": color } as CSSProperties} />)}
            <span>tinggi</span>
          </div>
        </>}
      </section>

      <section className={styles.day} aria-labelledby="day-title" aria-live="polite">
        <h2 id="day-title">{longDate(selected)}</h2>
        <dl className={styles.dayTotals}>
          <div><dt>Masuk</dt><dd>{formatRupiah(chosen?.income ?? 0)}</dd></div>
          <div><dt>Keluar</dt><dd>{formatRupiah(chosen?.expense ?? 0)}</dd></div>
        </dl>
        {detail.length === 0 ? <p className={styles.dayEmpty}>Tidak ada transaksi di tanggal ini.</p> : detail.map((tx) => (
          <TransactionRow key={tx.id} tx={tx} categories={categories} accountType={typeOf(tx.account)} showDate={false}
            formatRupiah={formatRupiah} onEdit={onEdit} onDelete={onDelete} />
        ))}
      </section>
    </div>
  );
}

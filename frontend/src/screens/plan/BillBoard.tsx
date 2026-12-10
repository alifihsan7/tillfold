"use client";

import { Bone } from "@/ui/Skeleton";
import type { CSSProperties, SyntheticEvent } from "react";
import type { PocketItem } from "@/lib/api";
import type { CategoryItem } from "@/lib/categories";
import { formatShortDate } from "@/lib/format";
import { findService, serviceVars } from "@/lib/services";
import type { RecurringSuggestion, SubscriptionItem, SubscriptionsData } from "@/lib/subscriptions";
import { todayWib } from "@/lib/transactionCalendar";
import { AccountMark, Button, CategoryTile, RoundButton } from "@/ui";
import { Glyph } from "@/ui/glyphs";
import { FoldedCard } from "../shared/FoldedCard";
import styles from "./plan.module.css";

const monthName = new Intl.DateTimeFormat("id-ID", { month: "long", timeZone: "UTC" });
const dayGap = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

function statusOf(bill: SubscriptionItem, today: string) {
  const due = (bill.is_paid ? bill.next_billing_date : bill.payment_due_date ?? bill.next_billing_date) ?? "";
  const days = due ? dayGap(today, due) : bill.days_until_due ?? 0;
  if (!bill.is_active) return { days, rank: 9000, tone: "paused", label: "Dijeda", late: false };
  if (bill.is_paid) return { days, rank: 5000 + days, tone: "paid", label: "Lunas periode ini", late: false };
  if (days < 0) return { days, rank: -100 + days, tone: "late", label: `Lewat ${-days} hari`, late: true };
  if (days === 0) return { days, rank: 0, tone: "soon", label: "Jatuh tempo hari ini", late: false };
  return { days, rank: days, tone: days <= 3 ? "soon" : "upcoming", label: `${days} hari lagi`, late: false };
}

// Logos fade in once decoded instead of popping onto the brand colour.
const shown = (event: SyntheticEvent<HTMLImageElement>) => { event.currentTarget.dataset.loaded = "true"; };

export function BillBoard({ data, categories, pockets, formatRupiah, onAdd, onEdit, onToggle, onDelete, onPay, suggestions, onAccept, onDismiss }: {
  data: SubscriptionsData; categories: CategoryItem[]; pockets: PocketItem[]; formatRupiah: (value: number) => string;
  onAdd: () => void; onEdit: (bill: SubscriptionItem) => void; onToggle: (bill: SubscriptionItem) => void;
  onDelete: (bill: SubscriptionItem) => void; onPay: (bill: SubscriptionItem) => void;
  suggestions: RecurringSuggestion[]; onAccept: (suggestion: RecurringSuggestion) => void; onDismiss: (suggestion: RecurringSuggestion) => void;
}) {
  const today = todayWib();
  const [year, monthNumber] = today.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const bills = data.items.map((bill) => ({ bill, status: statusOf(bill, today) })).sort((a, b) => a.status.rank - b.status.rank);
  const active = data.items.filter((bill) => bill.is_active);
  const lateCount = bills.filter(({ status }) => status.late).length;
  const pocketOf = (bill: SubscriptionItem) => pockets.find((pocket) => pocket.id === bill.pocket_id);

  const days = Array.from({ length: daysInMonth }, (_, index) => {
    const day = index + 1;
    const date = `${today.slice(0, 8)}${String(day).padStart(2, "0")}`;
    const due = active.filter((bill) => (bill.payment_due_date ?? bill.next_billing_date) === date);
    const state = !due.length ? "" : due.every((bill) => bill.is_paid) ? "paid" : due.some((bill) => !bill.is_paid && date < today) ? "late" : "upcoming";
    const names = due.map((bill) => bill.name).join(", ");
    return { day, date, state, names };
  });
  const month = monthName.format(new Date(Date.UTC(year, monthNumber - 1, 1)));
  const stateText = { paid: "lunas", late: "belum dicatat", upcoming: "akan datang", "": "" };

  return <>
    <FoldedCard labelledBy="bill-total">
      <div className={styles.sumHead}>
        <div className={styles.sumMain}>
          <h2 id="bill-total">Komitmen bulanan</h2>
          <p>{formatRupiah(data.total_monthly_commitment)}</p>
          <small>Total tagihan aktif, disetarakan per bulan</small>
        </div>
        <dl className={styles.sumStats}>
          <div><dt>Tagihan aktif</dt><dd>{data.active_count}</dd></div>
          <div><dt>Jatuh tempo pekan ini</dt><dd>{data.upcoming_this_week}</dd></div>
          <div><dt>Lunas periode ini</dt><dd data-tone-text="positive">{data.items.filter((bill) => bill.is_paid).length}</dd></div>
          <div><dt>Belum dicatat</dt><dd data-tone-text={lateCount ? "late" : undefined}>{lateCount}</dd></div>
        </dl>
      </div>
      <div className={styles.dueBlock}>
        <h3>Jatuh tempo {month}</h3>
        <ol className={styles.dueDays} aria-label={`Kalender jatuh tempo ${month}`} style={{ "--days": daysInMonth } as CSSProperties}>
          {days.map(({ day, date, state, names }) => (
            <li key={day} data-state={state || undefined} data-today={date === today} title={names ? `${day} ${month}: ${names}` : undefined}
              aria-label={`${day} ${month}${names ? `, ${names}, ${stateText[state as keyof typeof stateText]}` : ""}${date === today ? ", hari ini" : ""}`}>
              {day}
            </li>
          ))}
        </ol>
        <div className={styles.legend}>
          <span><i data-state="paid" aria-hidden="true" />Lunas</span>
          <span><i data-state="late" aria-hidden="true" />Belum dicatat</span>
          <span><i data-state="upcoming" aria-hidden="true" />Akan datang</span>
          <span><i data-state="today" aria-hidden="true" />Hari ini</span>
        </div>
      </div>
    </FoldedCard>

    {suggestions.length > 0 && (
      <section className={styles.panel} aria-labelledby="bill-suggest">
        <div className={styles.panelHead}>
          <h2 id="bill-suggest">Mungkin tagihan</h2>
          <span>Pengeluaran ini muncul tiap bulan dengan nominal mirip</span>
        </div>
        <ul className={styles.suggestList}>
          {suggestions.map((item) => (
            <li key={item.key} className={styles.suggest}>
              <CategoryTile name={item.category} categories={categories} size={36} />
              <div className={styles.suggestText}>
                <b>{item.name}</b>
                <span>{formatRupiah(item.amount)}/bln · tiap tanggal {item.billing_day} · {item.account} · {item.times} kali, terakhir {formatShortDate(item.last_date)}</span>
              </div>
              <div className={styles.suggestActions}>
                <Button size="sm" onClick={() => onDismiss(item)}>Abaikan</Button>
                <Button variant="ink" size="sm" onClick={() => onAccept(item)}>Jadikan tagihan</Button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    )}

    <section className={styles.panel} aria-labelledby="bill-list">
      <div className={styles.panelHead}>
        <h2 id="bill-list">Daftar tagihan</h2>
        <span>{data.items.length} tagihan terdaftar</span>
      </div>
      {bills.length === 0 ? (
        <div className={styles.empty}>
          <b>Belum ada tagihan</b>
          <p>Catat langganan dan cicilan supaya jatuh temponya kelihatan.</p>
          <Button variant="ink" size="md" onClick={onAdd}>Tambah tagihan</Button>
        </div>
      ) : (
        <div className={styles.grid}>
          {bills.map(({ bill, status }) => {
            const pocket = pocketOf(bill);
            const due = bill.payment_due_date ?? bill.next_billing_date;
            const yearly = bill.billing_cycle === "yearly";
            const service = findService(bill.name);
            const payLine = bill.is_paid
              ? `Dibayar ${formatRupiah(bill.paid_amount ?? bill.amount)}${bill.paid_date ? ` pada ${formatShortDate(bill.paid_date)}` : ""}.`
              : !bill.is_active ? "Dijeda, tidak dihitung di komitmen bulanan."
                : `Periode ${due ? formatShortDate(due) : "ini"} belum dicatat pembayarannya.`;
            return (
              <article key={bill.id} className={styles.card} data-paused={!bill.is_active} aria-label={bill.name}>
                {service && (
                  <div className={styles.billBrand} style={serviceVars(service) as CSSProperties} aria-hidden="true">
                    {service.logo ? <img src={service.logo} alt="" onLoad={shown} /> : <><img src={service.mark} alt="" data-mark onLoad={shown} /><b>{bill.name}</b></>}
                  </div>
                )}
                <div className={styles.billHead}>
                  {!service && <CategoryTile name={bill.category} categories={categories} size={36} />}
                  <div className={styles.billName}>
                    <h3>{bill.name}</h3>
                    <span>{bill.category}</span>
                  </div>
                  <span className={styles.status} data-status={status.tone}>{status.label}</span>
                </div>
                <div>
                  <p className={styles.billAmount}>{formatRupiah(bill.amount)}<span>{yearly ? "/thn" : "/bln"}</span></p>
                  <p className={styles.dueLine}><Glyph name="calendar" size={13} weight={2.2} />
                    {yearly || bill.billing_type === "exact_date" ? `Jatuh tempo ${due ? formatShortDate(due) : "belum diatur"}` : `Tiap tanggal ${bill.billing_day}`}
                  </p>
                </div>
                <div className={styles.pills}>
                  <span className={styles.accountPill}><AccountMark name={bill.account} size={20} />{bill.account}</span>
                  {bill.pocket_id && !pocket ? <Bone w={90} h={26} round /> : (
                    <span className={styles.pocketPill} data-linked={Boolean(pocket)} title={pocket ? "Pembayaran memotong kantong ini" : "Pembayaran memotong kas bebas"}>
                      <Glyph name="wallet" size={11} weight={2.4} />{pocket ? pocket.name : "Kas bebas"}
                    </span>
                  )}
                </div>
                <p className={styles.payLine} data-late={status.late}>{payLine}</p>
                <div className={styles.billActions}>
                  {bill.is_active && !bill.is_paid && (
                    <Button variant="ink" size="sm" aria-label={`Catat pembayaran ${bill.name}`} onClick={() => onPay(bill)}>Catat pembayaran</Button>
                  )}
                  <span className={styles.spacer} />
                  <RoundButton label={`Ubah ${bill.name}`} size="md" onClick={() => onEdit(bill)}><Glyph name="pencil" size={15} /></RoundButton>
                  <RoundButton label={bill.is_active ? `Jeda ${bill.name}` : `Lanjutkan ${bill.name}`} size="md" onClick={() => onToggle(bill)}>
                    <Glyph name={bill.is_active ? "pause" : "play"} size={15} />
                  </RoundButton>
                  <RoundButton label={`Hapus ${bill.name}`} size="md" className={styles.danger} onClick={() => onDelete(bill)}><Glyph name="trash" size={15} /></RoundButton>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  </>;
}

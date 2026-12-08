"use client";

import { useState, type CSSProperties } from "react";
import { BillPaymentModal } from "@/components/BillPaymentModal";
import { Pause, Pencil, Play, Plus, Trash2 } from "@/components/icons";
import { Band, Button, EmptyState, Figure } from "@/components/kit";
import { Skeleton } from "@/components/ui/Skeleton";
import type { SubscriptionItem, SubscriptionsData } from "@/lib/subscriptions";
import { todayWib } from "@/lib/transactionCalendar";
import styles from "./plan.module.css";

interface BillBoardProps {
  data: SubscriptionsData;
  loading?: boolean;
  formatRupiah: (value: number) => string;
  onAdd: () => void;
  onEdit: (bill: SubscriptionItem) => void;
  onToggle: (bill: SubscriptionItem) => void;
  onDelete: (id: number) => void;
  onPaymentChanged: () => void;
}

function billStatus(bill: SubscriptionItem, today: string): { label: string; state: string } {
  const days = bill.days_until_due ?? 99;
  const exact = bill.billing_type === "exact_date";
  const overdue = bill.is_active && Boolean(bill.payment_due_date && bill.payment_due_date < today);
  if (bill.is_paid) return { label: "Lunas", state: "paid" };
  if (!bill.is_active) return { label: "Dijeda", state: "idle" };
  if (overdue) return { label: "Belum dicatat", state: "late" };
  if (bill.billing_cycle === "yearly" && !bill.next_billing_date) return { label: "Tanggal belum diatur", state: "idle" };
  if (exact && days < 0) return { label: `Lewat ${Math.abs(days)} hari`, state: "late" };
  if (days === 0) return { label: "Hari ini", state: "soon" };
  if (days <= 3) return { label: `${days} hari lagi`, state: "soon" };
  return { label: `${days} hari lagi`, state: "idle" };
}

function schedule(bill: SubscriptionItem) {
  if (bill.billing_type === "exact_date") return `Jatuh tempo ${bill.exact_due_date || bill.next_billing_date}`;
  if (bill.billing_cycle === "yearly") return bill.next_billing_date ? `Jatuh tempo ${bill.next_billing_date}` : "Atur tanggal lewat Ubah";
  return `Tiap tanggal ${bill.billing_day} · berikutnya ${bill.next_billing_date}`;
}

export function BillBoard({ data, loading, formatRupiah, onAdd, onEdit, onToggle, onDelete, onPaymentChanged }: BillBoardProps) {
  const [payingId, setPayingId] = useState<number | null>(null);
  const today = todayWib();

  return (
    <div className={styles.page}>
      <Band label="Ringkasan tagihan">
        <div className={styles.figures}>
          <Figure lead label="Komitmen per bulan" value={formatRupiah(data.total_monthly_commitment)} />
          <Figure label="Aktif" value={data.active_count} />
          <Figure label="Jatuh tempo pekan ini" value={data.upcoming_this_week} />
        </div>
      </Band>

      {loading ? (
        <div className={styles.grid}>{[1, 2, 3].map((item) => <Skeleton key={item} className="h-48 w-full" />)}</div>
      ) : data.items.length === 0 ? (
        <EmptyState message="Belum ada tagihan. Catat langganan atau cicilan supaya jatuh temponya terpantau."
          action={<Button variant="primary" onClick={onAdd}><Plus size={16} aria-hidden="true" /> Tambah tagihan</Button>} />
      ) : (
        <div className={styles.grid}>
          {data.items.map((bill, index) => {
            const status = billStatus(bill, today);
            const per = bill.billing_type === "exact_date" ? "periode" : bill.billing_cycle === "yearly" ? "tahun" : "bulan";
            const canPay = bill.is_active && bill.payment_period && !bill.is_paid;
            return (
              <article key={bill.id} className={styles.card} style={{ "--order": index } as CSSProperties} aria-label={bill.name}>
                <div className={styles.head}>
                  <div className={styles.title}>
                    <h3 className={styles.name}>{bill.name}</h3>
                    <div className={styles.tags}>
                      <span className={styles.tag}>{bill.category}</span>
                      <span className={styles.tag}>{bill.account}</span>
                    </div>
                  </div>
                  <span className={styles.status} data-state={status.state}>{status.label}</span>
                </div>
                <div>
                  <span className={styles.amount}>{formatRupiah(bill.amount)}</span>
                  <span className={styles.per}>/ {per}</span>
                </div>
                <p className={styles.meta}><span>{schedule(bill)}</span></p>
                {bill.payment_due_date && (
                  <p className={styles.meta}>
                    <span>
                      {bill.is_paid
                        ? `Dibayar ${formatRupiah(bill.paid_amount ?? bill.amount)} pada ${bill.paid_date}`
                        : `Periode ${bill.payment_due_date} belum dicatat`}
                    </span>
                  </p>
                )}
                {bill.notes && <p className={styles.notes}>{bill.notes}</p>}
                <div className={styles.billActions}>
                  {canPay && (
                    <Button size="sm" variant={status.state === "idle" ? "soft" : "primary"} onClick={() => setPayingId(bill.id)}
                      aria-label={`Catat pembayaran ${bill.name}`}>Catat bayar</Button>
                  )}
                  <Button size="sm" onClick={() => onEdit(bill)} aria-label={`Ubah ${bill.name}`}>
                    <Pencil size={14} aria-hidden="true" /> Ubah
                  </Button>
                  <Button size="sm" onClick={() => onToggle(bill)} aria-label={`${bill.is_active ? "Jeda" : "Aktifkan"} ${bill.name}`}>
                    {bill.is_active ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
                    {bill.is_active ? "Jeda" : "Aktifkan"}
                  </Button>
                  <Button size="sm" variant="danger" className={styles.push} onClick={() => onDelete(bill.id)}
                    aria-label={`Hapus ${bill.name}`}>
                    <Trash2 size={14} aria-hidden="true" /> Hapus
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {payingId !== null && (
        <BillPaymentModal key={payingId} subscriptionId={payingId} onClose={() => setPayingId(null)} onChanged={onPaymentChanged} />
      )}
    </div>
  );
}
